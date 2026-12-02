await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('10663:89360'));
const DEF=__DEF__,MOB=__MOB__,ONLY=__ONLY__;
const applyPerm=async(INST,EN,SAVE)=>{const inst=await figma.getNodeByIdAsync(INST);
const setP=(n,o)=>{const p={};for(const k of Object.keys(n.componentProperties)){const b=k.split('#')[0];if(b in o)p[k]=o[b]}if(Object.keys(p).length)n.setProperties(p)};
const cbS=(it,s)=>{const cb=it.findOne(n=>n.type==='INSTANCE'&&n.name==='Checkbox');if(cb)cb.setProperties({Status:s})};
let sum=0,tot=0;const per={};
const N0={"帳號管理列表":6,"角色管理列表":4,"平台帳號管理列表":6,"平台角色管理列表":4,"事件管理列表":6,"建議事件審核列表":2,"事件參數管理":4,"系統通知":4,"Futures 匯率紀錄":1,"事件主類別管理":4,"事件次類別管理":4,"事件損益查詢":2,"投分歷史紀錄":2,"對帳報表":4,"跨站賠付報表":3,"會員訂單紀錄":2};
for(const fn of Object.keys(N0)){const N=N0[fn];let k=EN[fn]==='all'?N:(EN[fn]||0);k=Math.min(k,N);sum+=k;tot+=N;per[fn]=[k,N]}
for(const c of inst.findAll(n=>n.type==='FRAME'&&n.name.startsWith('權限卡片--'))){const fn=c.name.replace('權限卡片--','');const items=c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-item]'));const [k,N]=per[fn];
 setP(items[0],{'已啟用權限數':String(k),'全部權限數':String(N)});cbS(items[0],k===0?'Default':(k===N?'Checked':'Indeterminate'));for(let i=1;i<items.length;i++)cbS(items[i],i<=k?'Checked':'Default')}
const sb=inst.findOne(n=>n.name==='權限選單');if(sb){const fonts=new Set();for(const t of sb.findAllWithCriteria({types:['TEXT']}))fonts.add(JSON.stringify(t.fontName));for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
for(const pt of sb.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&per[t.characters])){let row=pt.parent;while(row&&row!==sb&&row.findAllWithCriteria({types:['TEXT']}).filter(t=>/^\d+$/.test(t.characters)).length<2)row=row.parent;if(!row||row===sb)continue;const nums=row.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/^\d+$/.test(t.characters));const [k,N]=per[pt.characters];nums[0].characters=String(k);nums[nums.length-1].characters=String(N);
 if(row.type==='INSTANCE'&&row.componentProperties['啟用狀態'])try{row.setProperties({'啟用狀態':k===0?'尚未啟用':(k===N?'全部啟用':'部分啟用')})}catch(e){}}
