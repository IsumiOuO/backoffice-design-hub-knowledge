'use strict';
/*
 * Guards the dependency-free ZIP writer added in 1.0.4: multiple sequential a.click()
 * downloads (the previous "下載 3 個檔案" / auto-download-8-MD-files behaviour) get silently
 * blocked by the browser after the first one, which is exactly why a real user only ever
 * received hub-structure.md out of 8 MD files. Bundling everything into ONE zip and
 * triggering a single download sidesteps that entirely — this test builds a zip with the
 * in-plugin writer and manually parses the result back out to confirm it is byte-correct,
 * rather than trusting it by inspection.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'ui.html'), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
if (scripts.length !== 1) throw new Error(`預期 1 個 inline script，實際為 ${scripts.length}`);

// The inline script wires up buttons and posts messages as soon as it loads, so give it just
// enough of a DOM/window to execute top-to-bottom without throwing — every property/method
// access on a fake element resolves to another harmless no-op rather than crashing.
function makeFakeElement() {
  const target = { classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {}, style: {} };
  return new Proxy(target, {
    get(obj, prop) {
      if (prop in obj) return obj[prop];
      return () => makeFakeElement();
    },
    set(obj, prop, value) { obj[prop] = value; return true; }
  });
}
const fakeDocument = {
  getElementById: () => makeFakeElement(),
  querySelectorAll: () => [],
  createElement: () => makeFakeElement(),
  body: makeFakeElement(),
  execCommand: () => {}
};
const sandbox = {
  console,
  document: fakeDocument,
  window: {},
  parent: { postMessage() {} },
  navigator: {},
  URL: { createObjectURL: () => 'blob:fake', revokeObjectURL() {} },
  Blob,
  TextEncoder,
  setTimeout,
  __html__: ''
};
vm.createContext(sandbox);
vm.runInContext(`${scripts[0]}\nthis.__exports = { crc32, buildZipBlob };`, sandbox, { filename: 'ui-inline.js' });
const { crc32, buildZipBlob } = sandbox.__exports;

function assert(condition, message) {
  if (!condition) throw new Error(`✗ ${message}`);
  console.log(`✓ ${message}`);
}

// --- crc32: check against a known-good value (the classic "123456789" test vector). ---
(function testCrc32KnownVector() {
  const bytes = new TextEncoder().encode('123456789');
  assert(crc32(bytes) === 0xCBF43926, `crc32 應符合標準測試向量，實際 0x${crc32(bytes).toString(16)}`);
})();

// --- buildZipBlob: build a zip with several files, then manually parse the raw bytes back
// out (local file headers, stored content, central directory, end record) to confirm the
// archive is byte-correct — not just "didn't throw". ---
(async function testBuildZipBlobRoundTrips() {
  const files = {
    'hub-structure.md': '# Hub Structure\n\n重複偵測 OK',
    'naming-standard.md': '命名標準內容',
    'component-source-map.md': JSON.stringify({ a: 1 }),
    'previews/001-screen.png': new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
  };
  const blob = buildZipBlob(files);
  assert(blob instanceof Blob, 'buildZipBlob 應回傳一個 Blob');
  const buf = new Uint8Array(await blob.arrayBuffer());
  const view = new DataView(buf.buffer);

  const names = Object.keys(files);
  let offset = 0;
  const parsedNames = [];
  for (let i = 0; i < names.length; i += 1) {
    assert(view.getUint32(offset, true) === 0x04034b50, `第 ${i + 1} 個檔案應以合法的 Local File Header 開頭`);
    const nameLen = view.getUint16(offset + 26, true);
    const size = view.getUint32(offset + 22, true);
    const storedCrc = view.getUint32(offset + 14, true);
    const name = Buffer.from(buf.slice(offset + 30, offset + 30 + nameLen)).toString('utf8');
    const dataStart = offset + 30 + nameLen;
    const dataBytes = buf.slice(dataStart, dataStart + size);
    const content = Buffer.from(dataBytes).toString('utf8');
    assert(name === names[i], `檔名應依序保留，預期 ${names[i]}，實際 ${name}`);
    const expected = files[name];
    if (expected instanceof Uint8Array) assert(Buffer.from(dataBytes).equals(Buffer.from(expected)), `${name} 的二進位內容應與寫入前完全一致`);
    else assert(content === expected, `${name} 的內容應與寫入前完全一致`);
    assert(crc32(dataBytes) === storedCrc, `${name} 的 CRC32 應與內容相符`);
    parsedNames.push(name);
    offset = dataStart + size;
  }

  // The rest of the buffer is the central directory + end-of-central-directory record.
  let centralCount = 0;
  const centralStart = offset;
  while (view.getUint32(offset, true) === 0x02014b50) { centralCount += 1; const nameLen = view.getUint16(offset + 28, true); offset += 46 + nameLen; }
  assert(centralCount === names.length, `中央目錄應包含每個檔案各一筆，實際 ${centralCount}`);
  const eocd = offset;
  assert(view.getUint32(eocd, true) === 0x06054b50, '中央目錄之後應緊接 End Of Central Directory 記錄');
  assert(view.getUint16(eocd + 10, true) === names.length, 'EOCD 記錄的檔案總數應與實際檔案數一致');
  assert(view.getUint32(eocd + 16, true) === centralStart, 'EOCD 記錄的中央目錄偏移量應正確指向中央目錄起始位置');
  assert(parsedNames.length === 4, '應能從產生的 zip 依序解析出文字與 PNG 檔案，而不是只有第一個');
})().then(() => {
  console.log('✓ ZIP 寫入器（crc32 / buildZipBlob）測試通過');
}).catch((err) => {
  console.error('✗ ZIP 寫入器測試失敗:', err);
  process.exitCode = 1;
});
