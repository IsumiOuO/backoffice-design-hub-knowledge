// 把 screen-builder/builder.js 重新包進 code.js 的 SB 區塊。
const fs = require('fs'); const path = require('path');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'code.js'), 'utf8');
const marker = '\n// ===== v1.2.0：Screen Builder';
const i = code.indexOf(marker); if (i < 0) throw new Error('找不到 SB 區塊');
const b = fs.readFileSync(path.join(__dirname, 'builder.js'), 'utf8');
fs.writeFileSync(path.join(root, 'code.js'), code.slice(0, i) + marker + '（畫面生成，原 Backoffice Screen Builder v0.6）=====\n// 包在 SB 命名空間，避免和 Hub Manager 的函式名稱衝突。原始碼：screen-builder/builder.js（改完執行 node screen-builder/sync.js）。\nconst SB = (() => {\n' + b + '\nreturn { buildScreen, buildBatch, buildFromTemplate, buildDeliverable, checkRegistry, __setRowData: setRowData, setProgress: (f) => { PROGRESS = f; } };\n})();\n');
console.log('synced');
