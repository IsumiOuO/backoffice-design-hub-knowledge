// v1.5.17：沒有 pluginData 的 Hub 元件從名稱＋Description 補出記錄
const fs = require('fs');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');
const src = code.slice(code.indexOf('function metadataFromDescription'), code.indexOf('function collectKnowledgeRecords'));
const metadataFromDescription = new Function(src + ';return metadataFromDescription;')();
const assert = (c, m) => { if (!c) throw new Error(m); console.log('✓ ' + m); };
const desc = '[settlement-event-name] 事件名稱 / Settlement Event Name\n\n功能說明：選擇列表與事件結算畫面中的事件名稱區塊。\n\nsourceLayer: feature ｜ status: approved ｜ aiUsage: allowed ｜ family: settlement-event-name ｜ module: 事件設置';
const r = metadataFromDescription({ type: 'COMPONENT_SET', name: '[settlement-event-name] 事件名稱 / Settlement Event Name', description: desc });
assert(r.canonicalId === 'settlement-event-name' && r.status === 'approved' && r.aiUsage === 'allowed' && r.moduleZh === '事件設置' && r.functionSummary.startsWith('選擇列表'), 'Description 補出 canonicalId、status、aiUsage、module、功能說明');
assert(!metadataFromDescription({ type: 'COMPONENT_SET', name: '_淘汰/[x] a / b', description: desc }).canonicalId, '淘汰名稱（_淘汰/ 開頭）不補');
assert(!metadataFromDescription({ type: 'COMPONENT', name: '[x] a / b', description: desc, parent: { type: 'COMPONENT_SET' } }).canonicalId, 'Component Set 裡的 variant 不補');
assert(!metadataFromDescription({ type: 'FRAME', name: '[x] a / b', description: desc }).canonicalId, '非元件不補');
