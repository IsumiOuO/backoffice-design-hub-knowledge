const p=await figma.getNodeByIdAsync('10663:89360');await figma.setCurrentPageAsync(p);const G=128,PAD=100;
const fitDev=(s)=>{const kids=s.children;let w=0,h=0;for(const k of kids){w=Math.max(w,k.x+k.width);h=Math.max(h,k.y+k.height)}s.resizeWithoutConstraints(w+PAD,h+PAD)};
const out=[];
for(const hm of p.children.filter(c=>c.type==='SECTION'&&/^(HM|RM)_/.test(c.name))){
 const devs=hm.children.filter(c=>c.type==='SECTION');for(const d of devs)fitDev(d);
 const order=['PC','Tablet','Mobile'];const row=(th)=>order.map(o=>devs.find(d=>d.name===th+'--'+o)).filter(Boolean);
 let y=PAD;for(const th of ['Light','Dark']){const r=row(th);if(!r.length)continue;let x=PAD;let mh=0;for(const d of r){d.x=x;d.y=y;x+=d.width+G;mh=Math.max(mh,d.height)}y+=mh+G}
 const others=hm.children.filter(c=>!devs.includes(c));for(const o of others){o.x=PAD;o.y=y;y+=o.height+G}
 fitDev(hm);out.push(hm.name+' '+Math.round(hm.width)+'x'+Math.round(hm.height))}
// top-level stacking
const tops=p.children.filter(c=>!/^_封存/.test(c.name));let y=0;let maxW=0;
const rank=n=>/^快捷導覽/.test(n)?0:/^HM_.*角色管理列表--/.test(n)?1:/新增角色/.test(n)?2:/修改角色/.test(n)?3:/權限變更/.test(n)?4:/^User Flows/.test(n)?5:/^畫面內容組件/.test(n)?6:/^元件/.test(n)?7:/userstory/.test(n)?8:9;
tops.sort((a,b)=>rank(a.name)-rank(b.name));for(const t of tops){t.x=0;t.y=y;y+=t.height+400;maxW=Math.max(maxW,t.width)}
for(const a of p.children.filter(c=>/^_封存/.test(c.name))){a.x=maxW+2000;a.y=0}
return out;
