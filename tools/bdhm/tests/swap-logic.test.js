'use strict';
/*
 * 「換成 Hub」流程的行為測試：用一個最小的假 Figma 文件模型實際執行 code.js 裡的
 * buildHubSwapIndex → buildSwapPlan → dryRunSwapPlan → runSwapPlan，確認：
 *   - Hub 指紋索引與交付稿本地元件能用指紋配對成替換計畫
 *   - 替換後覆寫的文字、顯示狀態、圖層名稱會被還原
 *   - 結果不一致的實例會自動換回本地元件並列入 kept
 *   - 非有效 Page、位於其他實例或本地母元件內的實例不會被動到
 *   - 實例全部換走的本地元件會加上 _封存/ 前綴，仍有實例的不會
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');

let nextId = 1;
const registry = new Map();
const instances = new Set();

class FakeNode {
  constructor(type, name, props = {}) {
    this.id = props.id || `9:${nextId++}`;
    this.type = type;
    this.name = name;
    this.visible = props.visible !== false;
    this.width = props.width || 100;
    this.height = props.height || 20;
    this.parent = null;
    this.removed = false;
    this.__pluginData = {};
    if (type === 'TEXT') this.characters = props.characters || '';
    if (type !== 'TEXT') this.children = [];
    registry.set(this.id, this);
  }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  findAll(cb) { const out = []; const rec = (n) => { for (const c of n.children || []) { if (cb(c)) out.push(c); rec(c); } }; rec(this); return out; }
  findAllWithCriteria({ types }) { return this.findAll((n) => types.includes(n.type)); }
  getPluginData(key) { return this.__pluginData[key] || ''; }
  setPluginData(key, value) { this.__pluginData[key] = value; }
}

class FakeComponent extends FakeNode {
  constructor(name, props = {}) { super('COMPONENT', name, props); this.key = props.key || ''; this.remote = Boolean(props.remote); }
  async getInstancesAsync() { return [...instances].filter((i) => i.__main === this && !i.removed); }
}

class FakeInstance extends FakeNode {
  constructor(main, props = {}) { super('INSTANCE', main.name, props); this.width = main.width; this.height = main.height; this.__main = null; this.mainComponent = main; instances.add(this); }
  get mainComponent() { return this.__main; }
  set mainComponent(main) {
    // 跟真實 Figma 一樣：換 main 會依新 main 重建子圖層（此假模型不保留覆寫，讓還原邏輯被完整驗證）
    for (const c of this.children) markRemoved(c);
    this.__main = main;
    this.children = [];
    for (const c of main.children) this.appendChild(cloneNode(c));
    this.width = main.width; this.height = main.height;
  }
  async getMainComponentAsync() { return this.__main; }
}

function markRemoved(node) { node.removed = true; instances.delete(node); for (const c of node.children || []) markRemoved(c); }

function cloneNode(node) {
  if (node.type === 'INSTANCE') { const copy = new FakeInstance(node.__main); copy.name = node.name; copy.visible = node.visible; return copy; }
  const copy = new FakeNode(node.type, node.name, { width: node.width, height: node.height, visible: node.visible, characters: node.characters });
  for (const c of node.children || []) copy.appendChild(cloneNode(c));
  return copy;
}

function makePage(name) {
  const page = new FakeNode('PAGE', name);
  page.loadAsync = async () => {};
  return page;
}

function makeSet(name, variants, opts = {}) {
  const set = new FakeNode('COMPONENT_SET', name);
  set.key = opts.key || '';
  for (const v of variants) {
    const comp = new FakeComponent(v.name, { width: v.width || 120, height: 24, key: opts.key ? `${opts.key}-${v.name}` : '', remote: opts.remote });
    comp.appendChild(new FakeNode('TEXT', 'label', { characters: v.label || 'Label' }));
    const icon = comp.appendChild(new FakeNode('FRAME', 'icon', { width: 16, height: 16, visible: v.iconVisible !== false }));
    icon.appendChild(new FakeNode('VECTOR', 'shape'));
    if (v.extra) comp.appendChild(new FakeNode('TEXT', 'extra', { characters: v.extra }));
    set.appendChild(comp);
  }
  return set;
}

const posted = [];
const versions = [];
const sandbox = {
  console,
  __html__: '',
  figma: {
    showUI() {},
    ui: { onmessage: null, postMessage: (msg) => posted.push(msg) },
    clientStorage: { __store: new Map(), async getAsync(k) { return this.__store.get(k); }, async setAsync(k, v) { this.__store.set(k, JSON.parse(JSON.stringify(v))); } },
    notify() {},
    commitUndo() {},
    mixed: Symbol('mixed'),
    loadFontAsync: async () => {},
    getNodeByIdAsync: async (id) => { const n = registry.get(id); return n && !n.removed ? n : null; },
    importComponentSetByKeyAsync: async (key) => { for (const n of registry.values()) if (n.type === 'COMPONENT_SET' && n.key === key) return n; throw new Error('not found'); },
    importComponentByKeyAsync: async (key) => { for (const n of registry.values()) if (n.type === 'COMPONENT' && n.key === key) return n; throw new Error('not found'); },
    saveVersionHistoryAsync: async (title) => { versions.push(title); return { id: 'v1' }; },
    fileKey: 'hub-file',
    root: { name: 'Core Components Hub', children: [] },
    currentPage: { name: 'Page', selection: [] }
  }
};
vm.createContext(sandbox);
vm.runInContext(`${code}\nthis.__exports = { buildHubSwapIndex, buildSwapPlan, dryRunSwapPlan, runSwapPlan, writeMetadata, mapSwapVariants, loadSwapState, swapRestore };`, sandbox, { filename: 'code.js' });
const { buildHubSwapIndex, buildSwapPlan, dryRunSwapPlan, runSwapPlan, writeMetadata, loadSwapState, swapRestore } = sandbox.__exports;

function assert(cond, message) { if (!cond) throw new Error(message); }
function last(type) { const m = [...posted].reverse().find((x) => x.type === type); if (!m) { const err = posted.find((x) => x.type === 'error'); throw new Error(`沒有收到 ${type}${err ? `：${err.message}` : ''}`); } return m; }

(async () => {
  // --- Hub 檔 -------------------------------------------------------------------------
  const hubPage = makePage('04_功能元件 / Feature Components');
  const hubButton = hubPage.appendChild(makeSet('Button', [{ name: 'State=Default' }, { name: 'State=Error', iconVisible: false }], { key: 'hub-button' }));
  writeMetadata(hubButton, { canonicalId: 'report-action-button', status: 'approved' });
  // Hub 的 Row 和本地版本結構不同（多了一段文字）→ 指紋不同，不應被配對
  const hubRow = hubPage.appendChild(makeSet('Row', [{ name: 'Type=Default', extra: 'Hub 才有' }], { key: 'hub-row' }));
  writeMetadata(hubRow, { canonicalId: 'report-row', status: 'approved' });
  // 跟 Button 一模一樣的 Hub 元件（例如重複收錄），應列在 alsoMatches 而不是搶走配對
  const hubButtonDup = hubPage.appendChild(makeSet('Button copy', [{ name: 'State=Default' }, { name: 'State=Error', iconVisible: false }], { key: 'hub-button-dup' }));
  writeMetadata(hubButtonDup, { canonicalId: 'zz-duplicate-button', status: 'approved' });
  const hubPage2 = makePage('03_共用模式 / Shared Patterns');
  const hubTag = hubPage2.appendChild(makeSet('Tag', [{ name: 'Type=Info' }], { key: 'hub-tag' }));
  writeMetadata(hubTag, { canonicalId: 'status-tag', status: 'approved' });
  hubPage2.loadAsync = async () => { throw new Error('預設只讀目前 Page，不得載入其他 Page'); };
  sandbox.figma.root = { name: 'Core Components Hub', children: [hubPage, hubPage2] };
  sandbox.figma.fileKey = 'hub-file';
  sandbox.figma.currentPage = hubPage;
  await buildHubSwapIndex('page');
  // v1.4.0（RQ-2026-12-03-08）：逐筆進度、完成統計、每頁建立時間
  const prog = posted.filter((m) => m.type === 'hub-swap-index-progress');
  assert(prog.length >= 3 && prog[prog.length - 1].total === 3, `應逐筆回報進度（已處理 x／y），實際 ${JSON.stringify(prog.slice(-1))}`);
  assert(prog.some((m) => /Button/.test(m.current)), '進度應帶目前處理的元件名稱');
  let first = last('hub-swap-index-built');
  assert(first.added === 3 && first.updated === 0 && typeof first.elapsed === 'number', `完成時應回報加入／更新／耗時：${JSON.stringify(first)}`);
  assert(first.pageMeta && first.pageMeta['04_功能元件 / Feature Components'] && first.pageMeta['04_功能元件 / Feature Components'].builtAt, '索引摘要應包含每頁最後建立時間');
  const builtCount = posted.filter((m) => m.type === 'hub-swap-index-built').length;
  await buildHubSwapIndex('page'); // 結構沒變：只提示「已是最新」，不重建
  assert(last('hub-swap-index-uptodate').pages[0].count === 3, '結構沒變時應提示索引已是最新');
  assert(posted.filter((m) => m.type === 'hub-swap-index-built').length === builtCount, '已是最新時不應重建');
  await buildHubSwapIndex('page', true); // 使用者確認後強制重建：同一頁覆蓋，不重複累加
  let built = last('hub-swap-index-built');
  assert(built.count === 3 && built.variants === 5 && built.added === 0 && built.updated === 3, `Hub 指紋索引數量不正確：${JSON.stringify(built)}`);
  hubPage2.loadAsync = async () => {};
  sandbox.figma.currentPage = hubPage2;
  await buildHubSwapIndex('page');
  built = last('hub-swap-index-built');
  assert(built.count === 4 && built.added === 1 && Object.keys(built.pages).length === 2, `切頁後應逐頁累加：${JSON.stringify(built)}`);
  // v1.4.1：用 MCP 收錄、沒有 pluginData 的元件，canonicalId 從名稱「[…]」讀；兩者都沒有的列為「沒有 canonicalId」，Page 仍要列出
  const hubPage7 = makePage('04_功能元件 / Feature Components · 分頁 7');
  hubPage7.appendChild(makeSet('[cross-site-test-dialog] 測試彈窗 / Test Dialog', [{ name: '裝置=PC', extra: '分頁7 專用' }], { key: 'hub-p7' }));
  hubPage7.appendChild(makeSet('沒有編號的元件', [{ name: 'Type=A', extra: '無編號' }], { key: 'hub-p7-noid' }));
  sandbox.figma.root = { name: 'Core Components Hub', children: [hubPage, hubPage2, hubPage7] };
  sandbox.figma.currentPage = hubPage7;
  await buildHubSwapIndex('page');
  built = last('hub-swap-index-built');
  const m7 = built.pageMeta['04_功能元件 / Feature Components · 分頁 7'];
  assert(built.added === 1 && m7.count === 1 && m7.fromName === 1 && m7.missing === 1 && m7.candidates === 2, `沒有 pluginData 時應從名稱讀 canonicalId，並回報缺少的數量：${JSON.stringify(m7)}`);
  sandbox.figma.root = { name: 'Core Components Hub', children: [hubPage, hubPage2] };
  sandbox.figma.currentPage = hubPage2;

  // --- 交付稿 -------------------------------------------------------------------------
  const compPage = makePage('Components');
  const keyPage = makePage('        Key Screens 🔖v0.1.1');
  const sketchPage = makePage('Sketch');
  const localButton = compPage.appendChild(makeSet('Button', [{ name: 'State=Default' }, { name: 'State=Error', iconVisible: false }]));
  const localRow = keyPage.appendChild(makeSet('Row', [{ name: 'Type=Default' }]));
  const screen = keyPage.appendChild(new FakeNode('FRAME', 'Screen'));
  const btnA = screen.appendChild(new FakeInstance(localButton.children[0]));
  btnA.children[0].characters = '查詢'; btnA.children[1].visible = false; btnA.children[1].name = 'icon-renamed';
  const btnB = screen.appendChild(new FakeInstance(localButton.children[1]));
  btnB.children[1].visible = true; // Hub 預設隱藏的圖層，在本地實例被打開
  const sketchBtn = sketchPage.appendChild(new FakeInstance(localButton.children[0]));
  const row = screen.appendChild(new FakeInstance(localRow.children[0]));
  // 本地母元件裡的 Button 實例（屬於母元件定義）不應被直接替換
  const insideMaster = localRow.children[0].appendChild(new FakeInstance(localButton.children[0]));
  sketchPage.loadAsync = async () => { throw new Error('不得載入非有效 Page（歷史／Sketch Page）'); };
  sandbox.figma.root = { name: '報表紀錄', children: [compPage, keyPage, sketchPage] };
  sandbox.figma.fileKey = 'delivery-file';

  await buildSwapPlan('Key Screens|Handoff');
  const planMsg = last('swap-plan-built');
  const plan = planMsg.plan;
  assert(plan.sets.length === 1 && plan.sets[0].local === localButton.id && plan.sets[0].hubKey === 'hub-button', `Button 應配對到 report-action-button：${JSON.stringify(plan.sets)}`);
  assert(plan.sets[0].activeInstances === 2, `有效 Page 上應只有 2 個 Button 實例，實際 ${plan.sets[0].activeInstances}`);
  assert((plan.sets[0].alsoMatches || []).includes('zz-duplicate-button'), '重複的 Hub 元件應列在 alsoMatches');
  assert(plan.unmatched.some((x) => x.local === localRow.id), '結構不同的 Row 應列為 unmatched');

  let importCalls = 0;
  const origImportSet = sandbox.figma.importComponentSetByKeyAsync, origImport = sandbox.figma.importComponentByKeyAsync;
  sandbox.figma.importComponentSetByKeyAsync = async (k) => { importCalls += 1; return origImportSet(k); };
  sandbox.figma.importComponentByKeyAsync = async (k) => { importCalls += 1; return origImport(k); };
  await dryRunSwapPlan(plan);
  assert(importCalls === 0, `v1.1.36：試算不應匯入任何 Hub 元件，實際匯入 ${importCalls} 次`);
  const checked = last('swap-plan-checked');
  assert(checked.total === 2, `試算應處理 2 個實例，實際 ${checked.total}`);
  assert(btnA.mainComponent === localButton.children[0], '試算不得修改檔案');

  // 跑之前先讓 btnB 變成「換完會不一致」的情況：本地 variant 多一段 Hub 沒有的可見文字
  const localError = localButton.children[1];
  const note = localError.appendChild(new FakeNode('TEXT', 'note', { characters: '本地才有' }));
  btnB.mainComponent = localError; btnB.children[1].visible = true;

  plan.batchSize = 10; // 測試用：一批就能處理完 2 個
  await runSwapPlan(plan);
  const result = last('swap-plan-result');
  assert(versions.length === 1, '執行前應先存版本紀錄');
  assert(result.remaining === 0, `兩個實例應在一批內處理完，剩餘 ${result.remaining}`);
  assert(btnA.mainComponent === hubButton.children[0], 'btnA 應改指到 Hub 的 State=Default');
  assert(btnA.children[0].characters === '查詢', '覆寫的文字應被還原');
  assert(btnA.children[1].visible === false, '覆寫的顯示狀態應被還原');
  assert(btnA.children[1].name === 'icon-renamed', '覆寫的圖層名稱應被還原');
  assert(result.swapped === 1 && result.kept.length === 1 && result.kept[0].nodeId === btnB.id, `btnB 應因不一致被換回本地：${JSON.stringify(result.kept)}`);
  assert(btnB.mainComponent === localButton.children[1], 'btnB 應換回本地元件');
  assert(btnB.children[1].visible === true && btnB.children[2].characters === '本地才有', '換回後 btnB 應保持原樣');
  assert(sketchBtn.mainComponent === localButton.children[0], '非有效 Page 的實例不得被替換');
  assert(insideMaster.mainComponent === localButton.children[0], '本地母元件內的實例不得被替換');
  assert(row.mainComponent === localRow.children[0], '不在計畫中的元件不得被替換');
  assert(!localButton.name.startsWith('_封存/'), '預設不自動封存本地元件');

  // 同一份計畫再按一次：已換成 Hub 的不會再找到，比對不一致而保留本地的 btnB 也不會重試
  await runSwapPlan(plan);
  const again = last('swap-plan-result');
  assert(again.batch.processed === 0 && again.swapped === 1 && again.kept.length === 1 && versions.length === 1, `重按不應重做或重試：${JSON.stringify(again.batch)}`);

  // 分批：多放幾個實例，batchSize=10 時要分兩批
  localError.children.splice(localError.children.indexOf(note), 1);
  const extra = [];
  for (let i = 0; i < 14; i += 1) { const x = screen.appendChild(new FakeInstance(localButton.children[0])); x.children[0].characters = `第${i}列`; extra.push(x); }
  plan.createdAt = 'second-plan'; // 新計畫 → 進度重新計算，btnB 會再試一次
  btnB.mainComponent = localError; btnB.children[1].visible = true;
  await runSwapPlan(plan);
  const b1 = last('swap-plan-result');
  assert(b1.batch.processed === 10 && b1.remaining === 5, `第一批應處理 10 個、剩 5 個：${JSON.stringify({ batch: b1.batch, remaining: b1.remaining })}`);
  assert(versions.length === 2, '新計畫的第一批應再存一次版本紀錄');
  await runSwapPlan(plan);
  const b2 = last('swap-plan-result');
  assert(b2.batch.processed === 5 && b2.remaining === 0 && b2.kept.length === 0 && b2.swapped === 15, `第二批應處理剩下 5 個：${JSON.stringify({ batch: b2.batch, remaining: b2.remaining, swapped: b2.swapped })}`);
  assert(versions.length === 2, '同一份計畫的後續批次不應重複存版本');
  assert(btnB.mainComponent === hubButton.children[1] && btnB.children[1].visible === true, 'btnB 應換到 Hub 的 State=Error，且打開的圖層要被還原');
  assert(extra.every((x, i) => x.mainComponent === hubButton.children[0] && x.children[0].characters === `第${i}列`), '分批替換後每個實例的文字都應還原');
  assert(b2.emptiedOnActivePages.includes('Button'), '全部完成後應列出有效 Page 上已不再使用的本地元件');
  assert(sketchBtn.mainComponent === localButton.children[0], 'Sketch Page 的實例仍不得被替換');

  // 在別的檔案執行同一份計畫應被擋下
  sandbox.figma.fileKey = 'other-file';
  let blocked = false;
  try { await runSwapPlan(plan); } catch (error) { blocked = /另一個檔案/.test(error.message); }
  assert(blocked, '計畫屬於其他檔案時應拒絕執行');

  // v1.1.38：掃描中斷後接續、換版本（插件重開）後接續
  sandbox.figma.fileKey = 'resume-file';
  const rComp = makePage('Components');
  const rPage1 = makePage('Key Screens A');
  const rPage2 = makePage('Key Screens B');
  const rButton = rComp.appendChild(makeSet('Button', [{ name: 'State=Default' }, { name: 'State=Error', iconVisible: false }]));
  for (const pg of [rPage1, rPage2]) { const f = pg.appendChild(new FakeNode('FRAME', 'Screen')); for (let i = 0; i < 3; i += 1) f.appendChild(new FakeInstance(rButton.children[0])); }
  let p1Loads = 0, p2Fail = true;
  rPage1.loadAsync = async () => { p1Loads += 1; };
  rPage2.loadAsync = async () => { if (p2Fail) throw new Error('模擬記憶體不足當掉'); };
  sandbox.figma.root = { name: '事件設置', children: [rComp, rPage1, rPage2] };
  let crashed = false;
  try { await buildSwapPlan('Key Screens'); } catch (_) { crashed = true; }
  assert(crashed && p1Loads === 1, '第二頁中斷前，第一頁應已掃完');
  vm.runInContext('swapTargetCache = null', sandbox); // 模擬關掉插件、換新版
  p2Fail = false;
  await buildSwapPlan('Key Screens');
  const resumed = last('swap-plan-built');
  assert(p1Loads === 1, `接續時不應重掃已完成的第一頁（實際載入 ${p1Loads} 次）`);
  assert(resumed.resumedPages === 1 && resumed.plan.sets[0].activeInstances === 6, `接續後的計數要和完整掃描一致：${JSON.stringify({ resumedPages: resumed.resumedPages, sets: resumed.plan.sets.map((x) => x.activeInstances) })}`);
  await loadSwapState();
  assert(last('swap-state').plan.createdAt === resumed.plan.createdAt, '計畫應自動保存，插件重開後可還原');
  await dryRunSwapPlan(resumed.plan);
  assert(last('swap-plan-checked').total === 6, '試算應找到 6 個實例');
  vm.runInContext('swapTargetCache = null', sandbox);
  const loadsBefore = p1Loads;
  await dryRunSwapPlan(resumed.plan);
  assert(p1Loads === loadsBefore && last('swap-plan-checked').total === 6, '插件重開後試算應沿用保存的實例清單，不重掃 Page');
  await buildSwapPlan('Key Screens', true);
  assert(last('swap-plan-built').resumedPages === 0 && p1Loads === loadsBefore + 1, '「重新掃描」應捨棄進度從頭開始');

  // v1.1.39：內層元件不在計畫裡，但 Hub 內層同一組有同名 variant → 改指到同名 variant
  const scoreSet = makeSet('結果比分輸入', [{ name: '狀態=預設' }, { name: '狀態=尚未輸入' }]);
  const outer = new FakeNode('INSTANCE', 'hub-outer');
  const inner = new FakeInstance(scoreSet.children[0]);
  outer.appendChild(inner);
  const localScore = new FakeComponent('狀態=尚未輸入');
  const goalNone = () => null; goalNone.keepSameName = true;
  await swapRestore(outer, { mains: { '/0': localScore }, vis: {}, text: {}, names: {}, pads: {}, geo: {}, pad: null, name: 'hub-outer', mn: null, mx: null }, goalNone, { fontFail: 0 });
  assert(inner.mainComponent === scoreSet.children[1], `應改指到同組同名 variant「狀態=尚未輸入」，實際 ${inner.mainComponent && inner.mainComponent.name}`);

  console.log('✓ 換成 Hub：只載入有效 Page、指紋配對、還原覆寫、不一致自動換回、分批與續跑、中斷後接續');
})().catch((error) => { console.error(error); process.exit(1); });
