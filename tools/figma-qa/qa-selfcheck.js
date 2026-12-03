// 生成後自我檢查（唯讀）。分兩段跑，貼進 use_figma：
//   A 段（整頁排版）：__PAGE__ 換成 Page ID。
//   B 段（畫面細節）：__PAGE__ 換成 Page ID，SECTION_IDS 填 HM Section ID；一次 1～4 個，
//     整頁一次跑會因節點太多而失敗（錯誤訊息只有 "[unsupported type]"）。
// 2026-12-02 由系統帳號交付稿的漏檢整理：頁首卡片未裁切、加畫面後沒重排導致重疊、遮罩不符畫面、Dark 遮罩顏色。

// ===== A 段：排版不重疊、子層不超出 Section =====
const p = figma.root.children.find(x => x.id === '__PAGE__');
await figma.setCurrentPageAsync(p);
const issues = [];
const add = (k, d) => issues.push(k + ' | ' + d);
const hit = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const L0 = p.children;
for (let i = 0; i < L0.length; i++) for (let j = i + 1; j < L0.length; j++) if (hit(L0[i], L0[j])) add('頂層重疊', L0[i].name.slice(0, 20) + ' × ' + L0[j].name.slice(0, 20));
for (const S of p.children.filter(c => c.type === 'SECTION')) {
  for (const s of [S, ...S.findAllWithCriteria({ types: ['SECTION'] })]) {
    const L = s.children;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i], L[j])) add('Section 內重疊', s.name.slice(0, 24) + '：' + L[i].name.slice(0, 16) + ' × ' + L[j].name.slice(0, 16));
    for (const c of L) if (c.x < 0 || c.y < 0 || c.x + c.width > s.width + 0.5 || c.y + c.height > s.height + 0.5) add('超出 Section', s.name.slice(0, 24) + '：' + c.name.slice(0, 16));
  }
}
return { total: issues.length, issues: issues.slice(0, 60) };

// ===== B 段：畫面細節（另開一次 use_figma 執行）=====
/*
const p = figma.root.children.find(x => x.id === '__PAGE__');
await figma.setCurrentPageAsync(p);
const SECTION_IDS = ['__HM_ID__'];
const out = {};
const visibleIn = (n, root) => { let q = n; while (q && q !== root) { if (!q.visible) return false; q = q.parent; } return true; };
for (const id of SECTION_IDS) {
  const S = await figma.getNodeByIdAsync(id);
  const issues = []; const add = (k, d) => issues.push(k + ' | ' + d);
  for (const dev of S.children.filter(d => d.type === 'SECTION' && /^(Light|Dark)--/.test(d.name))) {
    const dark = dev.name.startsWith('Dark');
    // 1) 頁首卡片：有框線＋圓角必須 Clip content
    for (const h of dev.findAllWithCriteria({ types: ['INSTANCE'] }).filter(x => x.name === 'header')) {
      const par = h.parent;
      if (par && par.type === 'FRAME' && par.strokes.length && typeof par.cornerRadius === 'number' && par.cornerRadius > 0 && !par.clipsContent) add('頁首外框未裁切', dev.name + ' ' + par.id);
    }
    // 2) 遮罩：Light black-alpha-30／Dark black-alpha-60；尺寸＝畫面、位置 0,0
    for (const o of dev.findAllWithCriteria({ types: ['RECTANGLE'] }).filter(x => x.name === 'overlay')) {
      const f = o.fills[0]; const bv = f && f.boundVariables && f.boundVariables.color;
      const v = bv ? await figma.variables.getVariableByIdAsync(bv.id) : null;
      const want = dark ? 'black-alpha-60' : 'black-alpha-30';
      if (!v || !v.name.endsWith(want)) add('遮罩顏色', dev.name + ' ' + o.id + ' ' + (v ? v.name : '未綁變數'));
      const scr = o.parent;
      if (Math.abs(o.width - scr.width) > 1 || Math.abs(o.height - scr.height) > 1 || Math.abs(o.x) > 1 || Math.abs(o.y) > 1) add('遮罩不符畫面', o.id);
      for (const dl of scr.children.filter(k => k !== o && k.type === 'INSTANCE' && k.width > 200 && k.layoutPositioning !== 'ABSOLUTE' && scr.children.indexOf(k) > scr.children.indexOf(o))) add('彈窗在排版流中', dl.id);
    }
    // 3) 佔位字
    for (const t of dev.findAllWithCriteria({ types: ['TEXT'] })) {
      if (!/^(YYYY|MM|DD|name|mail|帳號類別)$|審核時間：/.test(t.characters)) continue;
      if (visibleIn(t, dev)) add('佔位字', dev.name + ' ' + t.characters.slice(0, 16));
    }
    // 4) PC 至少 900；Mobile 兩顆按鈕等寬
    for (const f of dev.findAllWithCriteria({ types: ['FRAME'] })) {
      if (f.name === 'PC' && Math.round(f.width) === 1600 && f.parent.type !== 'INSTANCE' && f.height < 900) add('PC 低於 900', f.id);
      if (f.name === 'Group Button' && f.layoutMode === 'HORIZONTAL') { const bs = f.children.filter(c => c.type === 'INSTANCE' && c.visible); if (bs.length === 2 && Math.abs(bs[0].width - bs[1].width) > 2) add('按鈕不等寬', f.id); }
    }
  }
  out[S.name.slice(0, 30)] = { total: issues.length, issues: issues.slice(0, 20) };
}
return out;
*/
