const PAGE='__PAGE__';const DATA=__DATA__;const p=await figma.getNodeByIdAsync(PAGE);await figma.setCurrentPageAsync(p);
const bold=await figma.importStyleByKeyAsync('fc8922f4c34e36e77a7934c39650fa9e4ceb075e');const med=await figma.importStyleByKeyAsync('13192e8105ffd194c8f3a2d06e41862bdebfbca5');
await figma.loadFontAsync(bold.fontName);await figma.loadFontAsync(med.fontName);
const sec=figma.createSection();p.appendChild(sec);sec.name=DATA[0][1].split('（')[0];
const f=figma.createFrame();sec.appendChild(f);f.name='userstory';f.layoutMode='VERTICAL';f.itemSpacing=12;f.paddingLeft=f.paddingRight=f.paddingTop=f.paddingBottom=48;f.resize(1200,100);f.layoutSizingVertical='HUG';f.fills=[{type:'SOLID',color:{r:1,g:1,b:1}}];f.cornerRadius=8;f.x=100;f.y=100;
for(const [k,txt] of DATA){const t=figma.createText();f.appendChild(t);await t.setTextStyleIdAsync((k==='H'?bold:med).id);t.characters=txt;t.layoutSizingHorizontal='FILL';t.textAutoResize='HEIGHT';if(k==='H'){t.paragraphSpacing=0}}
const H=f.children.filter(c=>c.type==='TEXT');for(let i=1;i<H.length;i++)if(DATA[i][0]==='H'){/*spacer*/}
sec.resizeWithoutConstraints(f.width+200,f.height+200);
return {sec:sec.id,h:Math.round(f.height)};
