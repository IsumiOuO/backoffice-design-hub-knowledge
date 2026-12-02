// Generic read-only QA. Replace __PAGE__ and __START__/__END__ before use.
const p=await figma.getNodeByIdAsync('__PAGE__'); await figma.setCurrentPageAsync(p);
const isArchived = n => { let q=n; while(q && q.type!=='PAGE'){ if(/^_封存/.test(q.name)) return true; q=q.parent;} return false; };
const visible = (n, root) => { let q=n; while(q && q!==root){ if(!q.visible) return false; q=q.parent; } return true; };
const all=p.findAll(n=>n.type==='FRAME' && [1600,768,360,1440,1920,375].includes(Math.round(n.width)) && n.children.some(k=>/navigate/.test(k.name)) && !isArchived(n));
const screens=all.slice(__START__,__END__);
const probe=figma.createText(); probe.textAutoResize='WIDTH_AND_HEIGHT'; const cache={};
const natW=async t=>{const fn=t.fontName; if(fn===figma.mixed||typeof t.fontSize!=='number') return 0; await figma.loadFontAsync(fn); let m=0; for(const l of t.characters.split('\n')){const k=fn.family+fn.style+t.fontSize+'|'+l; if(!(k in cache)){probe.fontName=fn;probe.fontSize=t.fontSize;probe.letterSpacing=t.letterSpacing;probe.characters=l||' ';cache[k]=probe.width;} m=Math.max(m,cache[k]);} return m;};
const issues=[]; let small=0; const smallEx=new Set();
try { for (const s of screens) { const tag=s.id+' '+s.name.slice(0,14)+' '+Math.round(s.width)+'x'+Math.round(s.height); const add=(k,d)=>issues.push(tag+' | '+k+' | '+d);
  const hdrs=s.findAll(x=>(x.type==='INSTANCE'||x.type==='FRAME') && /header/i.test(x.name) && x.layoutMode==='HORIZONTAL' && x.children.length>=3 && x.parent && x.parent.layoutMode==='VERTICAL' && visible(x,s));
  const rowsSeen=new Set();
  for (const h of hdrs) { const rows=h.parent.children.filter(r=>r!==h && r.visible && r.layoutMode==='HORIZONTAL' && r.children.length===h.children.length); if(!rows.length) continue;
    let bad=0; for (const r of rows){ rowsSeen.add(r.id); r.children.forEach((c,i)=>{ if(c.visible && h.children[i].visible && Math.abs(c.width-h.children[i].width)>0.5) bad++; }); } if(bad) add('欄寬不一致', h.name.slice(0,16)+' '+bad);
    for (const tnode of [h,...rows]) for (const t of tnode.findAllWithCriteria({types:['TEXT']})) { if(!visible(t,s)||!t.characters.trim()) continue; if (typeof t.fontSize==='number' && t.fontSize<12){ small++; if(smallEx.size<6) smallEx.add(s.id+' '+t.characters.slice(0,8)+' '+t.fontSize); }
      if (t.textAutoResize!=='HEIGHT' && t.textTruncation!=='ENDING' && (await natW(t))>t.width+0.5) add('文字超出', t.characters.slice(0,10)); } }
  const fi=s.children.findIndex(k=>/^Footer/.test(k.name)); if (fi>=0 && s.children.slice(fi+1).some(k=>k.layoutPositioning!=='ABSOLUTE' && k.visible)) add('彈窗在排版流中','');
  for (const o of s.children.filter(k=>k.visible && k.layoutPositioning==='ABSOLUTE' && /overlay|遮罩/i.test(k.name))) if (Math.abs(o.width-s.width)>1||Math.abs(o.height-s.height)>1) add('遮罩不符畫面',Math.round(o.width)+'x'+Math.round(o.height));
  for (const d of s.children.filter(k=>k.visible && k.layoutPositioning==='ABSOLUTE' && !/overlay|遮罩/i.test(k.name))) if (d.y+d.height>s.height+1||d.x<-1||d.x+d.width>s.width+1) add('浮層超出畫面', d.name.slice(0,14));
} } finally { probe.remove(); }
return {total:all.length, checked:screens.length, small, smallEx:[...smallEx], issues:issues.slice(0,40), n:issues.length};
