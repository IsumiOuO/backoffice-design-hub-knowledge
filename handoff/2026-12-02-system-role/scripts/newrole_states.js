await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('10663:89360'));
__FN__
const S1=await figma.getNodeByIdAsync(__S1__);const grid=S1.parent;
const STATES=__STATES__;const out=[];
const fonts=new Set();for(const t of S1.findAllWithCriteria({types:['TEXT']}))fonts.add(JSON.stringify(t.fontName));for(const f of fonts)await figma.loadFontAsync(JSON.parse(f));
for(const st of STATES){const c=S1.clone();grid.appendChild(c);c.name=st.label;c.children[0].findAllWithCriteria({types:['TEXT']})[0].characters=st.label;
 const cri=c.findOne(n=>n.type==='INSTANCE'&&n.name.startsWith('[create-role-information]'));
 if(cri){const p={};for(const k of Object.keys(cri.componentProperties)){if(k==='輸入狀態')p[k]=st.input}cri.setProperties(p);
  const ts=cri.findAllWithCriteria({types:['TEXT']}).filter(t=>t.visible);for(const t of ts){await figma.loadFontAsync(t.fontName);if(t.characters==='請輸入名稱')t.characters=st.input==='已輸入'?st.name:'請輸入角色名稱';if(/最多20個字元/.test(t.characters))t.characters='最多 20 個字元，同一環境內不分大小寫且不可重複。';if(st.input==='已輸入'&&/^(名稱|請輸入角色名稱)$/.test(t.characters))t.characters=st.name}}
 const pi=c.findOne(n=>n.type==='INSTANCE'&&n.name==='系統角色權限設定（候選）');const r=await applyPerm(pi.id,st.en,st.save);out.push(st.label+' '+r.sum+'/'+r.tot+' '+c.id)}
return out;
