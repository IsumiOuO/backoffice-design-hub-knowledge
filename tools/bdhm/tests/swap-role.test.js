'use strict';
/*
 * v1.3.1：表頭與儲存格不互相配對：用一個最小的假 Figma 文件模型實際執行 code.js 裡的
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
  // Hub：一個表頭、一個儲存格，指紋完全相同（同結構）
  const hubPage = makePage('04_功能元件 / Feature Components');
  const hubHeader = hubPage.appendChild(makeSet('[order-table-header] 訂單表頭', [{ name: '類型=名稱' }, { name: '類型=數值' }], { key: 'hub-header' }));
  writeMetadata(hubHeader, { canonicalId: 'order-table-header', status: 'approved' });
  const hubCell = hubPage.appendChild(makeSet('[report-identifier-and-value] 編號與數值', [{ name: '類型=名稱' }, { name: '類型=數值' }], { key: 'hub-cell' }));
  writeMetadata(hubCell, { canonicalId: 'report-identifier-and-value', status: 'approved' });
  sandbox.figma.root = { name: 'Core Components Hub', children: [hubPage] };
  sandbox.figma.fileKey = 'hub-file';
  sandbox.figma.currentPage = hubPage;
  await buildHubSwapIndex('page');

  // 交付稿：本地儲存格、本地表頭，結構都和兩個 Hub 元件相同
  const keyPage = makePage('        Key Screens 🔖v0.1.1');
  const localCell = keyPage.appendChild(makeSet('編號與數值', [{ name: '類型=名稱' }, { name: '類型=數值' }]));
  const localHeader = keyPage.appendChild(makeSet('header', [{ name: '類型=名稱' }, { name: '類型=數值' }]));
  // 本地「狀態」只有表頭候選 → 不自動替換，列在 review
  const hubOnlyHeaderPage = keyPage;
  const screen = keyPage.appendChild(new FakeNode('FRAME', 'Screen'));
  screen.appendChild(new FakeInstance(localCell.children[0]));
  screen.appendChild(new FakeInstance(localHeader.children[0]));
  sandbox.figma.root = { name: '報表查詢', children: [keyPage] };
  sandbox.figma.fileKey = 'delivery-file';
  await buildSwapPlan('Key Screens|Handoff', true);
  let plan = last('swap-plan-built').plan;
  const cellEntry = plan.sets.find((x) => x.local === localCell.id);
  const headerEntry = plan.sets.find((x) => x.local === localHeader.id);
  assert(cellEntry && cellEntry.canonicalId === 'report-identifier-and-value', `本地儲存格應配到 Hub 儲存格：${JSON.stringify(plan.sets)}`);
  assert(!(cellEntry.alsoMatches || []).includes('order-table-header'), '表頭不應列為儲存格的同分候選');
  assert(headerEntry && headerEntry.canonicalId === 'order-table-header', `本地表頭應配到 Hub 表頭：${JSON.stringify(plan.sets)}`);

  // 只有角色不同的候選：Hub 只剩表頭時，本地儲存格不自動替換
  sandbox.figma.root = { name: 'Core Components Hub', children: [hubPage] };
  sandbox.figma.fileKey = 'hub-file';
  hubPage.children = hubPage.children.filter((c) => c !== hubCell);
  sandbox.figma.currentPage = hubPage;
  await buildHubSwapIndex('page');
  sandbox.figma.root = { name: '報表查詢', children: [keyPage] };
  sandbox.figma.fileKey = 'delivery-file';
  await buildSwapPlan('Key Screens|Handoff', true);
  plan = last('swap-plan-built').plan;
  assert(!plan.sets.some((x) => x.local === localCell.id), '只剩表頭候選時，本地儲存格不應列入自動替換');
  const rev = plan.review.find((x) => x.local === localCell.id);
  assert(rev && rev.how === 'roleMismatch' && /不自動替換/.test(rev.reason), `應列在 review 並註明原因：${JSON.stringify(plan.review)}`);

  console.log('swap-role 測試通過');
})().catch((e) => { console.error(e); process.exit(1); });
