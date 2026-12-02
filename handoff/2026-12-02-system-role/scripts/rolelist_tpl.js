const SCR=__SCR__,LABEL=__LABEL__,DATA=[["客服主管", 3, ["2026", "11", "02", "10", "00", "00"], ["2026", "11", "20", "15", "30", "00"]], ["客服", 5, ["2026", "11", "02", "10", "05", "00"], ["2026", "11", "18", "09", "12", "00"]], ["營運主管", 1, ["2026", "11", "02", "10", "10", "00"], ["2026", "11", "25", "14", "08", "00"]], ["營運", 3, ["2026", "11", "02", "10", "15", "00"], ["2026", "11", "25", "14", "20", "00"]], ["財務主管", 1, ["2026", "11", "02", "10", "20", "00"], ["2026", "11", "28", "11", "45", "00"]], ["財務", 2, ["2026", "11", "02", "10", "25", "00"], ["2026", "11", "28", "11", "50", "00"]]];
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('10663:89360'));
const scr=await figma.getNodeByIdAsync(SCR);const log=[];
const fonts=new Set();for(const t of scr.findAllWithCriteria({types:['TEXT']})){if(t.fontName!==figma.mixed)fonts.add(JSON.stringify(t.fontName))}for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
const setT=async(t,s)=>{if(!t)return;if(t.fontName===figma.mixed){await figma.loadFontAsync({family:'Inter',style:'Medium'})}else await figma.loadFontAsync(t.fontName);t.characters=s};
// label
const lblT=scr.children[0].findAllWithCriteria({types:['TEXT']})[0];await setT(lblT,LABEL);
// breadcrumb
const bc=scr.findOne(n=>n.name==='Breadcrumb'&&n.type==='INSTANCE');if(bc){const ts=bc.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible);for(const t of ts){if(t.characters==='帳號管理列表')await setT(t,'角色管理列表')}}
// header
const hdr=scr.findOne(n=>n.name==='header'&&n.type==='INSTANCE');
const hp={};for(const k of Object.keys(hdr.componentProperties)){if(k.startsWith('title#'))hp[k]='角色管理列表';if(k.startsWith('Show Button 群組#'))hp[k]=true;if(k.startsWith('Show Button 2#'))hp[k]=true;if(k.startsWith('Show Button 1#'))hp[k]=false}hdr.setProperties(hp);
const ids=hdr.findAllWithCriteria({types:['TEXT']}).filter(t=>{if(!t.visible)return false;let a=t.parent;while(a&&a!==hdr){if(/Button/.test(a.name))return true;a=a.parent}return false}).map(t=>t.id);for(const id of ids){const t=await figma.getNodeByIdAsync(id);if(t){log.push('btn '+t.characters);await setT(t,'新增角色')}}
// nav
const nav=scr.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('navigate--開關'));
if(nav){const it=nav.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('navigate--list-item--syste')&&String(n.componentProperties['Property 1']?.value).startsWith('系統帳號'));if(it){it.setProperties({'Property 1':'系統帳號 - Select'});const sub=it.children.find(c=>c.type==='INSTANCE'&&c.name==='系統帳號');if(sub){sub.setProperties({'Property 1':'身份組列表'});const st=sub.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible&&/身份組/.test(t.characters));for(const t of st)await setT(t,t.characters.replace('身份組列表','角色管理列表').replace('身份組','角色管理'));log.push('nav sub ok')}}}
// user info
const ui=scr.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('user-information'));if(ui){const p={};for(const k of Object.keys(ui.componentProperties)){if(k.startsWith('name#'))p[k]='super_admin';if(k.startsWith('mail#'))p[k]='super_admin@example.com';if(k.startsWith('帳號類別#'))p[k]='超級管理帳號'}ui.setProperties(p)}
// search
const sr=scr.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('搜尋篩選'));if(sr){const t=sr.findAllWithCriteria({types:['TEXT']}).find(t=>t.visible);await setT(t,'請輸入角色名稱');sr.name='搜尋篩選--請輸入角色名稱'}
for(const n of scr.findAll(n=>n.type==='INSTANCE'&&/^篩選器-帳號狀態|^數據總覽/.test(n.name)&&!n.id.startsWith('I')))if(!n.removed)n.remove();
// table
const hdrRowFrame=scr.findOne(n=>n.name==='header'&&n.type==='FRAME');const rowsFrame=hdrRowFrame&&hdrRowFrame.parent.children.find(c=>c.name==='Content'&&c.type==='FRAME');
const grp=hdrRowFrame.parent;for(const n of grp.children.filter(c=>c.type==='INSTANCE'&&c.name==='操作'))n.remove();
const H=await figma.importComponentSetByKeyAsync('5428f91211fadce730ea7ac77f799a268af4232b');const RW=await figma.importComponentSetByKeyAsync('efd9286d9ac4cfb0b1aee897cb63275635553952');
const oldH=hdrRowFrame.children.find(c=>c.type==='INSTANCE'&&c.name.startsWith('header-'));const hi=H.children[0].createInstance();hdrRowFrame.insertChild(hdrRowFrame.children.indexOf(oldH),hi);const hw=oldH.width;oldH.remove();hi.layoutSizingHorizontal='FILL';
const hpp={};for(const k of Object.keys(hi.componentProperties))if(k.startsWith('Show 權限摘要#'))hpp[k]=false;hi.setProperties(hpp);
const oldRows=rowsFrame.children.filter(c=>c.type==='INSTANCE'&&c.name.startsWith('row-'));const idx=rowsFrame.children.indexOf(oldRows[0]);for(const r of oldRows)r.remove();
const rv=RW.children.find(v=>v.name==='背景=白底')||RW.children[0];
for(let i=0;i<DATA.length;i++){const d=DATA[i];const r=rv.createInstance();rowsFrame.insertChild(idx+i,r);r.layoutSizingHorizontal='FILL';
 const nameC=r.children.find(c=>c.name==='角色名稱');if(nameC){const p={};for(const k of Object.keys(nameC.componentProperties))if(k.startsWith('名稱#'))p[k]=d[0];nameC.setProperties(p)}
 const cntC=r.children.find(c=>c.name==='帳號數量');if(cntC){const p={};for(const k of Object.keys(cntC.componentProperties))if(k.startsWith('數值#'))p[k]=String(d[1]);cntC.setProperties(p)}
 for(const [nm,dt] of [['角色創建時間',d[2]],['最後修改時間',d[3]]]){const c=r.children.find(c=>c.name===nm);if(c){const [Y,M,D,h,m,s]=dt;const p={};for(const k of Object.keys(c.componentProperties)){const b=k.split('#')[0];const v={年:Y,月:M,日:D,時:h,分:m,秒:s}[b];if(v!==undefined)p[k]=v}c.setProperties(p)}}
}
try{rowsFrame.layoutSizingVertical='HUG'}catch(e){}try{grp.layoutSizingVertical='HUG'}catch(e){}
// pagination
const pg=scr.findOne(n=>n.name==='Pagination');if(pg){const tt=pg.findAllWithCriteria({types:['TEXT']}).filter(t=>/顯示第/.test(t.characters));for(const t of tt)await setT(t,'顯示第 1 – '+DATA.length+' 筆，共 '+DATA.length+' 筆')}
return {log,rows:DATA.length,hw,rowKids:rowsFrame.children.map(c=>c.name).join(',')};
