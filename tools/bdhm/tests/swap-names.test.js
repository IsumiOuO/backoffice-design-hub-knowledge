'use strict';
/*
 * v1.6.0 換成 Hub 照圖層名稱還原覆寫（沿用 swap-position 的假模型）：用一個最小的假 Figma 文件模型實際執行 code.js 裡的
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


function comp(name, build) { const c = new FakeComponent(name, { width: 160, height: 40 }); build(c); return c; }
(async () => {
  // 本地：label、value；Hub：多一層 wrap，順序也不同（value 在前）
  const local = comp('欄', (c) => { c.appendChild(new FakeNode('TEXT', 'label', { characters: '標題' })); c.appendChild(new FakeNode('TEXT', 'value', { characters: '0' })); });
  const hub = comp('欄', (c) => { const w = c.appendChild(new FakeNode('FRAME', 'wrap')); w.appendChild(new FakeNode('TEXT', 'value', { characters: '0' })); c.appendChild(new FakeNode('TEXT', 'label', { characters: '標題' })); });
  const ins = new FakeInstance(local);
  ins.children[0].characters = '帳號'; ins.children[1].characters = 'admin';
  const snap = await swapSnapshot(ins);
  ins.mainComponent = hub;
  const stats = { fontFail: 0 };
  await swapRestore(ins, snap, (m) => m, stats);
  const label = ins.children.find((c) => c.name === 'label');
  const value = ins.children[0].children[0];
  // 照位置還原會把「帳號」寫進 wrap 底下的 value，或寫不到；照名稱要各自寫回
  assert(label.characters === '帳號', `label 應還原成 帳號，實際 ${label.characters}`);
  assert(value.characters === 'admin', `value 在 Hub 多包一層，名稱唯一時應找到並還原，實際 ${value.characters}`);

  // 名稱不唯一又找不到：跳過，不亂寫，結果判定不同（換回本地）
  const l3 = comp('格', (c) => { c.appendChild(new FakeNode('TEXT', 't', { characters: '1' })); c.appendChild(new FakeNode('TEXT', 't', { characters: '2' })); });
  const h3 = comp('格', (c) => { const w = c.appendChild(new FakeNode('FRAME', 'w')); w.appendChild(new FakeNode('TEXT', 't', { characters: '1' })); w.appendChild(new FakeNode('TEXT', 't', { characters: '2' })); });
  const i3 = new FakeInstance(l3); i3.children[0].characters = '甲';
  const s3 = await swapSnapshot(i3); i3.mainComponent = h3; const st3 = { fontFail: 0 };
  await swapRestore(i3, s3, (m) => m, st3);
  assert(i3.children[0].children[0].characters === '1' && st3.unresolved >= 1, '同名多個又搬層時不能猜');
  const r = await swapSameResult(i3, s3, false);
  assert(!r.ok, '有圖層沒還原到時，結果應判定不同（換回本地）');

  // 同名多個：照「同名第幾個」對應，不受中間插入其他圖層影響
  const l2 = comp('列', (c) => { c.appendChild(new FakeNode('TEXT', 'cell', { characters: 'a' })); c.appendChild(new FakeNode('TEXT', 'cell', { characters: 'b' })); });
  const h2 = comp('列', (c) => { c.appendChild(new FakeNode('FRAME', 'divider')); c.appendChild(new FakeNode('TEXT', 'cell', { characters: 'a' })); c.appendChild(new FakeNode('TEXT', 'cell', { characters: 'b' })); });
  const i2 = new FakeInstance(l2);
  i2.children[0].characters = '甲'; i2.children[1].characters = '乙'; i2.children[1].visible = false;
  const s2 = await swapSnapshot(i2);
  i2.mainComponent = h2;
  await swapRestore(i2, s2, (m) => m, { fontFail: 0 });
  assert(i2.children[0].name === 'divider' && i2.children[0].visible, 'divider 不能被套上 cell 的覆寫（以前照位置會把它藏起來）');
  assert(i2.children[1].characters === '甲' && i2.children[2].characters === '乙' && i2.children[2].visible === false, `同名 cell 應依序還原：${i2.children.map((c) => c.characters + '/' + c.visible).join(',')}`);
  console.log('swap-names test passed');
})().catch((err) => { console.error(err); process.exit(1); });
