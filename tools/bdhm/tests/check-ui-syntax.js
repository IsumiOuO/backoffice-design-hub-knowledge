'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'ui.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
if (scripts.length !== 1) throw new Error(`預期 1 個 inline script，實際為 ${scripts.length}`);
new vm.Script(scripts[0], { filename: 'ui-inline.js' });
console.log('✓ ui.html inline script 語法正確');
