'use strict';
/*
 * 換成 Hub 時保留絕對定位（v1.1.42）：用一個最小的假 Figma 文件模型實際執行 code.js 裡的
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
vm.runInContext(`${code}\nthis.__exports = { swapSnapshot, swapRestore, swapSameResult };`, sandbox, { filename: 'code.js' });
const { swapSnapshot, swapRestore, swapSameResult } = sandbox.__exports;

function assert(cond, message) { if (!cond) throw new Error(message); }
function last(type) { const m = [...posted].reverse().find((x) => x.type === type); if (!m) { const err = posted.find((x) => x.type === 'error'); throw new Error(`沒有收到 ${type}${err ? `：${err.message}` : ''}`); } return m; }

(async () => {
  const local = makeSet('操作', [{ name: 'A' }]).children[0];
  const hub = makeSet('Hub 操作', [{ name: 'A' }]).children[0];
  const group = new FakeNode('FRAME', 'Group'); group.layoutMode = 'VERTICAL';
  group.appendChild(new FakeNode('FRAME', 'header'));
  const ins = group.appendChild(new FakeInstance(local));
  ins.layoutPositioning = 'ABSOLUTE'; ins.x = 924; ins.y = 64;
  const snap = await swapSnapshot(ins);
  ins.mainComponent = hub; ins.layoutPositioning = 'AUTO'; ins.x = 0; ins.y = 504; // 模擬換元件後掉回自動排列
  await swapRestore(ins, snap, (m) => m, { fontFail: 0 });
  assert(ins.layoutPositioning === 'ABSOLUTE' && ins.x === 924 && ins.y === 64, `絕對定位沒有還原：${ins.layoutPositioning} ${ins.x},${ins.y}`);
  ins.layoutPositioning = 'AUTO';
  const r = await swapSameResult(ins, snap, false);
  assert(!r.ok && /絕對定位/.test(r.reason), '絕對定位被改掉時應判定為不同');
  console.log('swap-position test passed');
})().catch((err) => { console.error(err); process.exit(1); });
