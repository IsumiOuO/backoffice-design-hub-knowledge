'use strict';
/*
 * v1.4.0 第二批：從模板生成（from-template）、交付稿 Section（deliverable）、QA 報告、對照基底稿、排版整理的行為測試。
 * 用寬鬆的假 Figma（不計算 auto layout），驗證結構、命名、屬性與排列規則。
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');
function assert(c, m) { if (!c) throw new Error(m); console.log('✓ ' + m); }
let nextId = 1;
const registry = new Map();
class Node {
  constructor(type, name) {
    this.id = `9:${nextId++}`; this.type = type; this.name = name || type; this.visible = true;
    this.x = 0; this.y = 0; this.width = 100; this.height = 100; this.parent = null;
    this.children = type === 'TEXT' ? undefined : [];
    this.fills = []; this.strokes = []; this.pluginData = {}; this.modes = {}; this.componentProperties = {};
    this.paddingLeft = 0; this.paddingRight = 0; this.paddingTop = 0; this.paddingBottom = 0;
    this.layoutMode = 'NONE';
    if (type === 'TEXT') { this.characters = ''; this.fontName = { family: 'Inter', style: 'Regular' }; }
    registry.set(this.id, this);
  }
  appendChild(c) { if (c.parent && c.parent.children) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.push(c); }
  insertChild(i, c) { if (c.parent && c.parent.children) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = this; this.children.splice(i, 0, c); }
  remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; }
  resize(w, h) { this.width = w; this.height = h; }
  // 簡化的 FILL：撐滿父層內寬（足夠讓欄寬判斷用到真實的可視寬度）
  set layoutSizingHorizontal(v) { this._lsh = v; if (v === 'FILL' && this.parent) this.width = this.parent.width - (this.parent.paddingLeft || 0) - (this.parent.paddingRight || 0); }
  get layoutSizingHorizontal() { return this._lsh; }
  resizeWithoutConstraints(w, h) { this.width = w; this.height = h; }
  setBoundVariable() {}
  setPluginData(k, v) { this.pluginData[k] = v; }
  getPluginData(k) { return this.pluginData[k] || ''; }
  setExplicitVariableModeForCollection(col, mode) { this.modes[col.id] = mode; }
  get explicitVariableModes() { return this.modes; }
  resetOverrides() { this.componentProperties = JSON.parse(JSON.stringify(this.__main.props || {})); this.wasReset = true; }
  swapComponent(c) { if (c.__fromNode) { for (const k of this.children.slice()) k.remove(); for (const k of c.children) this.appendChild(k.clone()); } this.__main = c; this.layoutPositioning = 'AUTO'; this.componentProperties = JSON.parse(JSON.stringify(c.props || {})); this.name = c.parent && c.parent.type === 'COMPONENT_SET' ? c.parent.name : c.name; }
  async setTextStyleIdAsync(id) { this.textStyleId = id; }
  setProperties(p) { Object.assign(this.componentProperties, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { value: v }]))); }
  findAll(cb) { const out = []; const rec = (n) => { for (const c of n.children || []) { if (!cb || cb(c)) out.push(c); rec(c); } }; rec(this); return out; }
  findOne(cb) { return this.findAll(cb)[0] || null; }
  findChild(cb) { return (this.children || []).find(cb) || null; }
  findChildren(cb) { return (this.children || []).filter(cb || (() => true)); }
  findAllWithCriteria({ types }) { return this.findAll((n) => types.includes(n.type)); }
  clone() {
    const c = new Node(this.type, this.name);
    for (const [k, v] of Object.entries(this)) if (!['id', 'parent', 'children', 'pluginData', 'modes', 'componentProperties', '_lsh'].includes(k)) c[k] = (k === 'effects' || k === 'constraints') ? JSON.parse(JSON.stringify(v)) : v;
    c._lsh = this._lsh;
    c.pluginData = Object.assign({}, this.pluginData); c.modes = Object.assign({}, this.modes);
    c.componentProperties = JSON.parse(JSON.stringify(this.componentProperties));
    if (this.children) for (const k of this.children) c.appendChild(k.clone());
    return c;
  }
  get absoluteBoundingBox() { let x = this.x, y = this.y, p = this.parent; while (p && p.type !== 'PAGE') { x += p.x; y += p.y; p = p.parent; } return { x, y, width: this.width, height: this.height }; }
  get absoluteRenderBounds() { return this.absoluteBoundingBox; }
  async getMainComponentAsync() { return this.__main || null; }
  detachInstance() { const f = new Node('FRAME', this.name); for (const k of this.children.slice()) f.appendChild(k); if (this.parent) this.parent.insertChild(this.parent.children.indexOf(this), f), this.remove(); return f; }
}
// 元件：每個 instance 帶一個 TEXT 子層，屬性依元件定義
function makeComponent(name, props, remote) {
  const c = new Node('COMPONENT', name); c.remote = remote !== false; c.key = 'k-' + name;
  c.props = props || {};
  c.createInstance = () => {
    const i = new Node('INSTANCE', name); i.__main = c; i.width = 80; i.height = 40;
    i.componentProperties = JSON.parse(JSON.stringify(c.props));
    const t = new Node('TEXT', 'text'); t.characters = name; i.appendChild(t);
    return i;
  };
  return c;
}
function makeSet(name, variants, propsFor) {
  const s = new Node('COMPONENT_SET', name); s.remote = true;
  for (const v of variants) { const c = makeComponent(v, propsFor ? propsFor(v) : {}); s.appendChild(c); }
  s.defaultVariant = s.children[0];
  return s;
}
// 寬鬆的元件組：任何 find 找不到就回傳預設 variant（只用在和本測試無關的 Core 元件）
function looseSet(key) {
  const s = makeSet('set-' + key, ['Property 1=Default']);
  const real = s.children;
  const arr = real.slice();
  arr.find = (cb) => Array.prototype.find.call(real, cb) || real[0];
  Object.defineProperty(s, 'children', { get: () => arr });
  return s;
}
const HEADER_KEY = '8cb8d47f1d515b5209d72928ebed583814f61786';
const CELL_KEY = 'ef5c107de52dc173f49cf75e463e945d9f1a390e';
const headerSet = makeSet('report-column-header', ['幣別', '淨輸贏', '投分', '商戶', '站點', '交易總額', '交易筆數'].map((v) => '類別=' + v));
const cellProps = { '編號#8034:16': { value: '' }, '數值#8034:19': { value: '' }, '名稱#8034:22': { value: '' }, '正數#8035:0': { value: '' }, '負數#8035:12': { value: '' }, '數值2#8035:24': { value: '' }, 'Show 小數後四位#8035:36': { value: true }, '年#10213:4': { value: '' }, '月#10213:5': { value: '' }, '日#10213:6': { value: '' }, '時#10213:7': { value: '' }, '分#10213:8': { value: '' }, '秒#10213:9': { value: '' } };
const cellSet = makeSet('report-identifier-and-value', ['數值', '無數值', '盈虧-正', '盈虧-負', '無盈虧', '名稱', '無名稱', '時間'].map((v) => '類型=' + v), () => cellProps);
const hubKpi = makeSet('platform-overview-kpi-card', ['狀態=Default, 裝置=PC', '狀態=Default, 裝置=Mobile', '狀態=載入中, 裝置=PC', '狀態=載入中, 裝置=Mobile']);
const HUB_KPI_KEY = 'hubkpi000';

const page = new Node('PAGE', 'Key Screens'); page.selection = [];
const old = new Node('FRAME', '舊畫面'); old.x = 0; old.width = 2000; old.height = 1000; page.appendChild(old);
const storage = new Map();
storage.set('bdhm-hub-swap-index', { sets: [{ key: HUB_KPI_KEY, name: 'platform-overview-kpi-card', canonicalId: 'platform-overview-kpi-card', page: '04_功能元件', variants: [] }] });
const COLLECTION = { id: 'col-color', name: 'Color Mode' };
const vars = new Map();
const sandbox = {
  console, setTimeout, clearTimeout, Promise, __html__: '',
  figma: {
    showUI() {}, ui: { onmessage: null, postMessage() {} }, notify() {}, mixed: Symbol('mixed'),
    clientStorage: { async getAsync(k) { return storage.get(k); }, async setAsync(k, v) { storage.set(k, v); } },
    root: { name: 'f', children: [page] }, currentPage: page,
    getNodeByIdAsync: async (id) => registry.get(id) || null,
    createFrame: () => new Node('FRAME'), createText: () => new Node('TEXT'), createRectangle: () => new Node('RECTANGLE'),
    createSection: () => new Node('SECTION'), createComponent: () => makeComponent('local'),
    createComponentFromNode: (f) => { const c = new Node('COMPONENT', f.name); c.remote = false; c.__fromNode = true; for (const k of f.children.slice()) c.appendChild(k); if (f.parent) f.remove(); c.createInstance = () => { const i = new Node('INSTANCE', c.name); i.__main = c; for (const k of c.children) i.appendChild(k.clone()); return i; }; return c; },
    combineAsVariants: (comps, parent) => { const st = new Node('COMPONENT_SET', 'set'); st.remote = false; for (const c of comps) st.appendChild(c); st.defaultVariant = comps[0]; parent.appendChild(st); return st; },
    loadFontAsync: async () => {}, getLocalTextStylesAsync: async () => [],
    importComponentByKeyAsync: async (k) => makeComponent('comp-' + k),
    importComponentSetByKeyAsync: async (k) => (k === HEADER_KEY ? headerSet : k === CELL_KEY ? cellSet : k === HUB_KPI_KEY ? hubKpi : looseSet(k)),
    importStyleByKeyAsync: async (k) => ({ id: 'S:' + k }),
    viewport: { scrollAndZoomIntoView() {} },
    variables: {
      importVariableByKeyAsync: async (k) => { if (!vars.has(k)) vars.set(k, { id: 'V:' + k, key: k, name: k === 'a771aea95afb11f5b90f8f5217e1a24e45559511' ? 'Black/black-alpha-60' : k === 'b614bc8b6afd8988290c86e77769d231cf1eda24' ? 'Black/black-alpha-30' : 'var-' + k, variableCollectionId: COLLECTION.id }); return vars.get(k); },
      getVariableCollectionByIdAsync: async () => COLLECTION,
      getVariableByIdAsync: async (id) => [...vars.values()].find((v) => v.id === id) || null,
      setBoundVariableForPaint: (p, f, v) => Object.assign({}, p, { boundVariables: { color: { id: v.id } } })
    }
  }
};
vm.createContext(sandbox);


vm.runInContext(`${code}\nthis.__x = { SB, qaReport, exportBaseFingerprint, compareFingerprint, planLayout, executeLayout, templateIndex, tiAlignStates, swapVariantValues };`, sandbox, { filename: 'code.js' });
const { SB, qaReport, exportBaseFingerprint, compareFingerprint, planLayout, executeLayout, templateIndex, tiAlignStates, swapVariantValues } = sandbox.__x;
page.loadAsync = async () => {};
sandbox.figma.fileKey = 'test-file';

// ---------- 模板：平台角色管理列表（PC＋Mobile） ----------
const OLD_ROW = 'oldrow000', NEW_ROW = 'newrow000';
const oldRow = makeSet('platform-role-row', ['背景=白', '背景=灰'], () => ({ '角色名稱#1:1': { type: 'TEXT', value: '' }, 'Show 帳號數#1:2': { type: 'BOOLEAN', value: false } })); oldRow.key = OLD_ROW;
const newRow = makeSet('role-management-table-row', ['背景=白', '背景=灰'], () => ({ '角色名稱#2:1': { type: 'TEXT', value: '' }, '帳號數#2:3': { type: 'TEXT', value: '' }, 'Show 帳號數#2:2': { type: 'BOOLEAN', value: false } })); newRow.key = NEW_ROW;
const pager = makeComponent('pagination'); pager.remote = true;
const DETAIL_ROW = '997d683af77a9ccca098338a84a5a553aa67e33a';
const detailRow = makeSet('[detail-info-row] 詳細資訊列', ['位置=上', '位置=中', '位置=下']);
detailRow.children.forEach((c) => { c.createInstance = () => {
  const i = new Node('INSTANCE', c.name); i.__main = c; i.width = 312; i.height = 40; i.componentProperties = {};
  const cell = new Node('FRAME', 'Text Cell'); const t = new Node('TEXT', '標題'); t.characters = '標題'; cell.appendChild(t); i.appendChild(cell);
  const ci = new Node('INSTANCE', '[detail-info-content] 詳細資訊內容'); ci.componentProperties = {}; ci.setProperties = (p) => { ci.__set = Object.assign(ci.__set || {}, p); };
  for (const nm of ['YYYY', 'MM', 'DD', '00', '00', '00']) { const vt = new Node('TEXT', nm); vt.characters = nm; ci.appendChild(vt); }
  ci.children[0].name = 'YYYY'; i.appendChild(ci);
  return i; }; });
const sets = { [NEW_ROW]: newRow, [OLD_ROW]: oldRow, [DETAIL_ROW]: detailRow };
sandbox.figma.importComponentSetByKeyAsync = ((orig) => async (k) => sets[k] || orig(k))(sandbox.figma.importComponentSetByKeyAsync);
// 頁面上的候選彈窗元件
const dlgSet = makeSet('系統角色權限概況（候選）', ['裝置=PC', '裝置=Mobile-權限概況']); dlgSet.remote = false; dlgSet.children.forEach((c) => { c.remote = false; });
dlgSet.children[0].createInstance = ((orig) => () => { const i = orig(); i.width = 600; i.height = 400; return i; })(dlgSet.children[0].createInstance);
page.appendChild(dlgSet); dlgSet.x = -3000;
function frameN(name, w, h, kids) { const f = new Node('FRAME', name); f.width = w; f.height = h; f.layoutMode = 'VERTICAL'; for (const k of kids || []) f.appendChild(k); return f; }
function textN(s, name) { const t = new Node('TEXT', name || s); t.characters = s; return t; }
function tpl(dev, w) {
  const rows = [0, 1, 2].map((k) => { const i = oldRow.children[k % 2].createInstance(); i.name = 'platform-role-row'; const t = new Node('TEXT', '角色名稱'); t.characters = '舊角色'; i.appendChild(t); for (const v of ['10', '05']) { const z = new Node('TEXT', '00'); z.characters = v; i.appendChild(z); } return i; });
  const hdr = frameN('header', w - 64, 40); hdr.layoutMode = 'HORIZONTAL';
  const list = frameN('列表', w - 64, 200, [hdr, ...rows]);
  const op = frameN('操作', 40, 160); op.layoutPositioning = 'ABSOLUTE'; op.x = w - 64 - 16 - 40; op.y = 0; op.effects = [{ type: 'DROP_SHADOW', visible: true }]; op.constraints = { horizontal: 'MAX', vertical: 'MIN' };
  list.appendChild(op);
  const pg = pager.createInstance(); pg.name = 'pagination';
  const content = frameN('Content', w, 600, [textN('平台角色管理列表'), list, pg]);
  const scr = frameN('平台角色管理列表 — ' + dev, w, 900, [content]);
  page.appendChild(scr); scr.x = dev === 'PC' ? 0 : 2000; scr.y = 0;
  return scr;
}
const tplPc = tpl('PC', 1600), tplMo = tpl('Mobile', 360);

const spec = {
  mode: 'from-template', template: { selection: true }, devices: ['pc', 'mobile'], feature: '系統帳號-角色管理列表', backend: 'system',
  states: [
    { name: '預設畫面', label: '角色管理列表 - 預設畫面', labelShort: { mobile: '預設畫面' }, ops: [
      { op: 'texts', map: { '平台角色管理列表': '角色管理列表' } },
      { op: 'swap', find: { componentSetKey: OLD_ROW }, to: { key: NEW_ROW, keepVariant: true } },
      { op: 'rows', find: { componentSetKey: NEW_ROW }, data: [{ 角色名稱: '客服主管', 帳號數: '3' }, { 角色名稱: '財務', 帳號數: '2' }, { 角色名稱: '營運', 帳號數: '5' }, { 角色名稱: '風控', 帳號數: '1' }, { 角色名稱: '稽核', 帳號數: '0', '00[1]': '59' }], reset: true },
      { op: 'props', find: { name: 'role-management-table-row' }, set: { 'Show 帳號數': true } },
      { op: 'remove', devices: ['mobile'], find: { name: 'pagination' } },
      { op: 'layout', find: { path: 'Content/列表' }, set: { clipsContent: true, paddingTop: 48 } },
      { op: 'layout', devices: ['mobile'], find: { root: true }, set: { primaryAxisSizingMode: 'AUTO' } } ] },
    { name: '空狀態', base: '預設畫面', ops: [ { op: 'empty', find: { name: '列表' }, title: '目前沒有角色', desc: '請先新增角色' } ] },
    { name: '操作 → 顯示權限概況', base: '預設畫面', labelShort: { mobile: '權限概況' }, ops: [ { op: 'dialog', node: { type: 'component', ref: '系統角色權限概況（候選）', variantByDevice: { pc: '裝置=PC', mobile: '裝置=Mobile-權限概況' } } } ] },
    { name: '找不到', base: '預設畫面', ops: [ { op: 'props', find: { name: '不存在的圖層' }, set: { x: 1 } } ] }
  ]
};

(async () => {
  // 先匯出模板的基底指紋（PC）
  const fp = await exportBaseFingerprint([tplPc]);
  assert(fp.kind === 'bdhm-base-fingerprint' && fp.screens.length === 1, '匯出基底指紋');

  page.selection = [tplPc, tplMo];
  const R = await SB.buildFromTemplate(spec, page, { selection: [tplPc, tplMo], dark: true });
  assert(R.errors.length === 1 && R.errors[0].includes('不存在的圖層'), `find 找不到就停止該狀態並報錯：${R.errors[0]}`);
  assert(R.states.map((s) => s.ok).join() === 'true,true,true,false', '前三個狀態成功、第四個不產生');
  const hm = registry.get(R.hmId);
  assert(hm.name.startsWith('HM_系統後台-系統帳號-角色管理列表--') && hm.name.endsWith(' 修正'), `HM 命名：${hm.name}`);
  assert(hm.children.map((x) => x.name).join('、') === 'Light--PC、Light--Mobile、Dark--PC、Dark--Mobile', 'Light／Dark × PC／Mobile');
  assert(hm.children.filter((x) => /^Dark--/.test(x.name)).every((x) => Object.keys(x.explicitVariableModes || {}).length > 0) && hm.children.filter((x) => /^Light--/.test(x.name)).every((x) => !Object.keys(x.explicitVariableModes || {}).length), 'v1.5.11：Dark--裝置 Section 本身切 Dark 模式');
  const wrapsPc = hm.children[0].children[0].children;
  assert(wrapsPc.length === 3 && wrapsPc[0].children[0].children[0].characters === '角色管理列表 - 預設畫面', 'PC 說明標籤用 label');
  assert(hm.children[1].children[0].children[2].children[0].children[0].characters === '權限概況', 'Mobile 用 labelShort');
  const pc = wrapsPc[0].children[1];
  assert(pc.findOne((n) => n.type === 'TEXT' && n.characters === '角色管理列表'), 'texts 替換');
  assert(!tplPc.findOne((n) => n.type === 'TEXT' && n.characters === '角色管理列表'), '模板本身沒被改');
  const rows = pc.findOne((n) => n.name === '列表').children.filter((c) => c.type === 'INSTANCE');
  assert(rows.length === 5, 'rows：依資料改成 5 列');
  assert(rows.every((r) => r.__main.parent === newRow), 'swap：換成新元件');
  assert(rows.map((r) => r.__main.name).join() === '背景=白,背景=灰,背景=白,背景=灰,背景=白', 'swap keepVariant＋rows 保留白灰交錯');
  assert(rows[0].componentProperties['Show 帳號數#2:2'].value === true && rows[0].componentProperties['角色名稱#2:1'].value === '客服主管' && rows[4].componentProperties['帳號數#2:3'].value === '0', 'props／rows 設定屬性（鍵名自動補 #id）');
  assert(rows.every((r) => r.wasReset) && rows[0].layoutPositioning !== 'ABSOLUTE', 'rows reset：先清除覆寫再填資料');
  assert(rows[4].findAll((n) => n.name === '00')[1].characters === '59' && rows[4].findAll((n) => n.name === '00')[0].characters === '10', 'rows：「00[1]」只改第 2 個同名文字圖層');
  assert(pc.findOne((n) => n.name === 'pagination') && !hm.children[1].children[0].children[0].children[1].findOne((n) => n.name === 'pagination'), 'op.devices：只在 Mobile 移除');
  assert(pc.findOne((n) => n.name === '列表').clipsContent === true && pc.findOne((n) => n.name === '列表').paddingTop === 48 && hm.children[1].children[0].children[0].children[1].primaryAxisSizingMode === 'AUTO', 'layout：path 與 root 尋找、只改列出的屬性');
  const op = pc.findOne((n) => n.name === '操作');
  assert(op.layoutPositioning === 'ABSOLUTE', '操作黏欄仍是 ABSOLUTE');
  const empty = wrapsPc[1].children[1];
  const el = empty.findOne((n) => n.name === '列表');
  const vis = el.children.filter((c) => c.visible !== false);
  assert(vis.length === 2 && vis[0].name === 'header' && vis[1].__main && vis[1].__main.parent && /c14d68ab/.test(vis[1].__main.parent.name), `empty：移除資料列、保留表頭、放 Core Alert（${vis.map((c) => c.name).join('、')}）`);
  assert(empty.findOne((n) => n.name === 'pagination').visible === false && empty.findOne((n) => n.name === '操作').visible === false, 'empty：隱藏分頁與黏欄');
  const dl = wrapsPc[2].children[1];
  const ov = dl.findOne((n) => n.name === 'overlay');
  const box = dl.children[dl.children.length - 1];
  assert(ov && box.__main === dlgSet.children[0] && box.layoutPositioning === 'ABSOLUTE', 'dialog：遮罩＋候選彈窗（裝置=PC）');
  assert(box.x === Math.round((dl.width - box.width) / 2) && box.y === Math.round((Math.min(dl.height, 1000) - box.height) / 2), 'dialog：水平置中、垂直置中於 min(畫面高, 1000)');
  const dDark = hm.children[2].children[0].children[2].children[1];
  const dOv = dDark.findOne((n) => n.name === 'overlay');
  assert(/ — Dark$/.test(dDark.name) && dOv.fills[0].boundVariables.color.id === 'V:a771aea95afb11f5b90f8f5217e1a24e45559511', 'Dark：遮罩改 black-alpha-60');
  const ex = JSON.parse(pc.getPluginData('bdhmExpectDiff'));
  assert(ex.texts.includes('角色管理列表') && ex.rows.includes('列表'), 'ops 自動產生 expectDiff');

  // v1.5.9：swap 的 to.hub 依 Hub 指紋索引換成 key
  {
    storage.set('bdhm-hub-swap-index', { sets: [{ key: HUB_KPI_KEY, name: 'platform-overview-kpi-card', canonicalId: 'platform-overview-kpi-card', page: '04', variants: [] }, { key: NEW_ROW, name: 'role-management-table-row', canonicalId: 'login-device-table-row', page: '04', variants: [] }] });
    const R6 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: 'swap hub', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'swap', find: { componentSetKey: OLD_ROW }, to: { hub: 'login-device-table-row', keepVariant: false } } ] } ] }, page, { dark: false });
    assert(R6.errors.length === 0 && R6.counts.hub > 0, `swap v1.5.9：to.hub 解析成功（${R6.errors.join('；')}）`);
    const R8 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: 'swap hub keep', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'swap', find: { componentSetKey: OLD_ROW }, to: { hub: 'login-device-table-row' } } ] } ] }, page, { dark: false });
    const r8 = registry.get(R8.hmId).findAll((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === newRow).map((n) => n.__main.name);
    assert(R8.errors.length === 0 && r8.length > 1 && new Set(r8).size === 2 && !R8.warnings.some((w) => w.includes('variant')), `swap v1.5.12：沒寫 keepVariant 也沿用白灰交錯（${r8.join()}）`);
    const R7 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: 'swap hub 2', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'swap', find: { componentSetKey: OLD_ROW }, to: { hub: 'no-such-row' } } ] } ] }, page, { dark: false });
    assert(R7.errors.some((e) => e.includes('找不到「no-such-row」')), 'swap v1.5.9：找不到時報錯');
  }
  // v1.5.7：rows 填的文字被儲存格裁切時警告
  {
    const cellF = new Node('FRAME', '帳號數量'); cellF.clipsContent = true; cellF.width = 80;
    const tt = new Node('TEXT', 'IPX'); tt.characters = '1'; cellF.appendChild(tt);
    const fakeRow = new Node('INSTANCE', 'row'); fakeRow.componentProperties = {}; fakeRow.appendChild(cellF);
    const Rw = { errors: [], warnings: [] };
    Object.defineProperty(tt, 'width', { get: () => tt.characters.length * 8, set: () => {} });
    await SB.__setRowData(fakeRow, { IPX: '203.0.113.105' }, Rw, 'rows[0]');
    assert(Rw.warnings.some((w) => w.includes('被儲存格「帳號數量」裁切')) && JSON.stringify(Rw).indexOf('_clipSeen') < 0, `rows v1.5.7：裁切警告（${Rw.warnings.join('；')}）`);
  }
  // v1.5.5：彈窗 details（Hub detail-info-row，有外框）
  {
    const R5 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '詳細資訊測試', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'dialog', dialog: { title: '詳細資訊', content: [ { type: 'details', items: [ { label: '帳號', value: 'admin01' }, { label: '登入時間', value: '2026-12-09 01:05:12', kind: 'datetime' }, { label: '狀態', kind: 'enabled' } ] } ], buttons: [ { label: '關閉' } ] } } ] } ] }, page, { dark: false });
    assert(R5.errors.length === 0, `details：沒有錯誤（${R5.errors.join('；')}）`);
    const scr5 = registry.get(R5.hmId).children[0].children[0].children[0].children[1];
    const rows5 = scr5.findAll((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === detailRow);
    assert(rows5.length === 3 && rows5[0].name === '位置=上' && rows5[1].name === '位置=中' && rows5[2].name === '位置=下', `details：三列、位置 上／中／下（${rows5.map((r) => r.name).join('、')}）`);
    const c1 = rows5[1].findOne((n) => n.type === 'INSTANCE');
    assert(rows5[0].findOne((n) => n.name === '標題').characters === '帳號' && rows5[0].findOne((n) => n.type === 'INSTANCE').children[0].characters === 'admin01' && rows5[1].findOne((n) => n.type === 'INSTANCE').children.map((t) => t.characters).join('|') === '2026|12|09|01|05|12' && c1.__set && c1.__set['類型'] === '時間' && rows5[2].findOne((n) => n.type === 'INSTANCE').__set['狀態'] === '已啟用', 'details：標題、內容、類型（時間）、帳號狀態');
  }
  // v1.6.0：換欄位（columns）：複製表頭／資料列元件做成候選，重排、複製、刪欄後換上
  {
    const cellComp = (name, txt) => { const c = new Node('COMPONENT', name); return c; };
    const mkVar = (set, vname, cells) => { const c = new Node('COMPONENT', vname); c.remote = true; c.key = 'k-' + vname; set.appendChild(c);
      for (const [n, t] of cells) { const f = new Node('FRAME', n); f.width = 120; f._lsh = 'FIXED'; f.appendChild(textN(t, 'label')); c.appendChild(f); }
      c.createInstance = () => { const i = new Node('INSTANCE', vname); i.__main = c; for (const k of c.children) i.appendChild(k.clone()); return i; }; return c; };
    const hSet = new Node('COMPONENT_SET', 'account-table-header'); hSet.remote = true; hSet.key = 'hdrset';
    mkVar(hSet, '裝置=PC', [['c0', '帳號'], ['c1', '角色'], ['c2', '狀態'], ['c3', '建立時間']]); hSet.defaultVariant = hSet.children[0];
    const rSet = new Node('COMPONENT_SET', 'account-table-row'); rSet.remote = true; rSet.key = 'rowset';
    mkVar(rSet, '背景=白底', [['c0', 'admin'], ['c1', '管理員'], ['c2', '啟用'], ['c3', '2026-01-01']]);
    mkVar(rSet, '背景=黑底', [['c0', 'admin'], ['c1', '管理員'], ['c2', '啟用'], ['c3', '2026-01-01']]); rSet.defaultVariant = rSet.children[0];
    const tpl = frameN('PC-列表', 1600, 900, []); tpl.width = 1600; page.appendChild(tpl);
    const hi = hSet.children[0].createInstance(); tpl.appendChild(hi);
    for (let k = 0; k < 3; k++) tpl.appendChild(rSet.children[k % 2].createInstance());
    const RC = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '登入裝置', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tpl.id } }, ops: [
        { op: 'columns', header: { componentSetKey: 'hdrset' }, rows: { componentSetKey: 'rowset' }, candidate: 'login-device',
          columns: [ { from: '帳號' }, { from: '角色', title: '裝置名稱', field: '裝置名稱', width: 160 }, { from: '角色', title: 'IP', field: 'IP' }, { from: '狀態' } ] },
        { op: 'rows', find: { name: 'login-device-table-row（候選）' }, data: [ { label: 'u1', 'IP': '1.1.1.1' } ] } ] } ] }, page, { dark: false });
    assert(RC.errors.length === 0, `columns：沒有錯誤（${RC.errors.join('；')}）`);
    const sec = page.findOne((n) => n.type === 'SECTION' && n.name === '候選元件--換欄位');
    const hc = sec && sec.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'login-device-table-header（候選）');
    const rc = sec && sec.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'login-device-table-row（候選）');
    assert(hc && rc && rc.children.length === 2 && rc.children.map((c) => c.name).join() === '背景=白底,背景=黑底', 'columns：候選表頭／資料列（整組 variant）放在「候選元件--換欄位」');
    const titles = hc.children[0].children.map((c) => c.findOne((t) => t.type === 'TEXT').characters).join('|');
    assert(titles === '帳號|裝置名稱|IP|狀態', `columns：表頭欄位重排、複製、刪除、改標題（${titles}）`);
    assert(rc.children[0].children.map((c) => c.name).join('|') === 'c0|裝置名稱|IP|c2' && rc.children[0].children[1].minWidth === 160, 'columns：資料列欄位同步、field 改圖層名、width 設最小寬');
    const scrC = registry.get(RC.hmId).findAll((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === rc).map((n) => n.__main.name);
    assert(scrC.length >= 1 && registry.get(RC.hmId).findAll((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === hc).length === 1, `columns：畫面上的表頭與資料列換成候選並沿用 variant（${scrC.join()}）`);
    assert(RC.candidates && RC.candidates.length === 2, 'columns：回報新候選元件');
    const RC2 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '登入裝置2', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tpl.id } }, ops: [ { op: 'columns', header: { componentSetKey: 'hdrset' }, candidate: 'x', columns: [ { from: '沒有這欄' } ] } ] } ] }, page, { dark: false });
    assert(RC2.errors.some((e) => e.includes('表頭找不到欄「沒有這欄」')), 'columns：找不到欄時報錯');
    tpl.remove();
  }
  // v1.5.13：remove 依文字找按鈕；在實例裡的改成隱藏
  {
    const hdrI = new Node('INSTANCE', 'header'); const pab = frameN('Primary Action Button', 120, 40, [textN('新增角色')]); hdrI.appendChild(pab);
    const mobBtn = frameN('[add-role-button] 新增角色按鈕', 288, 40, [textN('新增角色')]);
    const grp = frameN('Group Button', 320, 72, [mobBtn]);
    tplPc.appendChild(hdrI); tplPc.appendChild(grp);
    const R9 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '移除按鈕', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'remove', find: { text: '新增角色' } } ] } ] }, page, { dark: false });
    const scr9 = registry.get(R9.hmId).children[0].children[0].children[0].children[1];
    const h9 = scr9.findOne((n) => n.type === 'INSTANCE' && n.name === 'header' && n.findOne((k) => k.name === 'Primary Action Button'));
    assert(R9.errors.length === 0 && h9.findOne((n) => n.name === 'Primary Action Button').visible === false && !scr9.findOne((n) => n.name === '[add-role-button] 新增角色按鈕') && !scr9.findOne((n) => n.name === 'Group Button'), `remove v1.5.14：空外框一起拿掉；v1.5.13：text 找按鈕，實例內隱藏、一般節點刪除（${R9.errors.join('；')}）`);
    hdrI.remove(); grp.remove();
  }
  // v1.5.3：texts 不改側欄
  {
    const sb = frameN('Sidebar', 300, 900, [frameN('navigate', 300, 40, [textN('平台角色管理列表')])]); tplPc.appendChild(sb);
    const fsb = frameN('Sidebar', 272, 600, [textN('請輸入角色名稱')]); tplPc.appendChild(fsb);
    const R4 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '側欄測試', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'texts', map: { '角色管理列表': '登入裝置管理列表' } } ] } ] }, page, { dark: false });
    const scr4 = registry.get(R4.hmId).children[0].children[0].children[0].children[1];
    assert(scr4.findOne((n) => n.characters === '平台登入裝置管理列表') && scr4.findOne((n) => n.name === 'Sidebar' && n.findOne((k) => k.name === 'navigate')).findOne((n) => n.characters === '平台角色管理列表'), 'texts v1.5.3：內容區替換、側欄不動');
    const R4b = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc'], feature: '篩選區測試', backend: 'system', dark: false, states: [
      { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [ { op: 'texts', map: { '請輸入角色名稱': '請輸入帳號或裝置名稱' } } ] } ] }, page, { dark: false });
    const scr4b = registry.get(R4b.hmId).children[0].children[0].children[0].children[1];
    assert(scr4b.findOne((n) => n.characters === '請輸入帳號或裝置名稱'), 'texts v1.5.13：沒有 navigate 的 Sidebar（左側篩選區）照常替換');
    sb.remove(); fsb.remove();
  }
  // v1.5.1：每個狀態自己的 template（沒有根層 template）
  const R2 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc', 'mobile'], feature: '每狀態模板', backend: 'system', dark: false, states: [
    { name: 'A', template: { nodeIds: { pc: tplPc.id, mobile: tplMo.id } }, ops: [ { op: 'texts', map: { '平台角色管理列表': '甲' } } ] },
    { name: 'B', template: { nodeIds: { pc: tplPc.id, mobile: tplMo.id } }, ops: [ { op: 'texts', map: { '平台角色管理列表': '乙' } } ] },
    { name: 'C', base: 'A', ops: [ { op: 'label', text: 'C 疊在 A' } ] } ] }, page, { dark: false });
  assert(R2.errors.length === 0 && R2.states.every((x) => x.ok), `每狀態模板：全部成功（${R2.errors.join('；')}）`);
  const hmT = registry.get(R2.hmId);
  const w2 = hmT.children[0].children[0].children;
  assert(w2[0].children[1].findOne((n) => n.characters === '甲') && w2[1].children[1].findOne((n) => n.characters === '乙') && w2[2].children[1].findOne((n) => n.characters === '甲'), '每狀態模板：各自 clone，base 疊在前面狀態上');
  const R3 = await SB.buildFromTemplate({ mode: 'from-template', devices: ['pc', 'mobile'], feature: '缺裝置', backend: 'system', dark: false, states: [ { name: 'A', template: { nodeIds: { pc: tplPc.id } }, ops: [] } ] }, page, { dark: false });
  assert(R3.errors.some((e) => e.includes('模板沒有')) && !R3.states[0].ok, '每狀態模板：缺裝置就報錯不產生');

  // 對照基底稿：產生的 PC 對模板，表格列數與文字是預期差異；把操作欄陰影拿掉應抓到錯誤
  op.effects = [];
  const cmp = await compareFingerprint(fp, [pc]);
  assert(cmp.paired === 1, '對照：依裝置配到基底（狀態名稱不同時退回同裝置）');
  assert(cmp.diffs.some((d) => d.level === '錯誤' && d.what.startsWith('effects 缺少')), '對照：抓到「操作欄沒有陰影」');
  assert(cmp.diffs.filter((d) => d.level === '錯誤').every((d) => /effects|Clip|Auto layout/.test(d.what)), `對照：rows 換元件、列數、文字都歸預期差異；錯誤只剩陰影與這次 layout 改的 clip／內距（${cmp.diffs.filter((d) => d.level === '錯誤').map((d) => d.what).join('、')}）`);
  assert(!cmp.diffs.some((d) => d.level === '錯誤' && /列表 \/ platform-role-row#[2-9]/.test(d.path)), '對照：rows 增減不算錯誤');
  const cmpA = await compareFingerprint(fp, [pc], { accept: [{ what: 'effects', note: '測試接受' }] });
  assert(cmpA.accepted >= 1 && !cmpA.diffs.some((d) => d.level === '錯誤' && d.what.startsWith('effects')) && cmpA.diffs.some((d) => d.accepted === '測試接受'), 'accept：符合的差異改列預期差異（已接受）');
  op.effects = [{ type: 'DROP_SHADOW', visible: true }];

  // ---------- 交付稿 ----------
  const darkSec = new Node('SECTION', 'Dark--PC'); darkSec.modes = { 'col-color': '3876:1' }; page.appendChild(darkSec); darkSec.x = -6000;
  const flowRef = new Node('SECTION', 'User Flows'); const stepTpl = frameN('step', 400, 200, [textN('舊步驟')]); flowRef.appendChild(stepTpl); page.appendChild(flowRef); flowRef.x = -9000;
  const oldAr = new Node('SECTION', '_封存--上一版'); page.appendChild(oldAr); oldAr.visible = false;
  oldAr.x = Math.max(...page.children.filter((n) => n !== oldAr).map((n) => n.x + n.width)) + 256; oldAr.y = 0; oldAr.width = 9000; oldAr.height = 7000;
  const D = await SB.buildDeliverable({ mode: 'deliverable', backend: 'system', feature: '系統帳號-角色管理列表', date: '2026/12/07', screens: { selection: true }, dark: true,
    userstory: [{ h: '角色管理列表' }, { p: '管理員可以檢視角色。' }], flows: [{ title: '點操作 → 權限概況', result: '操作 → 顯示權限概況' }] }, page, { selection: [hm] });
  assert(D.errors.length === 0, '交付稿：沒有錯誤');
  assert(D.hmId === D.sections.hm, '交付稿 v1.4.12：回傳 hmId，跑完自動 QA');
  const hm2 = registry.get(D.sections.hm);
  assert(hm2.name === 'HM_系統後台-系統帳號-角色管理列表--2026/12/07 修正' && hm2.children.length === 4, '交付稿：HM 命名照手做稿、Light／Dark 兩列');
  const darkScr = hm2.children[2].children[0].children[0].children[1];
  assert(darkScr.modes['col-color'] === '3876:1', '交付稿：Dark 依檔案既有 Dark Section 的變數模式');
  const ar = registry.get(D.sections.archive);
  assert(ar && ar.name.startsWith('_封存--') && ar.children[0] === hm, '交付稿：選取的舊 HM 移入 _封存--');
  const tops = D.topIds.map((id) => registry.get(id));
  assert(tops.map((t) => t.name.replace(/HM_.*/, 'HM')).join('｜') === '📌 userstory 系統後台 - 系統帳號-角色管理列表｜HM｜User Flows/Story-系統帳號-角色管理列表｜元件｜畫面內容組件', '交付稿：頂層順序 userstory → HM → User Flows → 元件 → 畫面內容組件');
  assert(tops.every((t, k) => k === 0 || t.x === tops[k - 1].x + tops[k - 1].width + 128) && tops.every((t) => t.y === tops[0].y), '交付稿 v1.4.13：同一功能頂層間距 128、頂部對齊');
  const uf = registry.get(D.sections.userFlows).children[0];
  assert(uf.name === 'User Flows' && uf.children[0].findOne((n) => n.type === 'TEXT').characters === '點操作 → 權限概況' && uf.children[0].children.length === 3, 'User Flows：複製既有 step、放 PC 與 Mobile 結果畫面');
  const comp = registry.get(D.sections.components);
  assert(comp.children.map((c) => c.name).join('、') === '元件--系統帳號-角色管理列表--Light、元件--系統帳號-角色管理列表--Dark' && D.componentCount >= 3, `元件區 Light／Dark，攤開 ${D.componentCount} 個元件`);
  const cc = registry.get(D.sections.contentComponents);
  const dash = cc.children[0].children[0];
  assert(cc.children.map((c) => c.name).join('、') === '系統角色權限概況--Light、系統角色權限概況--Dark' && dash.children.length === 2 && JSON.stringify(dash.dashPattern) === '[10,5]' && dash.cornerRadius === 5 && dash.paddingTop === 20 && dash.itemSpacing === 36 && dash.name === '系統角色權限概況（候選）', '畫面內容組件：每個彈窗 Light／Dark 一個子 Section（各裝置 variant 同框）、虛線框 10/5、圓角 5、內距 20、間距 36、框名寫元件');
  const qn = registry.get(D.sections.quickNav);
  assert(qn.children.length === 5 && qn.children.every((t, k) => t.hyperlink.type === 'NODE' && t.hyperlink.value === tops[k].id) && qn.y + qn.height === tops[0].y - 256, '快捷導覽：連到各 Section、放在上方 256');

  const hitO = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  assert(!tops.some((t2) => hitO(t2, oldAr)) && tops[0].x >= oldAr.x + oldAr.width + 256, '交付稿 v1.4.13：新 Section 放在既有 _封存--（含隱藏）右側 256，不重疊');
  // v1.4.13：交付稿產出後立刻跑排版整理，應該 0 項（只看交付稿自己的 Section）
  {
    const tmp = new Node('PAGE', 'Key Screens 交付稿驗證'); tmp.loadAsync = async () => {};
    const mine = [...tops, qn, ar];
    const back = mine.map((n) => [n, n.parent, n.x, n.y]);
    for (const n of mine) tmp.appendChild(n);
    const pz = await planLayout([tmp.id]);
    const ms = pz.moves.filter((m) => m.kind !== 'operation');
    assert(ms.length === 0 && pz.unknown.length === 0, `交付稿 v1.4.13：產出後再跑排版整理 0 項（實際 ${ms.length} 項${ms.length ? '：' + ms.slice(0, 4).map((m) => m.name + ' ' + m.kind + ' ' + JSON.stringify(m.to)).join('；') : ''}${pz.unknown.length ? '，人工 ' + pz.unknown.map((u) => u.note).join('；') : ''}）`);
    for (const [n, par, x0, y0] of back) { par.appendChild(n); n.x = x0; n.y = y0; }
  }
  // v1.5.0：模板索引
  {
    const pg3 = new Node('PAGE', 'Key Screens 模板'); pg3.loadAsync = async () => {};
    const hmT = new Node('SECTION', 'HM_平台後台-帳號管理列表--2026/12/02 修正'); pg3.appendChild(hmT);
    const lpc = new Node('SECTION', 'Light--PC'); hmT.appendChild(lpc);
    const dpc = new Node('SECTION', 'Dark--PC'); hmT.appendChild(dpc);
    const box = new Node('FRAME', 'PC'); lpc.appendChild(box);
    const mkWrap = (label, kids) => { const w = new Node('FRAME', label); const l = new Node('FRAME', '說明標籤'); l.height = 92; const tx = new Node('TEXT', 't'); tx.characters = label; l.appendChild(tx); const sc = new Node('FRAME', 'PC-帳號'); sc.width = 1600; w.appendChild(l); w.appendChild(sc); kids.forEach((k) => sc.appendChild(k)); box.appendChild(w); return sc; };
    const filt = makeSet('[account-search-filter] 帳號搜尋篩選 / Account Search Filter', ['狀態=Default']);
    const tab = makeSet('Tab/Item', ['State=Default']);
    const row = makeSet('[account-management-table-row] 帳號管理列表資料列', ['背景=白底']);
    const ov = new Node('RECTANGLE', 'overlay');
    const s1 = mkWrap('預設畫面', [filt.children[0].createInstance(), tab.children[0].createInstance(), row.children[0].createInstance()]);
    { const tt = new Node('TEXT', '標題'); tt.characters = '帳號管理列表'; s1.appendChild(tt); const ct = new Node('TEXT', '帳號'); ct.characters = 'admin01'; s1.children[2].appendChild(ct); }
    const s2 = mkWrap('停用帳號 - 確認', [ov]);
    { const dt = new Node('TEXT', '彈窗標題'); dt.characters = '停用帳號'; s2.appendChild(dt); const same = new Node('TEXT', '標題'); same.characters = '帳號管理列表'; s2.appendChild(same); }
    const ix = await templateIndex([pg3.id], { thumbs: false });
    const tp = ix.templates[0];
    assert(ix.format === 'bdhm-template-index' && ix.templates.length === 1 && tp.backend === 'platform' && tp.feature === '帳號管理列表' && tp.dark === true, '模板索引 v1.5.0：讀出 HM 的後台、功能名稱、Dark');
    assert(tp.states.length === 2 && tp.states[0].screens.pc === s1.id && tp.states[1].dialog === true && tp.baseScreen.nodeId === s1.id, '模板索引 v1.5.0：列出各狀態與畫面 id，判斷有彈窗的狀態');
    assert(tp.texts.includes('帳號管理列表') && tp.rowLayers['account-management-table-row'] && tp.rowLayers['account-management-table-row'].some((x) => x.layer === '帳號' && x.text === 'admin01'), `模板索引 v1.5.2：畫面文字與資料列文字圖層（${JSON.stringify(tp.rowLayers)}）`);
    assert(tp.states[1].texts.join() === '停用帳號', `模板索引 v1.5.2：其他狀態只列和預設畫面不同的文字（${(tp.states[1].texts || []).join('、')}）`);
    assert(tp.features.tabs && tp.features.table && tp.features.panel && tp.hub.includes('account-search-filter') && tp.hub.includes('account-management-table-row'), '模板索引 v1.5.0：版型特徵（分頁籤、表格、篩選）與用到的 Hub 元件');
  }
  // v1.5.1：Tablet／Mobile 標籤是短版時，依順序＋相似度對齊到 PC
  {
    const L = (arr, p) => arr.map((label, i) => ({ label, id: p + i }));
    const st = tiAlignStates({
      pc: L(['角色管理列表 - 預設畫面', '操作 → 操作選單', '操作 → 顯示詳細資訊', '操作 → 顯示權限概況', '權限概況 - 帳號管理列表', '尚無角色（系統初始）', '搜尋查無結果'], 'p'),
      tablet: L(['預設畫面', '操作 → 操作選單', '操作 → 顯示詳細資訊', '操作 → 顯示權限概況', '權限概況 - 帳號管理列表', '尚無角色（系統初始）', '搜尋查無結果'], 't'),
      mobile: L(['預設畫面', '操作選單', '詳細資訊', '權限概況', '選擇功能頁', '單一功能頁', '尚無角色', '查無結果'], 'm') });
    const by = (l) => st.find((x) => x.label === l) || {};
    assert(by('角色管理列表 - 預設畫面').screens.tablet === 't0' && by('角色管理列表 - 預設畫面').screens.mobile === 'm0' && by('角色管理列表 - 預設畫面').labels.mobile === '預設畫面', '模板索引 v1.5.1：預設畫面三裝置對齊（短標籤記在 labels）');
    assert(by('操作 → 顯示詳細資訊').screens.mobile === 'm2' && by('尚無角色（系統初始）').screens.mobile === 'm6' && by('搜尋查無結果').screens.mobile === 'm7', '模板索引 v1.5.1：依相似度對齊');
    assert(st.length === 8 && st.filter((x) => !x.screens.pc).length === 1, `模板索引 v1.5.1：多出來的 Mobile 狀態獨立列出（${st.map((x) => x.label).join('、')}）`);
  }
  {
    const st2 = tiAlignStates({ pc: [{ label: '列表', id: 'p0' }, { label: '尚無', id: 'p1' }, { label: '操作', id: 'p2' }], tablet: [{ label: '尚無', id: 't0' }, { label: '列表', id: 't1' }, { label: '操作', id: 't2' }] });
    assert(st2.length === 3 && st2[0].screens.tablet === 't1' && st2[1].screens.tablet === 't0' && st2[2].screens.tablet === 't2', '模板索引 v1.5.1：同名的先配對，不受畫面排列順序影響');
  }
  assert(swapVariantValues('按鈕狀態=Default, 帳號啟用狀態=停用') === swapVariantValues('按鈕狀態=Default, 帳號狀態=停用') && swapVariantValues('a=停用') !== swapVariantValues('a=啟用'), '換成 Hub v1.5.10：屬性改名、值相同算同一狀態');
  // ---------- QA 報告 ----------
  const qa = await qaReport(page, [hm2.id]);
  assert(typeof qa.errors === 'number' && qa.issues.every((x) => x.level), `QA 報告分級（錯誤 ${qa.errors}、全部 ${qa.total}）`);
  assert(!qa.issues.some((x) => x.rule === '遮罩顏色'), 'QA：Light 遮罩 alpha-30、Dark 遮罩 alpha-60 都正確');
  const badLink = textN('壞連結'); badLink.hyperlink = { type: 'NODE', value: '9:999999' }; page.appendChild(badLink);
  const qa2 = await qaReport(page, [hm2.id]);
  assert(qa2.issues.some((x) => x.rule === '快捷導覽連結失效'), 'QA：抓到快捷導覽連結失效');
  badLink.remove();

  // ---------- 排版整理 ----------
  const H = new Node('SECTION', 'HM_系統後台-測試--2026/12/07'); page.appendChild(H); H.x = 90000; H.y = 0; H.width = 9000; H.height = 9000;
  const mk = (name, x, y, w, h) => { const s = new Node('SECTION', name); H.appendChild(s); s.x = x; s.y = y; const f = frameN('box', w, h); s.appendChild(f); f.x = 140; f.y = 160; s.width = w + 400; s.height = h + 400; return s; };
  const lp = mk('Light--PC', 0, 0, 1600, 900), lm = mk('Light--Mobile', 3000, 500, 360, 800), dp = mk('Dark--PC', 0, 2400, 1600, 900), dm = mk('Dark--Mobile', 2600, 2400, 360, 800);
  const snap = () => JSON.stringify([...registry.values()].map((n) => [n.id, n.x, n.y, n.width, n.height]));
  const before = snap();
  const plan = await planLayout([page.id]);
  assert(plan.moves.length > 0, `排版整理：產生計畫（${plan.summary}）`);
  assert(before === JSON.stringify([...registry.values()].map((n) => [n.id, n.x, n.y, n.width, n.height])), '計畫階段不改任何節點');
  const rep = await executeLayout(plan);
  assert(lp.x === 100 && lp.y === 100 && lp.width === 1800 && lp.children[0].x === 100, '排版：Light--PC 在內距 100、尺寸貼齊內容');
  assert(lm.x === lp.x + lp.width + 36 && lm.y === 100, '排版：Light 裝置間距 36、頂部對齊');
  assert(dp.y === 100 + Math.max(lp.height, lm.height) + 128 && dp.x === lp.x && dm.x === lm.x, '排版：Dark 在下方 128、同裝置左側對齊');
  assert(H.width === lm.x + lm.width + 100, '排版：HM 尺寸＝內容＋內距');
  const again = await planLayout([page.id]);
  assert(!again.moves.some((m) => [H.id, lp.id, lm.id, dp.id, dm.id].includes(m.id)), '排版：整理後再算一次計畫，HM 內 0 項');
  assert(rep.written > 0 && rep.geometry, `排版：回報寫入／跳過與幾何驗證（${rep.writeSummary}）`);
  // v1.4.12：功能頁頂層照標準頁排成一列：userstory → HM → User Flows → 元件 → 畫面內容組件，間距 128、頂部對齊
  const pg = new Node('PAGE', 'Key Screens 測試'); pg.loadAsync = async () => {};
  const mkT = (nm, x, y, w, h) => { const s2 = new Node('SECTION', nm); pg.appendChild(s2); s2.x = x; s2.y = y; s2.width = w; s2.height = h; return s2; };
  const hA = mkT('HM_系統後台-甲--2026/12/02 修正', 0, 6300, 7116, 9168), hB = mkT('HM_系統後台-乙--2026/12/02 修正', 7264, 6320, 3000, 30000);
  const uF = mkT('User Flows/Story-甲', 0, 15724, 2600, 1948), cP = mkT('畫面內容組件', 0, 17928, 3000, 2000), eL = mkT('元件--甲--Light', 0, 20184, 2000, 2000), uS = mkT('📌 userstory 系統後台 - 甲', 0, 22440, 1400, 1168);
  const aR = mkT('_封存--舊', 12000, 6300, 3000, 3000);
  aR.visible = false;   // 隱藏的封存也要避開
  const p3 = await planLayout([pg.id]);
  const at = (n) => { const m = p3.moves.find((mv) => mv.id === n.id && mv.kind === 'section'); return m ? m.to : { x: n.x, y: n.y }; };
  const seq = [uS, hA, hB, uF, eL, cP];
  assert(seq.every((n, k) => at(n).y === 6300 && (k === 0 || at(n).x === at(seq[k - 1]).x + seq[k - 1].width + 128)), '排版 v1.4.12：頂層排成一列（userstory → HM → User Flows → 元件 → 畫面內容組件），間距 128、頂部對齊');
  assert(at(aR).x === at(cP).x + cP.width + 256 && at(aR).y === 6300, '排版 v1.4.12：和新排列重疊的 _封存-- 移到最右側 256');
  assert(!p3.unknown.some((u) => /重疊/.test(u.note)), '排版 v1.4.12：排完沒有重疊');
  // v1.4.12：多功能頁（每列都有 HM）每個功能一列，各列各自排，不把不同功能混成一列
  const pg2 = new Node('PAGE', 'Key Screens 多功能'); pg2.loadAsync = async () => {};
  const mk2 = (nm, x, y, w, h) => { const s2 = new Node('SECTION', nm); pg2.appendChild(s2); s2.x = x; s2.y = y; s2.width = w; s2.height = h; return s2; };
  const a1 = mk2('HM_系統後台-甲--2026/12/02 修正', 15116, 9344, 10082, 2960), a2 = mk2('User Flows/Story-甲', 25198, 9344, 1936, 1072), a3 = mk2('其他狀態呈現', 27534, 9344, 2000, 2254), a4 = mk2('元件', 29734, 9344, 3596, 3836);
  const b1 = mk2('HM_系統後台-乙--2026/12/02 修正', 15116, 13980, 6560, 7700), b2 = mk2('畫面內容組件', 25127, 13980, 6644, 13320), b3 = mk2('User Flows/Story-乙', 21676, 13980, 1136, 1296);
  const c1 = mk2('HM_系統後台-丙--2026/12/02 新增', 15116, 50234, 16908, 32608), c2 = mk2('📌 userstory 系統後台 - 丙', 35310, 49934, 1400, 960);
  const p6 = await planLayout([pg2.id]);
  const at2 = (n) => { const m = p6.moves.find((mv) => mv.id === n.id && mv.kind === 'section'); return m ? m.to : { x: n.x, y: n.y }; };
  assert([a1, a2, a3, a4].every((n) => at2(n).y === 9344) && at2(a2).x === 15116 + 10082 + 128 && at2(a3).x === at2(a2).x + 1936 + 128 && at2(a4).x === at2(a3).x + 2000 + 128, '排版 v1.4.12：多功能頁第一列 HM → User Flows → 其他狀態呈現 → 元件，間距 128');
  assert([b1, b2, b3].every((n) => at2(n).y === 13980) && at2(b3).x === 15116 + 6560 + 128 && at2(b2).x === at2(b3).x + 1136 + 128, '排版 v1.4.12：第二列各自排，不和第一列混在一起');
  assert(at2(c2).x === 15116 && at2(c2).y === 49934 && at2(c1).x === 15116 + 1400 + 128 && at2(c1).y === 49934, '排版 v1.4.12：第三列 userstory 在最左、頂部對齊');
  assert(!p6.unknown.length, '排版 v1.4.12：其他狀態呈現是標準頂層，不列人工確認');
  // v1.4.12：畫面內容組件 Light／Dark 左右排列時保留
  const CC = new Node('SECTION', '畫面內容組件'); page.appendChild(CC); CC.x = 300000; CC.y = 0; CC.width = 5000; CC.height = 2000;
  const mkS = (nm, x, y, w, h) => { const s2 = new Node('SECTION', nm); CC.appendChild(s2); s2.x = x; s2.y = y; s2.width = w; s2.height = h; return s2; };
  const aL = mkS('操作選單--Light', 100, 100, 930, 506), aD = mkS('操作選單--Dark', 1158, 100, 930, 506);
  const bL = mkS('權限概況--Light', 100, 734, 2832, 1000), bD = mkS('權限概況--Dark', 3000, 734, 2832, 1000);
  const p4 = await planLayout([page.id]);
  assert(!p4.moves.some((m) => m.id === aD.id) && p4.moves.some((m) => m.id === bD.id && m.to.x === 100 + 2832 + 128 && m.to.y === 734), '排版 v1.4.12：畫面內容組件 Dark 在 Light 右側時保留左右排列（間距 128）');
  CC.remove();
  // v1.4.12：Light 區塊在上、Dark 區塊在下（整塊對應）時保留，不改成每組各自上下
  const EL = new Node('SECTION', '元件'); page.appendChild(EL); EL.x = 500000; EL.y = 0; EL.width = 3596; EL.height = 3836;
  const mkE = (nm, x, y, w, h) => { const s2 = new Node('SECTION', nm); EL.appendChild(s2); s2.x = x; s2.y = y; s2.width = w; s2.height = h; return s2; };
  mkE('詳細--Light', 2699, 100, 797, 1240); const tL = mkE('表格--Light', 100, 100, 2563, 1030); mkE('篩選--Light', 100, 1166, 2062, 688);
  const dD = mkE('詳細--Dark', 2699, 1982, 797, 1240), tD = mkE('表格--Dark', 100, 1982, 2563, 1030), fD = mkE('篩選--Dark', 100, 3048, 2062, 688);
  const p7 = await planLayout([page.id]);
  assert(![dD, tD, fD].some((n) => p7.moves.some((m) => m.id === n.id)), '排版 v1.4.12：Light 區塊在上、Dark 區塊在下時保留整塊對應（不疊在一起）');
  EL.remove();
  // v1.4.12：同一個 Section 混用（多組左右並排＋最後一組上下）時逐組保留
  const MX = new Node('SECTION', '畫面內容組件'); page.appendChild(MX); MX.x = 600000; MX.y = 0; MX.width = 8000; MX.height = 3600;
  const mkM = (nm, x, y, w, h) => { const s2 = new Node('SECTION', nm); MX.appendChild(s2); s2.x = x; s2.y = y; s2.width = w; s2.height = h; return s2; };
  mkM('角色篩選--Light', 100, 100, 2091, 494); const mD1 = mkM('角色篩選--Dark', 2319, 100, 2091, 494);
  mkM('必填--Light', 100, 722, 4654, 368); const mD2 = mkM('必填--Dark', 100, 1218, 4654, 368);
  const p8 = await planLayout([page.id]);
  assert(![mD1, mD2].some((n) => p8.moves.some((m) => m.id === n.id)), '排版 v1.4.12：左右並排與上下混用時逐組保留');
  MX.remove();
  console.log('✓ v1.4.0 第二批：從模板生成、交付稿、QA 報告、對照基底稿、排版整理');
})().catch((e) => { console.error(e); process.exit(1); });
