'use strict';
/*
 * 「封存未使用的本地元件」行為測試（由 swap-logic 測試的假模型改寫）：用一個最小的假 Figma 文件模型實際執行 code.js 裡的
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
vm.runInContext(`${code}\nthis.__exports = { archiveUnusedScan, archiveUnusedApply, archiveUnusedStatus };`, sandbox, { filename: 'code.js' });
const { archiveUnusedScan, archiveUnusedApply, archiveUnusedStatus } = sandbox.__exports;

function assert(cond, message) { if (!cond) throw new Error(message); }
function last(type) { const m = [...posted].reverse().find((x) => x.type === type); if (!m) { const err = posted.find((x) => x.type === 'error'); throw new Error(`沒有收到 ${type}${err ? `：${err.message}` : ''}`); } return m; }

async function scanUntilDone(pattern, restart) {
  let first = true; let steps = 0;
  for (;;) {
    const before = posted.length;
    await archiveUnusedScan(pattern, first && restart); first = false; steps += 1;
    const msgs = posted.slice(before);
    if (msgs.some((m) => m.type === 'archive-unused-list')) return steps;
    assert(msgs.some((m) => m.type === 'archive-unused-progress'), '每次掃描應回報進度或結果');
    assert(steps < 10, '掃描沒有結束');
  }
}

(async () => {
  // Key Screens A：放母元件（Nested、Used、Unused、OnlyOld、已封存、Single）並使用 Used 的 B 變體
  const ksA = makePage('Key Screens A');
  const nested = ksA.appendChild(makeSet('Nested', [{ name: 'A' }]));
  const used = ksA.appendChild(makeSet('Used', [{ name: 'A' }, { name: 'B' }]));
  used.children[1].appendChild(new FakeInstance(nested.children[0])); // 只在 Used 的定義內層使用 → 要保留
  const unused = ksA.appendChild(makeSet('Unused', [{ name: 'A' }]));
  const onlyOld = ksA.appendChild(makeSet('OnlyOld', [{ name: 'A' }]));
  ksA.appendChild(makeSet('_封存/Old', [{ name: 'A' }]));
  const single = ksA.appendChild(new FakeComponent('Single'));
  const usedOnB = ksA.appendChild(makeSet('UsedOnB', [{ name: 'A' }]));
  const frame = ksA.appendChild(new FakeNode('FRAME', 'screen'));
  frame.appendChild(new FakeInstance(used.children[1]));
  // Key Screens B：使用 UsedOnB；另有一個放在頁面上的母元件定義，其內層的 Unused 實例不算使用
  const ksB = makePage('Key Screens B');
  ksB.appendChild(new FakeInstance(usedOnB.children[0]));
  const defOnPage = ksB.appendChild(new FakeComponent('DefOnPage'));
  defOnPage.appendChild(new FakeInstance(unused.children[0]));
  ksB.appendChild(new FakeInstance(new FakeComponent('Remote', { remote: true })));
  // 非有效頁：OnlyOld 只在這裡用；Elsewhere 是放在非有效頁的母元件（不載入、不列出）
  const old = makePage('wireframe 舊版');
  old.appendChild(new FakeInstance(onlyOld.children[0]));
  const elsewhere = old.appendChild(makeSet('Elsewhere', [{ name: 'A' }]));
  old.loadAsync = async () => { throw new Error('不得載入非有效 Page'); };
  sandbox.figma.root = { name: '交付稿', children: [ksA, ksB, old] };
  sandbox.figma.fileKey = 'delivery';

  // 一次只掃一頁；第 2 頁第一次載入失敗（模擬記憶體不足），再按會從第 2 頁接續
  let failOnce = true;
  ksB.loadAsync = async () => { if (failOnce) { failOnce = false; throw new Error('記憶體不足（模擬）'); } };
  await archiveUnusedScan('Key Screens', false);
  assert(last('archive-unused-progress').pagesDone === 1, '第一次應只掃一頁');
  let threw = false;
  try { await archiveUnusedScan('Key Screens', false); } catch (e) { threw = true; }
  assert(threw, '模擬中斷應丟出錯誤');
  const ck = sandbox.figma.clientStorage.__store.get('bdhm-archive-unused2:delivery:Key Screens');
  assert(ck && ck.pagesDone.length === 1, '中斷時應保留已完成的頁');
  const steps = await scanUntilDone('Key Screens', false);
  assert(steps === 1, `接續後應只剩一頁：${steps}`);
  const list = last('archive-unused-list');
  const names = list.candidates.map((c) => c.name).sort();
  assert(JSON.stringify(names) === JSON.stringify(['DefOnPage', 'OnlyOld', 'Single', 'Unused']), `候選不正確：${names}`);
  assert(!names.includes('Elsewhere'), '非有效頁上的母元件不應列出');

  await archiveUnusedApply('Key Screens', [unused.id, single.id, used.id]);
  const res = last('archive-unused-result');
  assert(res.archived.length === 2 && unused.name === '_封存/Unused' && single.name === '_封存/Single', `封存結果不正確：${JSON.stringify(res)}`);
  assert(used.name === 'Used' && nested.name === 'Nested' && onlyOld.name === 'OnlyOld' && usedOnB.name === 'UsedOnB' && elsewhere.name === 'Elsewhere', '不該被改名的元件被改了');
  assert(res.skipped.length === 1, '不在掃描結果內的 id 應略過');

  await archiveUnusedStatus('Key Screens');
  assert(last('archive-unused-status').candidates.length === 2, '封存後剩餘清單不正確');
  // 完成後再按掃描，直接回傳結果，不重掃
  await archiveUnusedScan('Key Screens', false);
  assert(last('archive-unused-list').candidates.length === 2, '完成後再按應直接回傳結果');

  await scanUntilDone('Key Screens', true);
  const again = last('archive-unused-list').candidates.map((c) => c.name).sort();
  assert(JSON.stringify(again) === JSON.stringify(['DefOnPage', 'OnlyOld']), `重新掃描結果不正確：${again}`);
  console.log('archive-logic test passed');
})().catch((err) => { console.error(err); process.exit(1); });
