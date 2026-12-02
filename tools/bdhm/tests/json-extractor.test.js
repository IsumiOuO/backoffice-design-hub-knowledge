'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'ui.html'), 'utf8');
const script = html.match(/\/\* JSON_EXTRACTOR_START[^]*?\*\/([^]*?)\/\* JSON_EXTRACTOR_END \*\//)[1];
const sandbox = {
  document: {
    createElement() {
      return {
        _html: '', value: '',
        set innerHTML(input) {
          this._html = input;
          this.value = input
            .replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
            .replace(/&#([0-9]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)));
        }
      };
    }
  }
};
vm.createContext(sandbox);
vm.runInContext(`${script};this.extractJsonObject=extractJsonObject`, sandbox);
const extract = sandbox.extractJsonObject;
function expect(name, input, ok, check) {
  const result = extract(input);
  if (result.ok !== ok) throw new Error(`${name}: 預期 ok=${ok}，實際 ${JSON.stringify(result)}`);
  if (check) check(result.value);
  console.log(`✓ ${name}`);
}
expect('純 JSON', '{"feature":{"nameZh":"會員"},"screens":[]}', true, (x) => { if (x.feature.nameZh !== '會員') throw new Error('內容錯誤'); });
expect('json fence', '```json\n{"feature":{},"screens":[]}\n```', true);
expect('前後文字', '以下是結果：\n{"feature":{},"notes":[]}\n希望有幫助', true);
expect('字串含 braces', '說明 {"notes":["保留 {x} 但不要 } 誤判"]} 結束', true, (x) => { if (!x.notes[0].includes('{x}')) throw new Error('braces 遺失'); });
expect('HTML entities', '{&quot;feature&quot;:{&quot;nameZh&quot;:&quot;會員&#x20;管理&quot;}}', true, (x) => { if (x.feature.nameZh !== '會員 管理') throw new Error('entity 未解碼'); });
expect('展示轉義', '{\\"feature\\":{\\"nameZh\\":\\"會員\\"}}', true);
expect('無效 JSON', 'not json {"broken":,}', false);
