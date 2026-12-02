'use strict';
const fs = require('fs');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');
if (/\bfigma\.getNodeById\s*\(/.test(code)) throw new Error('找到禁止的同步 figma.getNodeById()');
if (!/figma\.getNodeByIdAsync\s*\(/.test(code)) throw new Error('未使用 figma.getNodeByIdAsync()');
if (!/getMainComponentAsync\s*\(/.test(code)) throw new Error('未使用 getMainComponentAsync()');
console.log('✓ 未使用同步 getNodeById()，且 async API 相容');
