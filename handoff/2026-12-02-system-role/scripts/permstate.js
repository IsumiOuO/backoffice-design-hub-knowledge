// args: INST (instance id), EN (map fn -> k or 'all'), SAVE ('尚未儲存'|'儲存中'|'已儲存'|'尚無異動')
const INST=__INST__,EN=__EN__,SAVE=__SAVE__;
const inst=await figma.getNodeByIdAsync(INST);let pg=inst;while(pg.type!=='PAGE')pg=pg.parent;await figma.setCurrentPageAsync(pg);
const setP=(n,o)=>{const p={};for(const k of Object.keys(n.componentProperties)){const b=k.split('#')[0];if(b in o)p[k]=o[b]}if(Object.keys(p).length)n.setProperties(p)};
const cbS=(it,s)=>{const cb=it.findOne(n=>n.type==='INSTANCE'&&n.name==='Checkbox');if(cb)cb.setProperties({Status:s})};
let sum=0,tot=0;const per={};
const cards=inst.findAll(n=>n.type==='FRAME'&&n.name.startsWith('權限卡片--'));
for(const c of cards){const fn=c.name.replace('權限卡片--','');const items=c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-item]'));const N=items.length-1;let k=EN[fn]==='all'?N:(EN[fn]||0);k=Math.min(k,N);
 setP(items[0],{'已啟用權限數':String(k),'全部權限數':String(N)});cbS(items[0],k===0?'Default':(k===N?'Checked':'Indeterminate'));
 for(let i=1;i<items.length;i++)cbS(items[i],i<=k?'Checked':'Default');sum+=k;tot+=N;per[fn]=[k,N]}
// sidebar
const sb=inst.findOne(n=>n.name==='權限選單');const fonts=new Set();for(const t of sb.findAllWithCriteria({types:['TEXT']}))fonts.add(JSON.stringify(t.fontName));for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
for(const pt of sb.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&per[t.characters])){let row=pt.parent;while(row&&row!==sb&&row.findAllWithCriteria({types:['TEXT']}).filter(t=>/^\d+$/.test(t.characters)).length<2)row=row.parent;if(!row||row===sb)continue;const nums=row.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/^\d+$/.test(t.characters));const [k,N]=per[pt.characters];nums[0].characters=String(k);nums[nums.length-1].characters=String(N);
 if(row.type==='INSTANCE'&&row.componentProperties['啟用狀態'])try{row.setProperties({'啟用狀態':k===0?'尚未啟用':(k===N?'全部啟用':'部分啟用')})}catch(e){}}
const ovi=sb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-menu-overview'));if(ovi){const nums=ovi.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/^\d+$/.test(t.characters));if(nums.length>=2){nums[0].characters=String(sum);nums[nums.length-1].characters=String(tot)}}
// toolbar
const tb=inst.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-global-toolbar]'));const ti=tb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-item]'));setP(ti,{'已啟用權限數':String(sum),'全部權限數':String(tot)});cbS(ti,sum===0?'Default':(sum===tot?'Checked':'Indeterminate'));
const ss=tb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-save-status]'));if(ss)ss.setProperties({'儲存狀態':SAVE});
return {sum,tot};
