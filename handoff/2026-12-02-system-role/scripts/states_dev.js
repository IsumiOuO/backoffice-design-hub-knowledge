await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('10663:89360'));
const DEF=__DEF__,MOB=__MOB__,ONLY=__ONLY__;
__FN__
const ALL={"帳號管理列表":"all","角色管理列表":"all","平台帳號管理列表":"all","平台角色管理列表":"all","事件管理列表":"all","建議事件審核列表":"all","事件參數管理":"all","系統通知":"all","Futures 匯率紀錄":"all","事件主類別管理":"all","事件次類別管理":"all","事件損益查詢":"all","投分歷史紀錄":"all","對帳報表":"all","跨站賠付報表":"all","會員訂單紀錄":"all"};
const PART={"帳號管理列表":1,"會員訂單紀錄":"all","投分歷史紀錄":1,"事件損益查詢":1,"事件管理列表":1};
const STATES=[{label:"名稱未填，權限未儲存",input:"必填不可為空",en:ALL,save:"尚未儲存"},{label:"儲存權限中",input:"必填不可為空",en:ALL,save:"儲存中"},{label:"權限已儲存",input:"已輸入",name:"客服主管",en:PART,save:"已儲存"},
{label:"儲存成功提示",input:"已輸入",name:"客服主管",en:PART,save:"已儲存",dlg:['PO',{類型:'儲存',狀態:'成功'}]},{label:"新增成功",input:"已輸入",name:"客服主管",en:PART,save:"已儲存",dlg:['RS',{類型:'新增',狀態:'成功'}]},{label:"新增失敗",input:"已輸入",name:"客服主管",en:PART,save:"已儲存",dlg:['RS',{類型:'新增',狀態:'失敗'}]},{label:"權限未儲存提醒",input:"已輸入",name:"客服主管",en:ALL,save:"尚未儲存",dlg:['PO',{類型:'權限設定提醒',狀態:'再次確認'}]}].filter((s,i)=>ONLY.includes(i));
const S1=await figma.getNodeByIdAsync(DEF);const grid=S1.parent;const ov0=(await figma.getNodeByIdAsync('10678:35501')).children[1].children.find(c=>c.name==='overlay');
const SETS={RS:await figma.importComponentSetByKeyAsync('68d6307303881c49011c2fd0f73ee3dc5958355b'),PO:await figma.importComponentSetByKeyAsync('c6a161083a22a8cc941f8a136f7c23333036bfc2')};
const fonts=new Set();for(const t of S1.findAllWithCriteria({types:['TEXT']}))fonts.add(JSON.stringify(t.fontName));for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
const out=[];
for(const st of STATES){const c=S1.clone();grid.appendChild(c);c.name=st.label;c.children[0].findAllWithCriteria({types:['TEXT']})[0].characters=st.label;
 for(const cri of c.findAll(n=>n.type==='INSTANCE'&&n.name.startsWith('[create-role-information]'))){cri.setProperties({'輸入狀態':st.input});for(const t of cri.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible)){await figma.loadFontAsync(t.fontName);if(t.characters==='請輸入名稱'||(st.input==='已輸入'&&t.characters==='請輸入角色名稱'))t.characters=st.input==='已輸入'?st.name:'請輸入角色名稱';if(/最多20個字元/.test(t.characters))t.characters='最多 20 個字元，同一環境內不分大小寫且不可重複。'}}
 for(const pi of c.findAll(n=>n.type==='INSTANCE'&&n.name==='系統角色權限設定（候選）'))await applyPerm(pi.id,st.en,st.save);
 if(st.dlg){let dev;if(MOB){const wrap=c.children[1];const phones=wrap.children;phones[0].remove();dev=wrap.children[0]}else dev=c.children[1];
  const ov=ov0.clone();dev.appendChild(ov);ov.layoutPositioning='ABSOLUTE';ov.x=0;ov.y=0;ov.resize(dev.width,dev.height);
  const S=SETS[st.dlg[0]];const o={...st.dlg[1],裝置:MOB?'Mobile':'PC&Tablet'};const v=S.children.find(v=>Object.entries(o).every(([k,val])=>v.name.includes(k+'='+val)));const d=v.createInstance();dev.appendChild(d);d.layoutPositioning='ABSOLUTE';d.x=Math.round((dev.width-d.width)/2);d.y=Math.round((Math.min(dev.height,MOB?800:1000)-d.height)/2);}
 out.push(st.label+' '+c.id)}
return out;
