'use strict';
/*
 * v1.4.0 畫面生成（SB.buildBatch）的行為測試：用寬鬆的假 Figma 跑完整生成流程，確認
 *  - 表格改用 Hub 儲存格（report-column-header／report-identifier-and-value），金額拆成 數值＋數值2、筆數不顯示小數、空值用「無數值」
 *  - 表頭沒有專屬 variant 時用同對齊方式的 variant 覆寫文字並列「共用層代用」
 *  - component.ref（候選）在 Hub 指紋索引有對應時改用 Hub；找不到時報錯
 *  - Light／Dark 成對：Dark 畫面切 Color Mode＝Dark、名稱加「 — Dark」
 *  - HM Section：Light--PC／Tablet／Mobile 一列、Dark 一列，內距 100、間距 36／128，每張畫面上方有 92 高的說明標籤
 *  - 生成後自我檢查（qaSelfcheck）能跑完
 * 假 Figma 不會真的排版（auto layout 尺寸不會自動計算），所以只驗證結構、屬性與排列規則。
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
  async setTextStyleIdAsync(id) { this.textStyleId = id; }
  setProperties(p) { Object.assign(this.componentProperties, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, { value: v }]))); }
  findAll(cb) { const out = []; const rec = (n) => { for (const c of n.children || []) { if (!cb || cb(c)) out.push(c); rec(c); } }; rec(this); return out; }
  findOne(cb) { return this.findAll(cb)[0] || null; }
  findChild(cb) { return (this.children || []).find(cb) || null; }
  findChildren(cb) { return (this.children || []).filter(cb || (() => true)); }
  findAllWithCriteria({ types }) { return this.findAll((n) => types.includes(n.type)); }
  clone() {
    const c = new Node(this.type, this.name);
    for (const [k, v] of Object.entries(this)) if (!['id', 'parent', 'children', 'pluginData', 'modes', 'componentProperties', '_lsh'].includes(k)) c[k] = v;
    c._lsh = this._lsh;
    c.pluginData = Object.assign({}, this.pluginData); c.modes = Object.assign({}, this.modes);
    c.componentProperties = JSON.parse(JSON.stringify(this.componentProperties));
    if (this.children) for (const k of this.children) c.appendChild(k.clone());
    return c;
  }
  get absoluteBoundingBox() { let x = this.x, y = this.y, p = this.parent; while (p && p.type !== 'PAGE') { x += p.x; y += p.y; p = p.parent; } return { x, y, width: this.width, height: this.height }; }
  get absoluteRenderBounds() { return this.absoluteBoundingBox; }
  async getMainComponentAsync() { return this.__main || null; }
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
    loadFontAsync: async () => {}, getLocalTextStylesAsync: async () => [],
    importComponentByKeyAsync: async (k) => makeComponent('comp-' + k),
    importComponentSetByKeyAsync: async (k) => (k === HEADER_KEY ? headerSet : k === CELL_KEY ? cellSet : k === HUB_KPI_KEY ? hubKpi : looseSet(k)),
    importStyleByKeyAsync: async (k) => ({ id: 'S:' + k }),
    viewport: { scrollAndZoomIntoView() {} },
    variables: {
      importVariableByKeyAsync: async (k) => { if (!vars.has(k)) vars.set(k, { id: 'V:' + k, key: k, name: k === 'a771aea95afb11f5b90f8f5217e1a24e45559511' ? 'Black/black-alpha-60' : 'var-' + k, variableCollectionId: COLLECTION.id }); return vars.get(k); },
      getVariableCollectionByIdAsync: async () => COLLECTION,
      getVariableByIdAsync: async (id) => [...vars.values()].find((v) => v.id === id) || null,
      setBoundVariableForPaint: (p, f, v) => Object.assign({}, p, { boundVariables: { color: { id: v.id } } })
    }
  }
};
vm.createContext(sandbox);
vm.runInContext(`${code}\nthis.__x = { SB, qaSelfcheck };`, sandbox, { filename: 'code.js' });
const { SB, qaSelfcheck } = sandbox.__x;

const specFile = path.join(__dirname, 'fixtures', 'overview-mini.screens.json');
const specs = JSON.parse(fs.readFileSync(specFile, 'utf8'));

(async () => {
  const R = await SB.buildBatch(specs, page, { dark: true });
  if (R.errors.length) console.log(R.errors);
  assert(R.errors.length === 0, '生成沒有錯誤');
  const hm = registry.get(R.hmId);
  assert(hm && hm.type === 'SECTION' && /^HM_平台後台-營運總覽--\d{4}\/\d{2}\/\d{2} 修正$/.test(hm.name), `HM Section 命名正確：${hm && hm.name}`);
  assert(hm.x === 2000 + 256 && hm.y === 0, 'HM 放在現有內容右邊 256、頂端對齊');
  const secs = hm.children.map((s) => s.name);
  assert(JSON.stringify(secs) === JSON.stringify(['Light--PC', 'Light--Mobile', 'Dark--PC', 'Dark--Mobile']), `裝置 Section 依序：${secs.join('、')}`);
  const [lpc, lmo, dpc, dmo] = hm.children;
  assert(lpc.x === 100 && lpc.y === 100, 'Light--PC 在 HM 內距 100');
  assert(lmo.x === lpc.x + lpc.width + 36, 'Light 一列裝置間距 36');
  assert(dpc.y === lpc.y + Math.max(lpc.height, lmo.height) + 128, 'Dark 列在 Light 下方 128');
  assert(dpc.x === lpc.x && dmo.x === lmo.x, 'Dark 與 Light 同裝置對齊');
  const box = lpc.children[0];
  assert(box.name === 'PC' && box.layoutMode === 'HORIZONTAL' && box.layoutWrap === 'WRAP' && box.itemSpacing === 36 && box.counterAxisSpacing === 36 && box.x === 100 && box.y === 100, '裝置框：橫向換行、間距 36、Section 內距 100');
  const wrap = box.children[0];
  assert(wrap.name === '今日' && wrap.layoutMode === 'VERTICAL', `每個狀態一個包裝框，名稱用 label：${wrap.name}`);
  const label = wrap.children[0];
  assert(label.name === '說明標籤' && label.height === 92 && label.children[0].fontSize === 18 && label.children[0].fontName.style === 'Semi Bold', '說明標籤 92 高、Semi Bold 18');
  const scrL = wrap.children[1];
  assert(scrL.name === '營運總覽 — 今日 — PC', `畫面命名：${scrL.name}`);
  const scrD = dpc.children[0].children[0].children[1];
  assert(scrD.name === '營運總覽 — 今日 — PC — Dark', `Dark 畫面加後綴：${scrD.name}`);
  assert(scrD.modes[COLLECTION.id] === '3876:1' && scrL.modes[COLLECTION.id] !== '3876:1', 'Dark 畫面切 Color Mode＝Dark，Light 不受影響');
  assert(lmo.children[0].children.length === 2, 'Mobile 用 labelShort 一樣兩個狀態');
  assert(lmo.children[0].children[1].name === '空', `labelShort.mobile 生效：${lmo.children[0].children[1].name}`);

  // Hub 表格
  const tbl = scrL.findOne((n) => n.name === '站點表格');
  assert(tbl && tbl.clipsContent === true, '表格區開 clip');
  const head = tbl.children[0];
  assert(head.name === '表頭' && head.children.every((i) => i.__main && i.__main.parent === headerSet), '表頭全部是 report-column-header');
  assert(head.children.map((i) => i.__main.name).join('|') === '類別=站點|類別=交易總額|類別=交易筆數|類別=投分', '表頭 variant 依欄名；沒有專屬 variant 的數值欄用「投分」');
  assert(head.children[3].findOne((n) => n.type === 'TEXT').characters === '平均單筆', '代用表頭覆寫文字');
  assert(R.warnings.some((w) => w.includes('共用層代用：表頭「平均單筆」')), '列出「共用層代用」');
  assert(head.children.every((i) => i.height === 40), '表頭高 40');
  const rows = tbl.children.filter((n) => n.name === '列');
  assert(rows.length === 2, '兩列資料');
  const [site, amt, cnt, avg] = rows[0].children;
  assert(site.__main.name === '類型=名稱' && site.componentProperties['名稱#8034:22'].value === '站點 A', '文字欄用「名稱」');
  assert(amt.__main.name === '類型=數值' && amt.componentProperties['數值#8034:19'].value === '58,188' && amt.componentProperties['數值2#8035:24'].value === '00' && amt.componentProperties['Show 小數後四位#8035:36'].value === true, '金額拆成 58,188＋00');
  assert(cnt.componentProperties['數值#8034:19'].value === '1,455' && cnt.componentProperties['Show 小數後四位#8035:36'].value === false, '筆數不顯示小數');
  assert(avg.__main.name === '類型=無數值', '空值用「無數值」');
  assert(rows[0].children.every((i) => i.layoutSizingHorizontal === 'FILL'), 'PC 欄寬平分（FILL）');
  const mtbl = lmo.children[0].children[0].children[1].findOne((n) => n.name === '站點表格');
  assert(mtbl.children[0].children.every((i) => i.layoutSizingHorizontal === 'FIXED'), '手機欄寬固定（依內容量）');
  const emptyTbl = lpc.children[0].children[1].children[1].findOne((n) => n.name === '站點表格');
  assert(emptyTbl.children.length === 2 && emptyTbl.children[1].children[0].__main.name === '類型=無名稱', 'emptyRow：保留表頭，一列「-」');

  // ref → Hub
  const kpi = scrL.findOne((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === hubKpi);
  assert(kpi && kpi.__main.name === '狀態=Default, 裝置=PC', 'overview-kpi-card（候選）改用 Hub 的 platform-overview-kpi-card');
  const mk = lmo.children[0].children[0].children[1].findOne((n) => n.type === 'INSTANCE' && n.__main && n.__main.parent === hubKpi);
  assert(mk && mk.__main.name === '狀態=Default, 裝置=Mobile', 'variantByDevice 生效');
  assert(R.counts.hub > 0, `報告計入 Hub 元件 ${R.counts.hub} 個`);

  // 找不到 ref
  const R2 = await SB.buildBatch([{ name: 'X', page: 'platform.overview', shell: { type: 'platform-backend' }, devices: ['pc'], themes: ['light'], children: [{ type: 'component', ref: 'not-exist（候選）' }] }], page, {});
  assert(R2.errors.some((e) => e.includes('找不到元件「not-exist（候選）」')), '找不到的 ref 會報錯');
  assert(registry.get(R2.hmId).children.length === 1, 'themes:["light"] 時只產生 Light');

  // 分頁：超過 pageSize
  const many = Array.from({ length: 12 }, (_, k) => ({ site: '站' + k, amount: '1.00' }));
  const R3 = await SB.buildBatch([{ name: 'P', page: 'platform.overview', devices: ['pc'], themes: ['light'], children: [{ type: 'table', name: '站點表格', columns: [{ key: 'site', title: '站點', kind: 'text' }, { key: 'amount', title: '交易總額', kind: 'number' }], rows: many }] }], page, {});
  const t3 = registry.get(R3.hmId).findOne((n) => n.name === '站點表格');
  assert(t3.children.filter((n) => n.name === '列').length === 10, '超過 10 筆只畫第一頁');

  // 驗收 JSON：handoff/2026-12-03-platform-overview/platform-overview.screens.json 整份跑完（10 狀態 × 3 裝置 × Light／Dark）
  const accept = path.join(__dirname, '..', '..', '..', 'handoff', '2026-12-03-platform-overview', 'platform-overview.screens.json');
  if (fs.existsSync(accept)) {
    const ids = ['platform-overview-update-status', 'platform-overview-trend-chart', 'platform-overview-table-skeleton'];
    storage.get('bdhm-hub-swap-index').sets.push(...ids.map((id) => ({ key: 'k' + id, name: id, canonicalId: id, page: '04_功能元件', variants: [] })));
    sandbox.figma.importComponentSetByKeyAsync = ((orig) => async (k) => (k.startsWith('kplatform-') ? looseSet(k) : orig(k)))(sandbox.figma.importComponentSetByKeyAsync);
    const all = JSON.parse(fs.readFileSync(accept, 'utf8'));
    const RA = await SB.buildBatch(all, page, { dark: true });
    if (RA.errors.length) console.log(RA.errors.slice(0, 10));
    assert(RA.errors.length === 0, '驗收 JSON（營運總覽 10 個狀態）生成沒有錯誤');
    const hmA = registry.get(RA.hmId);
    assert(hmA.children.map((x) => x.name).join('、') === 'Light--PC、Light--Tablet、Light--Mobile、Dark--PC、Dark--Tablet、Dark--Mobile', '驗收：Light／Dark × PC／Tablet／Mobile 六個 Section');
    assert(hmA.children[0].children[0].children.length === 10 && hmA.children[1].children[0].children.length === 7 && hmA.children[2].children[0].children.length === 7, '驗收：PC 10 個狀態、Tablet／Mobile 各 7 個（依 JSON 的 devices）');
    const legacy = hmA.findAll((n) => n.type === 'INSTANCE' && /DataTable/.test(n.name));
    assert(legacy.length === 0, '驗收：沒有 DataTable（10px）');
    const local = hmA.findAll((n) => n.type === 'INSTANCE' && n.__main && n.__main.remote === false);
    assert(local.length === 0, '驗收：沒有本地（候選）元件 Instance，全部走 Hub／Core');
    const loadWrap = hmA.children[0].children[0].children.find((w) => w.name === '載入中');
    const loadTbl = loadWrap.children[1].findOne((n) => n.name === '站點表格');
    assert(loadTbl.children.length === 2 && loadTbl.children[0].name === '表頭' && loadTbl.children[1].type === 'INSTANCE', '驗收：載入中保留表頭，資料列換成 Hub 骨架元件');
    assert(hmA.children[0].children[0].children.map((w) => w.name).includes('部分區塊更新失敗（玩家概況）'), '驗收：說明標籤用 JSON 的 label');
    assert(RA.warnings.filter((w) => w.includes('共用層代用')).length === 0, '驗收：表頭「站點／交易總額／交易筆數」都有專屬 variant，不需代用');
  }

  // 自我檢查跑得完
  const qa = await qaSelfcheck(page, [R.hmId]);
  assert(typeof qa.total === 'number', `自我檢查完成（${qa.total} 筆；假 Figma 不排版，數字僅供參考）`);
  console.log('✓ 畫面生成（v1.4.0）：Hub 表格、ref 解析、Light／Dark、HM Section 排版');
})().catch((e) => { console.error(e); process.exit(1); });
