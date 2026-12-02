'use strict';
/*
 * 「設計 QA」的行為測試：用最小的假 Figma 模型跑 runDesignQa，確認每條規則抓得到問題、
 * 正確的頁面不會誤報，而且 QA 不修改任何節點。
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');

let nextId = 1;
const registry = new Map();
class N {
  constructor(type, name, p = {}) {
    this.id = p.id || `1:${nextId++}`; this.type = type; this.name = name; this.visible = p.visible !== false;
    this.x = p.x || 0; this.y = p.y || 0; this.width = p.w == null ? 100 : p.w; this.height = p.h == null ? 20 : p.h;
    this.parent = null; this.clipsContent = Boolean(p.clip); this.layoutMode = p.lm || 'NONE'; this.layoutPositioning = p.abs ? 'ABSOLUTE' : 'AUTO';
    this.itemSpacing = p.gap || 0; this.paddingLeft = p.pl || 0; this.paddingRight = p.pr || 0;
    this.explicitVariableModes = p.modes || {};
    if (type === 'TEXT') { this.characters = p.text || ''; this.textStyleId = p.style == null ? 'S:core' : p.style; this.hyperlink = p.link || null; }
    else this.children = [];
    this.__main = p.main || null;
    registry.set(this.id, this);
  }
  add(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } return this; }
  get absoluteBoundingBox() { let x = this.x, y = this.y, p = this.parent; while (p && p.type !== 'PAGE') { x += p.x; y += p.y; p = p.parent; } return { x, y, width: this.width, height: this.height }; }
  findAll(cb) { const out = []; const rec = (n) => { for (const c of n.children || []) { if (cb(c)) out.push(c); rec(c); } }; rec(this); return out; }
  async getMainComponentAsync() { return this.__main; }
}
const frozen = (node) => JSON.stringify([...registry.values()].map((n) => [n.id, n.name, n.x, n.y, n.width, n.height, n.visible, n.characters]));

const posted = [];
const sandbox = {
  console, __html__: '',
  figma: {
    showUI() {}, ui: { onmessage: null, postMessage: (m) => posted.push(m) },
    clientStorage: { s: new Map(), async getAsync(k) { return this.s.get(k); }, async setAsync(k, v) { this.s.set(k, v); } },
    notify() {}, mixed: Symbol('mixed'),
    getNodeByIdAsync: async (id) => registry.get(id) || null,
    variables: { getVariableCollectionByIdAsync: async (id) => ({ id, modes: [{ modeId: 'm-light', name: 'Light' }, { modeId: 'm-dark', name: 'Dark' }] }) },
    root: { name: '報表紀錄', children: [] }, fileKey: 'f', currentPage: null
  }
};
vm.createContext(sandbox);
vm.runInContext(`${code}\nthis.__x = { runDesignQa, mergeQaRules, parseQaRules };`, sandbox, { filename: 'code.js' });
const { runDesignQa, parseQaRules } = sandbox.__x;
function assert(c, m) { if (!c) throw new Error(m); }

function buildPage(good) {
  const page = new N('PAGE', '        Key Screens 🔖v0.1.1-20261116');
  page.selection = [];
  page.loadAsync = async () => {};
  const screens = new N('SECTION', 'HM_系統後台-跨站賠付報表--2026/11/09 修正', { x: 0, y: 0, w: 3000, h: 3000 });
  const light = new N('SECTION', 'Light--Mobile', { x: 80, y: 80, w: 900, h: 1300 });
  const dark = new N('SECTION', good ? 'Dark--Mobile' : 'Light--Mobile', { x: 80, y: 1500, w: 900, h: 1300, modes: { c1: 'm-dark' } });
  const grid = new N('FRAME', 'Mobile', { x: 80, y: 80, w: 760, h: 1100, lm: 'GRID' });
  const cell = new N('FRAME', '待審核', { lm: 'VERTICAL', w: 360, h: 1000 });
  const label = new N('FRAME', 'label', { w: good ? 360 : 420, h: 92 }).add(new N('TEXT', 'l', { text: good ? '待審核' : '審核通過前九月報表待審核', w: 200, h: 30 }));
  const screen = new N('FRAME', 'Mobile-跨站賠付報表', { y: 92, w: 360, h: 800 });
  const content = new N('FRAME', 'Content', { w: 320, h: 300, lm: 'VERTICAL' });
  content.add(new N('TEXT', 'amount', { text: '106,290.00', w: good ? 300 : 360, h: 20, style: good ? 'S:core' : '' }));
  content.add(new N('INSTANCE', 'Divider', { y: 20, w: 320, h: 1 }), new N('INSTANCE', good ? 'Card' : 'Divider', { y: 21, w: 320, h: good ? 40 : 1 }));
  const header = new N('INSTANCE', 'header', { y: 400, w: 320, h: 64, clip: true });
  header.add(new N('FRAME', 'Head', { w: 320, h: good ? 64 : 84 }));
  const overlay = new N('RECTANGLE', 'overlay', { abs: true, w: 360, h: good ? 800 : 820 });
  const localMain = { name: '數據總覽', remote: false, parent: null };
  const remoteMain = { name: '裝置=Mobile', remote: true, parent: { type: 'COMPONENT_SET', name: '審核確認視窗' } };
  const dialog = new N('INSTANCE', '跨站賠付報表審核確認視窗', { abs: true, x: 20, y: good ? 224 : 300, w: 320, h: 352, main: remoteMain });
  const footer = new N('FRAME', 'Footer', { lm: 'HORIZONTAL', w: 320, pl: 16, pr: 16, gap: 12 });
  footer.add(new N('INSTANCE', 'secondary button--dialog', { w: good ? 138 : 78, h: 32 }), new N('INSTANCE', 'secondary button--dialog', { w: good ? 138 : 100, h: 32 }));
  dialog.add(footer);
  const local = new N('INSTANCE', '數據總覽', { y: 500, w: 320, h: 100, main: good ? remoteMain : localMain });
  screen.add(content, header, local, overlay, dialog);
  cell.add(label, screen); grid.add(cell); light.add(grid); screens.add(light, dark);
  const flows = new N('SECTION', 'User Flows/Story-跨站賠付報表', { x: 3128, y: 0, w: 1000, h: 1000 });
  const comps = new N('SECTION', '元件', { x: 4256, y: 0, w: 1000, h: 1000 });
  const content2 = new N('SECTION', '畫面內容組件', { x: 5384, y: 0, w: 1000, h: 1000 });
  const us = new N('SECTION', '📌 userstory 平台後台 - 跨站賠付報表', { x: -2200, y: 0, w: 2000, h: 1000 });
  us.add(new N('TEXT', 'spec', { text: '規格', style: '' }));
  const archive = new N('SECTION', '_封存--舊稿', { x: 0, y: 4000, w: 1000, h: 1000 });
  archive.add(new N('TEXT', 'old', { text: 'YYYY', style: '' }));
  const nav = new N('FRAME', '快捷導覽', { x: 0, y: -3000, w: 2000, h: 1500, lm: 'VERTICAL' });
  nav.add(new N('TEXT', 't1', { text: '畫面內容組件', link: { type: 'NODE', value: content2.id } }));
  nav.add(new N('TEXT', 't2', { text: '元件', link: good ? { type: 'NODE', value: comps.id } : { type: 'URL', value: 'https://www.figma.com/design/other?node-id=1-2' } }));
  if (good) nav.add(new N('TEXT', 't3', { text: 'User Flows/Story', link: { type: 'NODE', value: flows.id } }));
  page.add(nav, screens, flows, comps, content2, us, archive);
  if (!good) page.children.splice(page.children.indexOf(content2), 1); // 缺「畫面內容組件」
  return page;
}

(async () => {
  // 有問題的頁面
  const bad = buildPage(false);
  sandbox.figma.root.children = [bad];
  sandbox.figma.currentPage = bad;
  const before = frozen();
  const r = await runDesignQa({ scope: 'pages', pageIds: [bad.id] });
  assert(frozen() === before, 'QA 不可以修改任何節點');
  const has = (rule) => r.issues.some((i) => i.rule === rule);
  for (const rule of ['required-section', 'nav-link', 'nav-missing', 'mode-name', 'text-style', 'text-overflow', 'clipped-content', 'overlay', 'double-divider', 'label-too-wide', 'local-component', 'mobile-dialog-button']) assert(has(rule), `應該抓到 ${rule}：${JSON.stringify(r.summary.byRule)}`);
  assert(!r.issues.some((i) => /YYYY/.test(i.message)), '封存區不應被檢查');
  assert(!r.issues.some((i) => i.rule === 'text-style' && /規格/.test(i.message)), 'userstory 的文字不檢查文字樣式');
  assert(r.issues.every((i) => i.page.includes('Key Screens')), '每筆問題要帶 Page 名稱');

  // 正確的頁面
  registry.clear();
  const good = buildPage(true);
  sandbox.figma.root.children = [good];
  sandbox.figma.currentPage = good;
  const g = await runDesignQa({ scope: 'pages', pageIds: [good.id] });
  assert(g.issues.length === 0, `正確頁面不應有問題：${JSON.stringify(g.issues.map((i) => i.rule + ':' + i.message))}`);

  // 規則 JSON 驗證
  let threw = false; try { parseQaRules('{"format":"other"}'); } catch (_) { threw = true; }
  assert(threw, '非 QA 規則檔要被拒絕');
  threw = false; try { parseQaRules('{"dividerPattern":"("}'); } catch (_) { threw = true; }
  assert(threw, '無效的正規表示式要被拒絕');
  const custom = await runDesignQa({ scope: 'pages', pageIds: [good.id], rules: JSON.stringify({ format: 'bdhm-qa-rules', version: 2, nav: { requiredItems: ['畫面內容組件', '元件', 'User Flows/Story', '不存在的項目'] } }) });
  assert(custom.issues.some((i) => i.rule === 'nav-missing'), '自訂規則要生效');
  console.log(`✓ 設計 QA：問題頁抓到 ${r.issues.length} 筆（${Object.keys(r.summary.byRule).length} 類規則），正確頁 0 筆，且未修改節點`);
})().catch((e) => { console.error(e); process.exit(1); });