const ovi=sb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-menu-overview'));if(ovi){const nums=ovi.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/^\d+$/.test(t.characters));if(nums.length>=2){nums[0].characters=String(sum);nums[nums.length-1].characters=String(tot)}}}
const tb=inst.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-global-toolbar]'));if(tb){const ti=tb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-item]'));setP(ti,{'已啟用權限數':String(sum),'全部權限數':String(tot)});cbS(ti,sum===0?'Default':(sum===tot?'Checked':'Indeterminate'));
const ss=tb.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[permission-save-status]'));if(ss)ss.setProperties({'儲存狀態':SAVE})}};
const BASE={"帳號管理列表":1,"會員訂單紀錄":"all","投分歷史紀錄":1,"事件損益查詢":1,"事件管理列表":1};const MOD={"帳號管理列表":1,"會員訂單紀錄":"all","投分歷史紀錄":"all","事件損益查詢":1,"事件管理列表":3};
const STATES=[
{label:"名稱清空、權限修改尚未儲存",input:"必填不可為空",en:MOD,save:"尚未儲存"},
{label:"儲存權限前 - 權限變更確認",en:MOD,save:"尚未儲存",dlg:['CF',{影響:'有管理者失去能力'}]},
{label:"權限變更確認 - 沒有管理者失去能力",en:MOD,save:"尚未儲存",dlg:['CF',{影響:'沒有管理者失去能力'}]},
{label:"權限儲存成功",en:MOD,save:"已儲存",dlg:['PO',{類型:'儲存',狀態:'成功'}]},
{label:"儲存失敗 - 角色已被其他人修改",en:MOD,save:"尚未儲存",dlg:['PO',{類型:'儲存',狀態:'角色被其他人修改'}]},
{label:"確認編輯 - 修改成功",en:MOD,save:"已儲存",dlg:['RS',{類型:'編輯',狀態:'成功'}]},
{label:"確認編輯 - 修改失敗",en:MOD,save:"已儲存",dlg:['RS',{類型:'編輯',狀態:'失敗'}]},
{label:"沒有帳號使用的角色 - 可刪除",en:BASE,save:"尚無異動",del:true},
{label:"刪除角色 - 刪除成功",en:BASE,save:"尚無異動",del:true,dlg:['DL',{類型:'刪除',狀態:'成功'}]},
{label:"刪除角色 - 刪除失敗（仍有帳號使用）",en:BASE,save:"尚無異動",dlg:['DL',{類型:'刪除',狀態:'失敗'}]}].filter((s,i)=>ONLY.includes(i));
const S1=await figma.getNodeByIdAsync(DEF);const grid=S1.parent;const ov0=(await figma.getNodeByIdAsync('10678:35501')).children[1].children.find(c=>c.name==='overlay');
const SETS={RS:await figma.importComponentSetByKeyAsync('68d6307303881c49011c2fd0f73ee3dc5958355b'),PO:await figma.importComponentSetByKeyAsync('c6a161083a22a8cc941f8a136f7c23333036bfc2'),DL:await figma.importComponentSetByKeyAsync('0cf1f97be6777cd6030291d63be8dc55e8fc6e40'),CF:await figma.getNodeByIdAsync('10691:90285')};
const fonts=new Set();for(const t of S1.findAllWithCriteria({types:['TEXT']}))fonts.add(JSON.stringify(t.fontName));for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
const out=[];
for(const st of STATES){const c=S1.clone();grid.appendChild(c);c.name=st.label;c.children[0].findAllWithCriteria({types:['TEXT']})[0].characters=st.label;
 if(st.input)for(const ed of c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[edit-role-information]'))){ed.setProperties({'輸入狀態':st.input});for(const t of ed.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible)){await figma.loadFontAsync(t.fontName);if(t.characters==='客服主管'||t.characters==='客服人員')t.characters='請輸入角色名稱';if(/最多20個字元/.test(t.characters))t.characters='最多 20 個字元，同一環境內不分大小寫且不可重複。'}}
 if(st.del){for(const ov of c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[role-overview]'))){for(const t of ov.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible)){if(t.characters==='客服主管')t.characters='臨時稽核';}const ts=ov.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible);const i=ts.findIndex(t=>t.characters==='使用中帳號數');if(i>=0)ts[i+1].characters='0'}
  for(const ed of c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[edit-role-information]')))for(const t of ed.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&t.characters==='客服主管'))t.characters='臨時稽核';
  for(const s of c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[role-status-section]'))){const pb=s.findOne(n=>n.type==='INSTANCE'&&n.name==='Primary Button');if(pb)pb.setProperties({State:'Default'});for(const t of s.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/無法刪除/.test(t.characters)))t.characters='永久刪除該角色，刪除後無法復原'}}
 for(const pi of c.findAll(n=>n.type==='INSTANCE'&&n.name==='系統角色權限設定（候選）'))await applyPerm(pi.id,st.en,st.save);
 if(st.dlg){let dev;if(MOB){const wrap=c.children[1];if(wrap.children.length>1)wrap.children[0].remove();dev=wrap.children[0]}else dev=c.children[1];
  const ov=ov0.clone();dev.appendChild(ov);ov.layoutPositioning='ABSOLUTE';ov.x=0;ov.y=0;ov.resize(dev.width,dev.height);
  const S=SETS[st.dlg[0]];const o={...st.dlg[1],裝置:MOB?'Mobile':'PC&Tablet'};const v=S.children.find(v=>Object.entries(o).every(([k,val])=>v.name.includes(k+'='+val)));if(!v){out.push('NOVAR '+JSON.stringify(o));continue}const d=v.createInstance();dev.appendChild(d);d.layoutPositioning='ABSOLUTE';d.x=Math.round((dev.width-d.width)/2);d.y=Math.round((Math.min(dev.height,MOB?800:1000)-d.height)/2);}
 out.push(st.label+' '+c.id)}
return out;
