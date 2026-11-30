// 由 core/v1.0/hub-manifest.json 產生 core/v1.0/type-values.md：
// 列出每個 Hub 元件的 Type／類型 Variant 實際值，供 AI／MCP 查找（不讀 Figma）。
import fs from 'node:fs';
const m = JSON.parse(fs.readFileSync('core/v1.0/hub-manifest.json', 'utf8'));
const isType = (k) => ['type', '類型', 'types'].includes(k.toLowerCase());
const rows = [];
for (const a of m.assets) {
  if (a.status === 'deprecated' || a.kind !== 'component') continue;
  for (const [k, v] of Object.entries(a.componentProperties || {})) {
    if (v.type !== 'VARIANT' || !isType(k)) continue;
    rows.push({ id: a.canonicalId, zh: a.displayNameZh || '', prop: k, def: v.defaultValue, opts: v.variantOptions || [] });
  }
}
rows.sort((a, b) => a.id.localeCompare(b.id));
const warn = (o) => o.length > 20 ? '（像整句文字，建議改用 TEXT 屬性）' : '';
let out = `# Type／類型 Variant 值一覽\n\n> 由 \`scripts/generate-type-values.mjs\` 從 \`hub-manifest.json\` 產生，請勿手動編輯。重新產生：\`node scripts/generate-type-values.mjs\`。\n\n`;
out += `Type 的值由各 Component Set 自己定義（見 \`naming-standard.md\`「必須由各 Component Set 個別定義的值」）。生成畫面時，以本表或 Figma 實際的 variantOptions 為準，不得把 A 元件的值套到 B 元件。\n\n`;
out += `共 ${rows.length} 個元件。屬性名稱：\`類型\` ${rows.filter(r=>r.prop==='類型').length} 個、\`type\` ${rows.filter(r=>r.prop==='type').length} 個、\`Type\` ${rows.filter(r=>r.prop==='Type').length} 個。\n\n`;
out += `| canonicalId | 名稱 | 屬性 | 預設值 | 全部值 |\n|---|---|---|---|---|\n`;
for (const r of rows) out += `| \`${r.id}\` | ${r.zh} | \`${r.prop}\` | ${r.def ?? ''} | ${r.opts.map((o) => o.replace(/\|/g, '｜') + warn(o)).join('、')} |\n`;
fs.writeFileSync('core/v1.0/type-values.md', out);
console.log(`type-values.md：${rows.length} 個元件`);
