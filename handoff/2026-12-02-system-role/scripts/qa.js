const ROOTS = __ROOTS__;
const probe=figma.createText(); probe.textAutoResize='WIDTH_AND_HEIGHT'; const cache={};
const natW = async (t, size) => { const fn=t.fontName; if (fn===figma.mixed) return 0; await figma.loadFontAsync(fn); let max=0;
  for (const line of t.characters.split('\n')) { const k=fn.family+fn.style+size+'|'+line; if(!(k in cache)){ probe.fontName=fn; probe.fontSize=size; probe.letterSpacing=t.letterSpacing; probe.characters=line||' '; cache[k]=probe.width; } max=Math.max(max,cache[k]); } return max; };
const nameOf = m => (m.parent&&m.parent.type==='COMPONENT_SET')?m.parent.name:m.name;
const issues=[];
for (const rid of ROOTS) { const s=await figma.getNodeByIdAsync(rid); if(!s) continue; { let pg=s; while(pg.type!=='PAGE') pg=pg.parent; if (figma.currentPage!==pg) await figma.setCurrentPageAsync(pg); }
  const tag=rid+' '+s.name.slice(0,18); const add=(k,d)=>issues.push(tag+' | '+k+' | '+d);
  // A header vs rows
  for (const h of s.findAll(x=>(x.type==='INSTANCE'||x.type==='FRAME') && /^header/i.test(x.name) && x.layoutMode==='HORIZONTAL' && x.children.length>5)) { const hw=h.children.map(c=>c.visible?c.width:null); const cont=h.parent;
    let rows=cont.findAll(x=>x!==h && (x.type==='INSTANCE'||x.type==='FRAME') && /^row/i.test(x.name) && x.layoutMode==='HORIZONTAL'); if(!rows.length && cont.parent) rows=cont.parent.findAll(x=>(x.type==='INSTANCE'||x.type==='FRAME') && /^row/i.test(x.name) && x.layoutMode==='HORIZONTAL');
    let bad=0, cnt=0; for (const r of rows) { if (r.children.length!==h.children.length) { cnt++; continue; } r.children.forEach((c,i)=>{ if (hw[i]!=null && c.visible && Math.abs(c.width-hw[i])>0.5) bad++; }); }
    if (bad) add('欄寬不一致', bad+' cells'); if (cnt) add('欄數不同', cnt+' rows');
    // F: cells shorter than row
    let shortc=0; for (const r of rows) for (const c of r.children) if (c.visible && c.height < r.height-0.5 && c.layoutSizingVertical!=='FILL') shortc++; if (shortc) add('儲存格比列矮', shortc+' cells'); }
  // B text clipped by the 12px change / overflowing its cell
  let clip=0, over=0; const ex=[];
  for (const t of s.findAllWithCriteria({types:['TEXT']})) { if(!t.visible||!t.characters.trim()||t.fontSize!==12) continue; const n12=await natW(t,12); if (n12>t.width+0.5) { const n10=await natW(t,10); if (n10<=t.width+0.5) { clip++; if (ex.length<3) ex.push(t.characters.slice(0,12)); } } }
  if (clip) add('12px 被截斷', clip+' e.g. '+ex.join(' / '));
  // C/D dialogs & overlays
  const fi=s.children.findIndex(k=>/^Footer/.test(k.name)); if (fi>=0 && s.children.slice(fi+1).some(k=>k.layoutPositioning!=='ABSOLUTE')) add('彈窗在排版流中','');
  for (const o of s.children.filter(k=>k.layoutPositioning==='ABSOLUTE' && /overlay|遮罩/i.test(k.name))) if (Math.abs(o.width-s.width)>1||Math.abs(o.height-s.height)>1||Math.abs(o.x)>1||Math.abs(o.y)>1) add('遮罩不符畫面', Math.round(o.width)+'x'+Math.round(o.height)+' vs '+Math.round(s.width)+'x'+Math.round(s.height));
  for (const d of s.children.filter(k=>k.layoutPositioning==='ABSOLUTE' && !/overlay|遮罩/i.test(k.name))) { if (d.y+d.height>s.height+1 || d.x<-1 || d.x+d.width>s.width+1) add('浮層超出畫面', d.name.slice(0,12)); }
  // E action columns
  for (const i of s.findAll(x=>x.type==='INSTANCE' && x.layoutPositioning==='ABSOLUTE' && x.mainComponent && /action-column|order-action-trigger/.test(nameOf(x.mainComponent)))) { const hdr=i.parent.children.find(k=>k!==i && k.layoutPositioning!=='ABSOLUTE' && /header/i.test(k.name)); if (hdr && Math.abs(i.y-hdr.y)>0.5) add('操作欄未對齊表頭', 'dy='+Math.round(i.y-hdr.y));
    const rows=i.parent.findAll(x=>/^row/i.test(x.name) && x.layoutMode==='HORIZONTAL'); const rh=rows[0]?rows[0].height:null; const vis=i.children.filter(k=>k.visible&&!/header/i.test(k.name)); if (rh && vis.some(k=>Math.abs(k.height-rh)>0.5)) add('操作欄列高不符', 'col '+Math.round(vis[0].height)+' vs row '+Math.round(rh)); if (rows.length && vis.length!==rows.length) add('操作欄列數不符', vis.length+' vs '+rows.length); }
}
probe.remove();
return {screens:ROOTS.length, issues:issues.slice(0,60), total:issues.length};
