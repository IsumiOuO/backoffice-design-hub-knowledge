// ===== Backoffice Screen Builder — core =====
// Shared by the Figma plugin (code.js) and MCP tests. Pure Figma Plugin API.

const REG = {
  vars: {
    bg: '053a7538da97b68bed148dfcfeede8616d4bc565',      // Base/base-0
    page: 'bfc239d4cdc47f9c3dcf5be5cb953b45eecc09db',    // Background/background-20（畫面底色；navigate、footer、卡片為白色）
    rowBorder: '8607016372de0d14f599e6012683a69e54eb0a3f', // Base/base-200（卡片列外框）
    rowOpen: '7a61b931c78b6bf68b0467c39d4b4c9eccc1c71d',   // Base/base-50（投分時間已過期的卡片列）
    subArea: 'cb4ae482bd68d1c2c3349b17bde5072ffc4aeb0c',   // Base/base-alpha-5（選項子表格底色）
    leadSelect: '5b681a53b3ad92b11bf8e057c5d23fdf669de594', // Base/base-alpha-20（未上架勾選欄底色）
    subHeader: '168abf5533a36fbb94cafe04255160ae7b0c834e',  // Base/base-550（選項子表格的表頭文字）
    border: '8c1f718dd252406df7fc8b7035208cd84f2bd8ca',  // Base/base-100
    text: 'dc90e4f5d3e1a8ca7762c87ffd396cc65eddff10',    // Base/base-600
    s8: '7dd92bccdd54c8d99050e497b3721c652da6d379',
    s12: '807eaf5fd11e4bf5d072b48191bf308012fd3866',
    s16: '269777aae02ec623873ce8543fbb81349bc955bb',
    s32: '8cb22523799d079a403723f2fe5c8a63c0692720',
    strong: 'e75cc85388160034ba9366b5b19ea7e99a7f5796',  // Base/base-700
    title: '00bc519fd59478e872a2e6477b96fdea53499114'    // Base/base-800
  },
  styles: {
    group: '10a52a77209f6d72b48a5d50d62653cfccbf7cd2',   // Semi Bold 600/11
    caption: '09b1fe229599d9fafabc2862fa1f4a47309c1c18', // Medium 500/10
    filterTitle: '8dd7566bd48b8084450aeec90313dab2d1b41fd3', // Semi Bold 600/12
    title: 'fc8922f4c34e36e77a7934c39650fa9e4ceb075e'        // Bold 700/12 (published)
  },
  buttons: {
    'button.primary': { key: '21ab50de4bb6e7cfaabf0f75b4fd67838d9330b3', label: true },
    'button.secondary': { key: 'd0f85395c5d7ddb39c7ff64ae2361ba5937441b9', label: true },
    'button.secondary.compact': { key: 'cff6adbe88b5bc43b828187cdecc2fb640257cc7', label: true },
    'button.icon': { key: 'f37bf897312e98dad1bb536fefa53f6630aac030' },
    'button.icon.compact': { key: '03b7f98f15264c6de4f9e65b2e18e7a2b8a81db9' }
  },
  comps: {
    search: '83e90362a4728b561c3451d166c5167b8449e7cb',     // Input + Select / Default
    select: '58c8afcbc5342f22f9e62b1d696bc11090925819',     // Input + Select / Filled
    pagination: '204ef6796e7ca7b0ef3ca5cfcca13b36996bb63e',
    navigate: '60afe5d346c5b8a8732b27c9b3f09fef621c41eb',
    userInfo: '8fe163a8d9a01efffb87e2ab36f63f485f465f18',   // user-information--system-backend / Property 1=Default（系統／平台後台共用）
    sideNav: 'b1abe0acdb25787da157181a47b706d35d9a8f12',
    breadcrumb: 'abca2eefbeb3fba85b9632a02e8bcb2e9af88780',
    cardHeader: '62f4a1c02a0fe0b064611b1d3245f445a37ca141',
    footer: '91f1cd5708155e1cd07344fddbd5d067418deab3',
    footerMobile: '8bdf67801733f7f4cc31c18b1401e2e77180cdd9',
    filterToggleOpen: '1b53a928a65ad3a481ace4533769707cdba76378',   // merchat-select--mobile / 篩選器--open (tablet & mobile)
    filterToggleClose: 'bbb7e63802ff4fd324614d032724c650b57ff151'
  },
  // DataTable sets: until published, looked up by node id (AI Sandbox) or by name on the current page.
  table: {
    header: { name: 'DataTable/Header Cell', node: '96:31', key: '8d4f96bdb7b67f218f483b876564e33e442857a3' },
    body: { name: 'DataTable/Body Cell', node: '96:62', key: '6a4dbd77bcddda77a24b0aa8c01c33940025c524' },
    status: { name: 'DataTable/Status Cell', node: '97:3160', key: 'b397bf5dca8fdd087b6cc91c56486ec707d27ebf' },
    badge: { name: 'DataTable/Badge Cell', node: '97:3182', key: '5083d4829c126638a48dec6a165815c71507937e' },
    checkbox: { name: 'DataTable/Checkbox Cell', node: '97:3135', key: 'cf90d8003364d101a21515a125c1894b65e86de8' },
    action: { name: 'DataTable/Action Cell', node: '96:81', key: '86a594f841e3b71f03e8696ed71fa42497766b86' }
  },
  // Variable modes set on every screen, same as the delivery files: Gray Theme = Blue Gray (偏藍的灰), Color Mode = Light.
  // Without this the file default (Pure Gray) makes every Base/* color a neutral gray.
  modes: [
    { varKey: 'ee07235177a456e6ac51883cf37df706e312b270', modeId: '6736:0', name: 'Gray Theme / Blue Gray' },
    { varKey: '7f53dfba97683f80f0543125f325db05480a5eb6', modeId: '3876:0', name: 'Color Mode / Light' }
  ],
  // Card table (Core: CardTable--System backend) — 事件管理列表等卡片式表格
  cardTable: {
    header: '7bb50bffc616caed805badde718ea7be41feb5dc',   // CardTable/Header Cell（淺色文字）
    stripe: '384e8ff0096635e42581f3ccbce7b059a1ed5c36',   // CardTable/Stripe（Tone）
    status: 'c12ca9d22db0f4aecb33000612057f81a42bf467',   // CardTable/Status（Tone；Label）
    cell: 'cfa8a2e515405a225f5e78611d59e565e3bcfdaa',     // CardTable/Cell（Weight × Tone；Value、Sub、Show Sub）
    expand: '012c6f2ed440cc1482c525cd358cd9b8d182344d',   // CardTable/Expand（State=Closed/Open；Label）
    checkbox: 'bffd05bee290842573eaaeb57a2dbcf1d0054268', // Checkbox（Status=Default/Checked）
    iconButton: '81d32a7b97f7509929332e11ee0cbf8e0040d3a6' // Secondary Button / Icon, Extra Small, Rectangle
  },
  // Tabs & stats (Core: Tab & Stat--System backend)
  tabs: {
    item: '02b655178c72f8bcb6e49decdd39402725dbf4e8',   // Tab/Item（State=Default/Selected；Label、Count、Show Count）
    stat: '884d96a326a957697d36063a08cac74021c87847'    // Stat/Item（Tone=Success/Warning/Info/Neutral/Danger；Label、Value）
  },
  // Dialog parts (Core: Dialog--System backend). Sets are imported with importComponentSetByKeyAsync.
  dialog: {
    head: 'fe5fbeeadc78b2d623dcc9c440e854bdc1d4b39c',          // head--dialog（標題＋關閉）
    item: '7d4308718d6dd9ddff69d6509ab7c1b7aacc4126',          // Item--dialog（選項列）
    checkbox: '230a4bbd04fa6b6613dfe4f8780725a7e2886637',      // item--checkbox--dialog
    radioSet: '1aed36b21a4c4557eed208b651c92f8e412054a0',      // radio--dialog（item=on/off）
    hintSet: '2c45c8f457e49bda670edc12c9ede2cbf5f4b104',       // alert-title--dialog
    fieldSet: '9c77136fe28d681914f3f93f1df7b57e5afc6011',      // content--dialog（Default/title）
    groupSet: '704b8fe999eb41c2cc92dfe760a8004c78a68a8f',      // item--group（merchant/language）
    outcomeSet: '81a4cf61b8acb33bc341e3cbba1f6402b6907c16',    // outcome--dialog
    buttonSet: 'e8856fe5c9781bde620526041ff95b1e5696b275',     // secondary button--dialog（type × status）
    overlay: 'b614bc8b6afd8988290c86e77769d231cf1eda24',       // Black/black-alpha-30
    shadow: 'd53f8f79e2fd4029970893fb540b8063f7446dec',        // Shadows/shadow-base
    danger: '3a5a991d4ba7f4f8c4fd8f8d047c1bc01f2985d4'         // Red/red-600
  },
  icons: {
    'arrow_down': '1f03372036628a34cc2f2e863f483258dc4961e5', 'arrow_left': '9bdb99daf433193406fbd32fe809cb09a337fd1f',
    'arrow_right': '71bbc8aaec86d5a4ac8cbace1ef22314f74e55be', 'back': '1323d14edfb702366a801f49b5bc4a521e219df5',
    'person': '623488183f6aa51efd271d972010a20e3b62f559', 'filter': '42571173745511f82830ddde7bc96cdc23796355',
    'add': 'bcfb5006c1100d268331836825a608fb4c82c318', 'edit': 'ece232a243e97f873c1fbcfe8e0847f666aeaafb',
    'delete': 'b731ac81f870c1261942b1e0677b0e8d617d3c81', 'refresh': '73d13cd4afb2dd77a3d1a5a74f5552191b98ba30',
    'search': 'd705ac42113ad5828c51fdd721534bc9eec8be94', 'download': 'daa64c9413ce87d0fa1ae597ef5c47ce5d99cfa6',
    'upload': 'c42f5cbdb4824e08a1e6059533132864ce7b8355', 'close': '4d298083e3679ff3a4abaff0276485b61cf8107b',
    'more': 'b07c4f489911b18ac28a34b5665a1f70fb463f74', 'menu': '8af87a95885cce3c37c20e9e9beb600f7f2081dd', 'view': '9caa8bbdb32c85c60fdeccf7b0250d9a8d1d41ed',
    'settings': '9e04153c86b7f7405517db235cb9f8f1b867f0d2', 'info': '5a8b61772916b767ee96785611828151270f8dc7',
    'add_circle': '2dd0fcfe99ccfbba4ef693f48cd679d026209367', 'sync': '23e43b5aae96df8fbe64b59adc5daf956f3096ef',
    'arrow_up': 'a6de6768c31ca493cb1c2591995ebc92aa7c44d9'
  },
  // Sidebar navigation building blocks (Core: navigate--list-item--main-component)
  nav: {
    parentDefault: '96ddf902a33a6ef61f04711ac0eb8e14ff0e91be',
    parentSelect: '266a4b154c71a1748e9863a6ec6c224c8fdb2d34',
    childDefault: 'b349c2f05cf1a0e95917e04df34af481fdba9ad5',
    childSelect: 'bac138623cb3c6626674122c7b5c2e0f665f7800',
    headStyle: 'fc8922f4c34e36e77a7934c39650fa9e4ceb075e',   // Bold 700/12
    headColor: 'e75cc85388160034ba9366b5b19ea7e99a7f5796',   // Base/base-700
    headIcon: 'a6de6768c31ca493cb1c2591995ebc92aa7c44d9'     // Hardware/keyboard_arrow_up
  },
  // Menu tree = single source of truth for sidebar, breadcrumb and page titles.
  // 系統後台選單（registry/v1.0/sidebar-navigation.md）。variant＝navigate--list-item--system-backend 的群組值；child＝展開後子頁清單 Instance 名稱。
  navTree: [
    { group: '首頁', variant: '首頁', child: '首頁', icon: 'f95f31ca467c4a73362619469cf60bc484aa3345', pages: [
      { id: 'home.dashboard', label: '數據總覽' } ] },
    { group: '系統帳號', variant: '系統帳號', child: '系統帳號', icon: '7d43ca9f42d63ca7e957afa0d74ef7eb612767d4', pages: [
      { id: 'system-account.list', label: '帳號管理列表' },
      { id: 'system-account.roles', label: '角色管理列表' } ] },
    { group: '平台帳號', variant: '平台帳號', child: '平台帳號', icon: '9bb3cd26510595273e320e56d450707a4aa5bb96', pages: [
      { id: 'platform-account.list', label: '平台帳號管理列表' },
      { id: 'platform-account.roles', label: '平台角色管理列表' } ] },
    { group: '事件設置', variant: '事件設置', child: '事件設置', icon: 'fd6ada3a5b60b8fceecec150b8289dc90918fa2a', pages: [
      { id: 'event.list', label: '事件管理列表' },
      { id: 'event.inventory', label: '庫存管理' },
      { id: 'event.create', label: '新增事件' },
      { id: 'event.review', label: '建議事件審核列表' },
      { id: 'event.params', label: '事件參數管理' },
      { id: 'event.history', label: '事件異動歷史' } ] },
    { group: '其他設定', variant: '其他設定', child: '其他設定', icon: '929891f4becdb17bd234e591670d6ccfb90c46ab', pages: [
      { id: 'settings.notifications', label: '系統通知' },
      { id: 'settings.sports', label: '運動設定' },
      { id: 'settings.futures-rate', label: 'Futures 匯率紀錄' } ] },
    { group: '資料庫管理', variant: '資料庫管理', child: '資料庫管理', icon: '1b03f85aff3ab420474fadf973ad8baa6241874b', pages: [
      { id: 'database.params', label: '事件參數管理' },
      { id: 'database.param-categories', label: '參數類別管理' },
      { id: 'database.sub-categories', label: '事件次類別管理' },
      { id: 'database.main-categories', label: '事件主類別管理' },
      { id: 'database.image-paths', label: '圖片路徑管理' } ] },
    { group: '報表紀錄', variant: '報表紀錄', child: '報表', icon: 'a86cc95bfeec97b4e8d8a43ff0017e3b035f6767', pages: [
      { id: 'report.pnl', label: '事件損益查詢' },
      { id: 'report.bet-history', label: '投分歷史紀錄' },
      { id: 'report.reconciliation', label: '對帳報表' },
      { id: 'report.cross-site', label: '跨站賠付報表' } ] },
    { group: '客服服務', variant: '客服服務', child: '客服', icon: 'ea6dd0243c2366b37f85d6d1ced2ace566ef3d6e', pages: [
      { id: 'support.member-orders', label: '會員訂單紀錄' } ] },
    { group: '平台服務', variant: '平台服務', child: '商戶顯示隱藏事件管理列表', icon: 'bd699a1344c7971e4c739b4509597be459c454e3', pages: [
      { id: 'merchant.event-visibility', label: '平台事件顯示管理列表' } ] },
    { group: '介面圖片管理', variant: '圖片管理', child: '圖片管理', icon: 'ef65d817626e4f5c4a45a7ff20681d504a89c5de', pages: [
      { id: 'images.iframe', label: 'iframe' },
      { id: 'images.widget', label: 'Widget', option: 'Widget(V2)' } ] },
    // 個人設定不在選單內（入口是側欄上方的使用者資訊卡），側欄群組全部收合
    { group: '個人設定', menu: false, pages: [
      { id: 'system.profile', label: '個人設定' } ] }
  ],
  // 平台後台選單（Core navigate--list-item--merchant-backend）。個人設定不在選單，從使用者資訊卡進入。
  platformNavTree: [
    // 營運總覽：與報表查詢／帳號管理同層的獨立項目（無子頁），麵包屑為「首頁 › 營運總覽」
    { group: '營運總覽', variant: '營運總覽', crumb: '首頁', pages: [
      { id: 'platform.overview', label: '營運總覽' } ] },
    { group: '報表查詢', variant: '報表查詢', child: '報表查詢', pages: [
      { id: 'platform.report.event', label: '事件報表' },
      { id: 'platform.report.member-bets', label: '會員注單' },
      { id: 'platform.report.reconciliation', label: '對帳報表' },
      { id: 'platform.report.cross-site', label: '跨站賠付報表' } ] },
    { group: '帳號管理', variant: '帳號管理', child: '帳號管理', pages: [
      { id: 'platform.account.list', label: '帳號管理列表' },
      { id: 'platform.account.roles', label: '角色管理列表' } ] },
    { group: '個人設定', menu: false, pages: [
      { id: 'platform.profile', label: '個人設定' } ] }
  ],
  shells: {
    'system-backend': { appTitle: '系統後台', sideRoot: 'b1abe0acdb25787da157181a47b706d35d9a8f12', itemName: 'navigate--list-item--system-backend', user: { name: 'admin01', mail: 'admin01@example.com', role: 'Admin Group' } },
    'platform-backend': { appTitle: '平台後台', sideSwitch: 'fcf94f2859219bd04e1ec6eaac223dabb3ea0469', itemSet: '93e2e3ed55fe8b64754438ccdd5bfd61db43aa84', user: { name: 'pa_finance', mail: 'pa_finance@example.com', role: '平台A｜財務' } }
  },
  badges: {
    'Primary Soft': '20268db041dea5bcd3a6decd00e25a75b2ecf95a', 'Green Soft': 'cd1bfb5828bf59c29e1c4f56f69b83f071d2c421',
    'Orange Soft': 'a9822c29471c074aacf36de62f39987ab116bd30', 'Purple Soft': '771f8a8d95410b3cddd43533866fe1d9c280cd4a',
    'Red Soft': 'fd7122a8173c5126ce9a2535d25609ba7dfd4bd7', 'Yellow Soft': '7de5e4ab5a87f9494df5f18a5a50a9dcf939180b',
    'Sky Soft': '670773ec8445309ff3e052d6dc2eeb5b15e34681', 'Pink Soft': '98699fbe58d9440604b2cab394ea2e487d8b318d',
    'Rose Soft': '927dba89c6d1cdf968e0e62ccd7e271798e08e5c', 'Amber Soft': 'aa03404a8dc32bb9460238b86d6fbcae33f85696'
  }
};

const KINDS = ['text', 'number', 'profit', 'datetime', 'status', 'badge'];
const TONES = ['Success', 'Danger', 'Warning', 'Neutral'];
const ROW_STATES = ['Default', 'Hover', 'Selected'];
const DEVICES = { pc: { width: 1600, label: 'PC' }, tablet: { width: 768, label: 'Tablet' }, mobile: { width: 360, label: 'Mobile' } };   // 'Striped' is applied automatically to every other row

// ===== Library import cache =====
// Each Library import costs ~200 ms and Figma does not cache them, so the builder imports every key once per
// plugin run (shared by all devices), preloads in parallel, and gives up after 20 s instead of hanging.
let PROGRESS = () => {};
const LIB = (() => {
  const memo = {};
  // At most 6 imports at a time: firing ~80 at once makes Figma queue them and late ones hit the timeout.
  let running = 0; const waiting = [];
  const slot = () => new Promise(res => { if (running < 6) { running++; res(); } else waiting.push(res); });
  const release = () => { const next = waiting.shift(); if (next) next(); else running--; };
  const timeout = (p, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('匯入逾時（30 秒）：' + what)), 30000))]);
  const get = (kind, fn) => (key) => {
    const id = kind + ':' + key;
    if (!memo[id]) {
      memo[id] = slot().then(() => timeout(fn(key), key)).finally(release);
      memo[id].catch(() => { delete memo[id]; });
    }
    return memo[id];
  };
  return {
    comp: get('c', k => figma.importComponentByKeyAsync(k)),
    set: get('s', k => figma.importComponentSetByKeyAsync(k)),
    v: get('v', k => figma.variables.importVariableByKeyAsync(k)),
    st: get('t', k => figma.importStyleByKeyAsync(k))
  };
})();
async function preloadLibrary() {
  const jobs = [];
  const add = (f, k) => { if (k) jobs.push(f(k).catch(() => null)); };
  Object.values(REG.vars).forEach(k => add(LIB.v, k));
  Object.values(REG.styles).forEach(k => add(LIB.st, k));
  Object.values(REG.table).forEach(e => add(LIB.set, e.key));
  Object.values(REG.tabs).forEach(k => add(LIB.set, k));
  ['header', 'stripe', 'status', 'cell', 'expand', 'checkbox'].forEach(k => add(LIB.set, REG.cardTable[k]));
  add(LIB.comp, REG.cardTable.iconButton);
  Object.values(REG.comps).forEach(k => add(LIB.comp, k));
  Object.values(REG.buttons).forEach(b => add(LIB.comp, b.key));
  Object.values(REG.icons).forEach(k => add(LIB.comp, k));
  ['parentDefault', 'parentSelect', 'childDefault', 'childSelect', 'headIcon'].forEach(n => add(LIB.comp, REG.nav[n]));
  add(LIB.st, REG.nav.headStyle); add(LIB.v, REG.nav.headColor);
  REG.navTree.filter(g => g.icon).forEach(g => add(LIB.comp, g.icon));
  add(LIB.comp, REG.shells['system-backend'].sideRoot); add(LIB.comp, REG.shells['platform-backend'].sideSwitch); add(LIB.set, REG.shells['platform-backend'].itemSet);
  await Promise.all(jobs);
}

async function buildOne(spec, targetPage, D, anchorNode, R) {
  const page = targetPage || figma.currentPage;
  const cap = s => (typeof s === 'string' && s.length) ? s[0].toUpperCase() + s.slice(1) : s;
  const cache = {};
  const imp = async (key, what) => {
    if (cache[key]) return cache[key];
    try { cache[key] = await LIB.comp(key); return cache[key]; }
    catch (e) { R.errors.push('無法匯入 ' + what + '（Library 未啟用或無權限）'); return null; }
  };

  // Foundations
  const V = {};
  for (const [k, key] of Object.entries(REG.vars)) V[k] = await LIB.v(key);
  // Text styles: if a style can't be imported in this file (some files time out on specific styles),
  // fall back to a local style with the same name, then to the raw font so the build still finishes.
  const STYLE_FALLBACK = { group: ['Semi Bold 600/11', 'Semi Bold', 11], caption: ['Medium 500/10', 'Medium', 10], filterTitle: ['Semi Bold 600/12', 'Semi Bold', 12], title: ['Bold 700/12', 'Bold', 12] };
  const ST = {};
  for (const [k, key] of Object.entries(REG.styles)) {
    ST[k] = await LIB.st(key).catch(() => null);
    if (!ST[k]) {
      const fb = STYLE_FALLBACK[k];
      const local = fb && (await figma.getLocalTextStylesAsync()).find(x => x.name === fb[0]);
      ST[k] = local || { fallback: fb };
      if (!R.warnings.some(w => w.includes('文字樣式'))) R.warnings.push('部分文字樣式無法從 Core 匯入（逾時），已改用相同字型與大小，文字未綁定樣式');
    }
  }
  await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
  const T = {};
  for (const [k, e] of Object.entries(REG.table)) {
    let set = null;
    if (e.key) { try { set = await LIB.set(e.key); } catch (_) { } }
    if (!set && e.node) { const n = await figma.getNodeByIdAsync(e.node); if (n && n.type === 'COMPONENT_SET') set = n; }
    if (!set) set = page.findOne(n => n.type === 'COMPONENT_SET' && n.name === e.name);
    T[k] = set;
  }

  // Helpers
  const paint = v => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }, 'color', v);
  const spaceVar = n => ({ 8: V.s8, 12: V.s12, 16: V.s16, 32: V.s32 })[n];
  const pad = (f, p) => {
    if (p == null) return;
    const [t, r, b, l] = typeof p === 'number' ? [p, p, p, p] : p;
    const sides = { paddingTop: t, paddingRight: r, paddingBottom: b, paddingLeft: l };
    for (const [k, v] of Object.entries(sides)) { f[k] = v; const sv = spaceVar(v); if (sv) f.setBoundVariable(k, sv); }
  };
  const gap = (f, g) => { if (g == null) return; f.itemSpacing = g; const sv = spaceVar(g); if (sv) f.setBoundVariable('itemSpacing', sv); };
  const border = (f, sides) => {
    f.strokes = [paint(V.border)]; f.strokeAlign = 'INSIDE';
    const all = sides === 'all';
    f.strokeTopWeight = all || sides.includes('t') ? 1 : 0; f.strokeRightWeight = all || sides.includes('r') ? 1 : 0;
    f.strokeBottomWeight = all || sides.includes('b') ? 1 : 0; f.strokeLeftWeight = all || sides.includes('l') ? 1 : 0;
  };
  const frame = (dir, name, o = {}) => {
    // Standard Plugin API only (figma.createAutoLayout exists only in the MCP runtime)
    const f = figma.createFrame();
    f.name = name;
    f.layoutMode = dir === 'H' ? 'HORIZONTAL' : 'VERTICAL';
    f.primaryAxisSizingMode = 'AUTO';
    f.counterAxisSizingMode = 'AUTO';
    f.clipsContent = false;
    f.fills = o.fill ? [paint(V[o.fill])] : [];
    pad(f, o.pad); gap(f, o.gap);
    if (o.border) border(f, o.border);
    if (o.radius) { f.cornerRadius = o.radius; f.clipsContent = true; }
    if (o.align) f.counterAxisAlignItems = o.align;
    R.counts.frames++;
    return f;
  };
  const place = (parent, node, w, h) => {
    parent.appendChild(node);
    if (w && typeof w === 'object') w = (w[D] !== undefined ? w[D] : (w.pc !== undefined ? w.pc : 'fill'));
    if (w === 'fill') node.layoutSizingHorizontal = 'FILL';
    else if (typeof w === 'number') { node.resize(w, node.height); node.layoutSizingHorizontal = 'FIXED'; }
    if (h === 'fill') node.layoutSizingVertical = 'FILL';
    return node;
  };
  const inst = (comp) => {
    const i = comp.createInstance(); R.counts.instances++;
    if (comp.remote) R.counts.library++; else R.counts.local++;
    return i;
  };
  const propKey = (i, base) => Object.keys(i.componentProperties).find(k => k === base || k.split('#')[0] === base);
  const setProp = (i, base, value, quiet) => {
    const k = propKey(i, base);
    if (!k) { if (!quiet) R.warnings.push(i.name + ' 沒有屬性「' + base + '」'); return; }
    i.setProperties({ [k]: value });
  };
  const findVariant = (set, props, label) => {
    if (!set) return null;
    const c = set.children.find(ch => {
      const m = {}; ch.name.split(',').forEach(p => { const [k, v] = p.split('=').map(x => x.trim()); m[k] = v; });
      return Object.entries(props).every(([k, v]) => m[k] === v);
    });
    if (!c) R.errors.push((label || set.name) + ' 沒有 Variant：' + JSON.stringify(props));
    return c;
  };
  const setNestedText = async (node, value) => {
    const t = node.type === 'TEXT' ? node : node.findOne(n => n.type === 'TEXT' && n.visible);
    if (!t) return;
    await figma.loadFontAsync(t.fontName);
    t.characters = String(value);
  };
  const icon = async (name, where) => {
    if (!name) return null;
    const key = REG.icons[name];
    if (!key) { R.errors.push(where + '：未定義的圖示「' + name + '」，可用：' + Object.keys(REG.icons).join(', ')); return null; }
    return imp(key, 'icon ' + name);
  };
  const text = async (parent, value, style, w, color) => {
    const t = figma.createText();
    t.fontName = { family: 'Inter', style: style === 'caption' ? 'Medium' : style === 'title' ? 'Bold' : 'Semi Bold' };
    if (ST[style] && ST[style].id) await t.setTextStyleIdAsync(ST[style].id);
    else if (ST[style] && ST[style].fallback) { t.fontName = { family: 'Inter', style: ST[style].fallback[1] }; t.fontSize = ST[style].fallback[2]; }
    t.characters = String(value); t.fills = [paint(V[color || 'text'])];
    place(parent, t, w);
    return t;
  };

  // Lay out filter fields: PC as given; tablet 2 per row; mobile 1 per row (full width)
  async function renderFields(children, parent, where, pcWidth) {
    if (D === 'pc') { for (const [i, ch] of children.entries()) await render(pcWidth ? Object.assign({ width: pcWidth }, ch) : ch, parent, where + '[' + i + ']'); return; }
    const cols = D === 'tablet' ? 2 : 1;
    parent.layoutMode = 'HORIZONTAL'; parent.layoutWrap = 'WRAP'; parent.counterAxisSpacing = 12;
    parent.itemSpacing = 12; parent.setBoundVariable('itemSpacing', V.s12); parent.setBoundVariable('counterAxisSpacing', V.s12);
    parent.counterAxisAlignItems = 'MIN';
    // After switching to a wrapping row: width fills the parent, height follows the wrapped rows
    parent.primaryAxisSizingMode = 'FIXED'; parent.counterAxisSizingMode = 'AUTO';
    parent.layoutSizingHorizontal = 'FILL'; parent.layoutSizingVertical = 'HUG';
    const inner = parent.width - parent.paddingLeft - parent.paddingRight;
    const w = Math.floor((inner - 12 * (cols - 1)) / cols);
    for (const [i, ch] of children.entries()) await render(Object.assign({}, ch, { width: w }), parent, where + '[' + i + ']');
  }

  // Renderers
  async function render(node, parent, path) {
    const where = path + '/' + (node.type || '?');
    switch (node.type) {
      case 'row': case 'column': {
        // row.stack：手機版（或指定的裝置）改成直向堆疊；row.wrap：放不下時換行
        const stacked = node.type === 'row' && node.stack && (node.stack === true ? D === 'mobile' : [].concat(node.stack).includes(D));
        const dv = v => (v && typeof v === 'object' && !Array.isArray(v)) ? (v[D] !== undefined ? v[D] : v.pc) : v;   // { pc, tablet, mobile }
        const f = place(parent, frame(node.type === 'row' && !stacked ? 'H' : 'V', node.name || node.type, { pad: dv(node.pad), gap: dv(node.gap) }), node.width || 'fill');
        if (node.type === 'row' && node.wrap && !stacked) { f.layoutWrap = 'WRAP'; f.primaryAxisSizingMode = 'FIXED'; f.layoutSizingHorizontal = 'FILL'; f.counterAxisSpacing = dv(node.gap) || 0; const sv = spaceVar(dv(node.gap)); if (sv) f.setBoundVariable('counterAxisSpacing', sv); }
        if (node.align === 'center' && !stacked) f.counterAxisAlignItems = 'CENTER';
        // 兩端對齊：間距必須是 Auto（不能綁 spacing 變數），否則 Figma 重新排版時會退回靠左；直向堆疊時不套用
        if (node.justify === 'between' && !stacked) { f.setBoundVariable('itemSpacing', null); f.itemSpacing = 0; f.primaryAxisAlignItems = 'SPACE_BETWEEN'; }
        for (const [i, ch] of (node.children || []).entries()) await render(stacked && ch.width && typeof ch.width !== 'object' && ch.width !== 'fill' ? Object.assign({}, ch, { width: 'fill' }) : ch, f, where + '[' + i + ']');
        break;
      }
      case 'block': {          // 白底區塊（儀表板區塊）：外框＋圓角 6，內距 PC 20／手機 16，間距 16
        const f = place(parent, frame('V', node.name || 'Block', { fill: 'bg', border: 'all', radius: 6, pad: D === 'mobile' ? 16 : 20, gap: node.gap || 16 }), node.width || 'fill');
        f.clipsContent = false;
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'component': {      // 引用元件：key（Library componentKey／componentSetKey）或 ref（本檔元件名稱，如候選元件）
        let c = null;
        if (node.key) {
          try { c = await LIB.set(node.key); } catch (e) { try { c = await LIB.comp(node.key); } catch (e2) { c = null; } }
          if (!c) { R.errors.push(where + '：無法匯入元件 key ' + node.key + '（未發布或 Library 未啟用）'); break; }
        } else if (node.ref) {
          const byName = n => (n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET'))) && n.name === node.ref;
          c = page.findOne(byName) || (figma.currentPage !== page ? figma.currentPage.findOne(byName) : null);
          if (!c) { R.errors.push(where + '：在目前頁找不到元件「' + node.ref + '」（候選元件要和畫面在同一頁）'); break; }
        } else { R.errors.push(where + '：component 需要 key 或 ref'); break; }
        let comp = c;
        if (c.type === 'COMPONENT_SET') {
          const want = Object.assign({}, node.variant || {});
          if (node.variantByDevice && node.variantByDevice[D]) Object.assign(want, node.variantByDevice[D]);
          comp = Object.keys(want).length ? findVariant(c, Object.assign(want, Object.fromEntries((c.defaultVariant.name.split(',').map(p => p.split('=').map(x => x.trim()))).filter(([k]) => !(k in want)))), node.ref || node.key) : c.defaultVariant;
          if (!comp) break;
        }
        const i = inst(comp); place(parent, i, node.width);
        for (const [k, v] of Object.entries(node.props || {})) setProp(i, k, v);
        for (const [n2, v] of Object.entries(node.texts || {})) { const t = i.findOne(x => x.type === 'TEXT' && x.name === n2); if (t) await setNestedText(t, v); else R.warnings.push(where + '：元件內沒有文字圖層「' + n2 + '」'); }
        break;
      }
      case 'breadcrumb': {
        const c = await imp(REG.comps.breadcrumb, 'Breadcrumb'); if (!c) break;
        const i = inst(c); parent.appendChild(i);
        const items = (node.items || []).slice(0, 6);
        if ((node.items || []).length > 6) R.warnings.push(where + '：麵包屑最多 6 層');
        for (let n = 1; n <= 6; n++) setProp(i, 'Show ' + n, n <= items.length, true);
        for (let n = 0; n < items.length; n++) {
          const it = i.findChild(ch => ch.type === 'INSTANCE' && ch.name === String(n + 1));
          if (!it) continue;
          const last = n === items.length - 1;
          setProp(it, 'State', last ? 'Selected' : 'Default', true);
          setProp(it, 'Show Icon', false, true);
          setProp(it, 'Show Arrow', !last, true);
          setProp(it, 'Heading', items[n]);
        }
        break;
      }
      case 'card': {
        const card = place(parent, frame('V', node.name || 'Card', { fill: 'bg', border: 'all', radius: 6 }), 'fill');
        const acts = node.actions || [];
        if (acts.length > 2) R.errors.push(where + '：標題列最多 2 個按鈕（目前 ' + acts.length + ' 個）');
        const roleActs = [];
        for (const [n, a] of acts.slice(0, 2).entries()) {
          const use = a.use || 'button.primary';
          if (!['button.primary', 'button.secondary'].includes(use)) { R.errors.push(where + '.actions[' + n + ']：標題列按鈕只能是 button.primary（主要功能）或 button.secondary（次要功能）'); continue; }
          if (roleActs.some(x => x.use === use)) { R.errors.push(where + '.actions[' + n + ']：標題列 ' + use + ' 只能有一個'); continue; }
          roleActs.push(Object.assign({}, a, { use }));
        }
        roleActs.sort((x, y) => (x.use === 'button.primary') - (y.use === 'button.primary'));   // secondary left, primary right
        // Mobile: header shows the title only; actions become full-width buttons below it (primary first)
        const headActs = D === 'mobile' ? [] : roleActs;
        // Prefer the Library header; fall back to a composed header only if this file still has
        // an outdated header whose button group has fewer slots than requested actions.
        let useLib = false;
        const hc = await imp(REG.comps.cardHeader, 'Card Header');
        if (hc) {
          const h = inst(hc); place(card, h, 'fill');
          const slots = h.findAll(n => n.type === 'INSTANCE' && n.name === 'Primary Action Button');
          if (slots.length >= Math.min(headActs.length, 2)) {
            useLib = true;
            for (const [k, v] of Object.entries(h.componentProperties)) if (v.type === 'BOOLEAN') h.setProperties({ [k]: false });
            setProp(h, 'title', node.title || '');
            if (node.back) setProp(h, 'Show Back', true);
            if (headActs.length) setProp(h, 'Show Button 群組', true);
            // Role → slot: secondary function = Button 1, primary function (theme colour) = Button 2
            const slotFor = (n) => slots.find(x => (x.componentPropertyReferences && x.componentPropertyReferences.visible || '').startsWith('Show Button ' + n)) || slots[n - 1];
            for (const a of headActs) {
              const n = a.use === 'button.primary' ? 2 : 1, slot = slotFor(n);
              setProp(h, 'Show Button ' + n, true);
              const want = await imp(REG.buttons[a.use].key, a.use);
              if (want && slot) slot.swapComponent(want);
              setProp(slot, 'Text', a.label || '');
              const ic = await icon(a.icon, where + '.actions');
              setProp(slot, 'Show Left Icon', !!ic, true); if (ic) setProp(slot, 'Left Icon', ic.id, true);
            }
          } else {
            h.remove(); R.counts.instances--; R.counts.library--;
          }
        }
        if (!useLib) {
          // Composed header, same spec as Core header 類型=通用/PC: h64, pad 16, bottom border, [back + title] ... [actions]
          const head = place(card, frame('H', 'Card Header', { fill: 'bg', pad: 16, gap: 16, border: 'b', align: 'CENTER' }), 'fill');
          head.primaryAxisAlignItems = 'SPACE_BETWEEN';
          const left = place(head, frame('H', 'Left', { gap: 16, align: 'CENTER' }));
          if (node.back) {
            const bc = await imp(REG.buttons['button.icon'].key, 'back button');
            const bi = await icon('back', where);
            if (bc) { const b = inst(bc); left.appendChild(b); if (bi) setProp(b, 'Left Icon', bi.id, true); }
          }
          const tf = place(left, frame('H', 'Title', { pad: [6, 10, 6, 10] }));
          await text(tf, node.title || '', 'title', undefined, 'title');
          const right = place(head, frame('H', 'Actions', { gap: 8, align: 'CENTER' }));
          for (const a of headActs) {
            const c = await imp(REG.buttons[a.use].key, a.use); if (!c) continue;
            const b = inst(c); right.appendChild(b);
            setProp(b, 'Text', a.label || '');
            const ic = await icon(a.icon, where + '.actions');
            setProp(b, 'Show Left Icon', !!ic, true); if (ic) setProp(b, 'Left Icon', ic.id, true);
          }
          R.warnings.push('此檔案的 header 元件是舊版（沒有按鈕位置），已改用 Library 按鈕組成標題列。請在 Assets 面板接受 Core 的 Library 更新。');
        }
        if (D === 'mobile' && roleActs.length) {
          const g = place(card, frame('V', 'Mobile Actions', { fill: 'bg', pad: [10, 16, 10, 16], gap: 8, border: 'b' }), 'fill');
          for (const a of roleActs.slice().reverse()) {
            const c = await imp(REG.buttons[a.use].key, a.use); if (!c) continue;
            const b = inst(c); place(g, b, 'fill'); b.primaryAxisAlignItems = 'CENTER';
            setProp(b, 'Text', a.label || '');
            const ic = await icon(a.icon, where + '.actions');
            setProp(b, 'Show Left Icon', !!ic, true); if (ic) setProp(b, 'Left Icon', ic.id, true);
          }
        }
        // PC: a side filter panel comes with its collapse toggle at the start of the main toolbar.
        // Tablet/Mobile: the panel is stacked above the table instead (see 'panel').
        const kidsC = (node.children || []).map(ch => Object.assign({}, ch));
        const stacked = D !== 'pc' && kidsC.some(ch => ch.type === 'panel');
        if (D === 'pc' && kidsC.some(ch => ch.type === 'panel')) {
          const m = kidsC.find(ch => ch.type === 'main');
          if (!m) R.warnings.push(where + '：有 panel 但沒有 main，無法放置篩選收合鈕');
          else {
            m.children = (m.children || []).slice();
            let tb = m.children.find(ch => ch.type === 'toolbar');
            if (!tb) { tb = { type: 'toolbar', children: [] }; m.children.unshift(tb); }
            else { const idx = m.children.indexOf(tb); tb = Object.assign({}, tb, { children: (tb.children || []).slice() }); m.children[idx] = tb; }
            if (!tb.children.some(ch => ch.type === 'panel-toggle')) {
              // 交付稿：有分頁籤時收合鈕在分頁籤右邊，否則在最前面
              const ti = tb.children.findIndex(ch => ch.type === 'tabs');
              tb.children.splice(ti >= 0 ? ti + 1 : 0, 0, { type: 'panel-toggle' });
            }
          }
        }
        const body = place(card, frame(node.direction === 'column' || stacked ? 'V' : 'H', 'Card Body'), 'fill');
        for (const [i, ch] of kidsC.entries()) await render(ch, body, where + '[' + i + ']');
        break;
      }
      case 'panel': {
        if (D !== 'pc') {
          // Tablet/Mobile: filters stacked above the table, led by the「篩選器」collapse bar
          const f = place(parent, frame('V', 'Filter Area', { fill: 'bg', pad: [12, 16, 12, 16], gap: 12, border: 'b' }), 'fill');
          const tg = await imp(node.collapsed ? REG.comps.filterToggleClose : REG.comps.filterToggleOpen, '篩選器收合列');
          if (tg) place(f, inst(tg), 'fill');
          if (!node.collapsed) for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
          break;
        }
        const f = place(parent, frame('V', node.name || 'Filter Panel', { fill: 'bg', pad: 12, gap: 12, border: 'r' }), node.width || 272, 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'main': {
        const f = place(parent, frame('V', node.name || 'Main'), 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'group': {
        // Filter group: [filter icon + title ........ arrow_up] / divider / fields
        const f = place(parent, frame('V', node.title || 'Filter Group', { pad: [4, 6, 4, 6], border: 'all', radius: 8 }), 'fill');
        if (node.title) {
          const head = place(f, frame('H', 'Filter Title', { pad: [8, 0, 8, 0], gap: 12, border: 'b', align: 'CENTER' }), 'fill');
          head.primaryAxisAlignItems = 'SPACE_BETWEEN';
          const left = place(head, frame('H', 'Title', { gap: 4, align: 'CENTER' }));
          const fi = await icon('filter', where); if (fi) { const i = inst(fi); left.appendChild(i); i.resize(20, 20); }
          await text(left, node.title, 'filterTitle', undefined, 'strong');
          const up = await icon(node.collapsed ? 'arrow_down' : 'arrow_up', where); if (up) { const i = inst(up); head.appendChild(i); i.resize(20, 20); }
        }
        if (!node.collapsed) {
          const content = place(f, frame('V', 'Filter Content', { pad: [8, 0, 8, 0], gap: 12 }), 'fill');
          await renderFields(node.children || [], content, where);
        }
        break;
      }
      case 'panel-toggle': {
        // Collapse/expand toggle for the side filter panel: bordered [arrow + filter]
        const f = frame('H', 'Filter Panel Toggle', { fill: 'bg', pad: 8, border: 'all', radius: 6, align: 'CENTER' });
        parent.appendChild(f);
        for (const nm of [node.collapsed ? 'arrow_right' : 'arrow_left', 'filter']) { const c = await icon(nm, where); if (c) { const i = inst(c); f.appendChild(i); i.resize(20, 20); } }
        break;
      }
      case 'filterbar': {
        // Ungrouped filters laid out across the top of the card
        const f = place(parent, frame('H', 'Filter Bar', { fill: 'bg', pad: [12, 16, 12, 16], gap: 8, border: 'b' }), 'fill');
        f.counterAxisAlignItems = 'MAX';
        await renderFields(node.children || [], f, where, 240);
        break;
      }
      case 'toolbar': {
        const f = place(parent, frame('H', 'Toolbar', { fill: 'bg', pad: [10, 16, 10, 16], gap: 16, border: 'b', align: 'CENTER' }), 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'tabs': {           // 分頁籤列：相鄰項目重疊 1px、外框圓角 6；手機版平分整列
        const set = await LIB.set(REG.tabs.item).catch(() => null);
        if (!set) { R.errors.push('無法匯入 Tab/Item（請確認 Core 已發布 Tab & Stat 元件）'); break; }
        const items = node.items || [];
        if (!items.length) { R.warnings.push(where + '：分頁籤沒有 items'); break; }
        const g = frame('H', 'Tabs'); g.itemSpacing = -1; g.cornerRadius = 6; g.clipsContent = true;
        if (D === 'mobile') place(parent, g, 'fill'); else parent.appendChild(g);
        for (const [n, it0] of items.entries()) {
          const it = typeof it0 === 'string' ? { label: it0 } : it0;
          const v = findVariant(set, { State: (node.selected || 0) === n ? 'Selected' : 'Default' }); if (!v) continue;
          const i = inst(v); g.appendChild(i);
          if (D === 'mobile') { i.layoutSizingHorizontal = 'FILL'; i.paddingLeft = i.paddingRight = 4; }   // 手機：3 個分頁籤放得下 360 寬
          setProp(i, 'Label', it.label || '');
          setProp(i, 'Show Count', it.count != null, true);
          if (it.count != null) setProp(i, 'Count', String(it.count));
        }
        break;
      }
      case 'stats': {          // 統計摘要列：例「投分中事件數: 1」；平板／手機自動換行
        const set = await LIB.set(REG.tabs.stat).catch(() => null);
        if (!set) { R.errors.push('無法匯入 Stat/Item（請確認 Core 已發布 Tab & Stat 元件）'); break; }
        const STAT_TONES = { success: 'Success', warning: 'Warning', info: 'Info', neutral: 'Neutral', danger: 'Danger' };
        const f = place(parent, frame('H', 'Stats', { fill: 'bg', pad: [12, 16, 12, 16], gap: 12, border: 'b', align: 'CENTER' }), 'fill');
        if (D !== 'pc') { f.layoutWrap = 'WRAP'; f.counterAxisSpacing = 8; f.primaryAxisSizingMode = 'FIXED'; f.layoutSizingHorizontal = 'FILL'; }
        for (const [n, it] of (node.items || []).entries()) {
          const tone = STAT_TONES[(it.tone || 'neutral').toLowerCase()];
          if (!tone) R.errors.push(where + '.items[' + n + ']：tone 只能是 ' + Object.keys(STAT_TONES).join('/'));
          const v = findVariant(set, { Tone: tone || 'Neutral' }); if (!v) continue;
          const i = inst(v); f.appendChild(i);
          const label = String(it.label || ''); setProp(i, 'Label', /[:：]$/.test(label) ? label : label + ':');
          setProp(i, 'Value', it.value == null ? '-' : String(it.value));
        }
        break;
      }
      case 'search': case 'select': {
        const c = await imp(REG.comps[node.type], node.type === 'search' ? 'Input + Select (Default)' : 'Input + Select (Filled)'); if (!c) break;
        const i = inst(c); place(parent, i, node.width || 'fill');
        for (const b of ['Show Required', 'Show Add Text Top', 'Show Add Text Bottom', 'Show Left Icon', 'Show Right Icon', 'Show Top Icon']) setProp(i, b, false, true);
        if (node.type === 'search') {
          setProp(i, 'Show Top', !!node.label, true); if (node.label) setProp(i, 'Label Text', node.label); setProp(i, 'Text', node.placeholder || '');
          const ic = await icon(node.icon || 'person', where);
          if (ic) { setProp(i, 'Show Left Icon', true, true); setProp(i, 'Left Icon', ic.id, true); }
        } else {
          setProp(i, 'Show Top', !!node.label, true); setProp(i, 'Label Text', node.label || ''); setProp(i, 'Text', node.value || '');
          const ic = await icon('arrow_down', where);
          if (ic) { setProp(i, 'Show Right Icon', true, true); setProp(i, 'Right Icon', ic.id, true); }
        }
        break;
      }
      case 'button': {
        const b = REG.buttons[node.use];
        if (!b) { R.errors.push(where + '：未定義的按鈕用途「' + node.use + '」，可用：' + Object.keys(REG.buttons).join(', ')); break; }
        const c = await imp(b.key, node.use); if (!c) break;
        const i = inst(c); parent.appendChild(i);
        if (b.label) setProp(i, 'Text', node.label || '');
        else if (node.label) R.warnings.push(where + '：圖示按鈕不顯示文字（' + node.label + '）');
        if (!b.label && !node.icon) R.warnings.push(where + '：圖示按鈕沒有指定 icon');
        const ic = await icon(node.icon, where);
        if (ic) { if (b.label) setProp(i, 'Show Left Icon', true, true); setProp(i, 'Left Icon', ic.id, true); }
        break;
      }
      case 'text': {
        await text(parent, node.text || '', node.style === 'group' ? 'group' : 'caption');
        break;
      }
      case 'table': await renderTable(node, parent, where); break;
      case 'cardtable': await renderCardTable(node, parent, where); break;
      case 'pagination': {
        if (/card|block|main/.test(path)) R.warnings.push(where + '：pagination 應放在根 children、card 之後（放在卡片內會緊貼表格）');
        if (D === 'mobile') {
          const f = place(parent, frame('H', 'Pagination', { align: 'CENTER' }), 'fill'); f.primaryAxisAlignItems = 'CENTER';
          const c = await imp(REG.comps.pagination, 'pagination');
          if (c) {
            // Mobile pagination: keep the arrows and pages 1–3; hide 4, 5, …, 10 and the「跳頁至」input
            const i = inst(c); f.appendChild(i);
            for (const k of i.children) {
              const t = k.type === 'TEXT' ? k : (k.findOne ? k.findOne(n => n.type === 'TEXT') : null);
              const label = t ? t.characters.trim() : '';
              const keep = !t || ['1', '2', '3'].includes(label);   // arrow buttons have no text
              if (!keep) k.visible = false;
            }
          }
          break;
        }
        // [flex spacer][pagination (centered)][flex spacer → summary right-aligned]
        const f = place(parent, frame('H', 'Pagination', { gap: 8, align: 'CENTER' }), 'fill');
        const spacer = frame('H', 'Spacer'); spacer.resize(1, 1);   // empty auto-layout frames keep a 100px default height
        place(f, spacer, 'fill');
        const c = await imp(REG.comps.pagination, 'pagination');
        if (c) { const i = inst(c); f.appendChild(i); }
        const rightSide = place(f, frame('H', 'Summary', { align: 'CENTER' }), 'fill');
        rightSide.primaryAxisAlignItems = 'MAX';
        if (node.summary) await text(rightSide, node.summary, 'caption');
        break;
      }
      default:
        R.errors.push(where + '：未知的節點類型「' + node.type + '」');
    }
  }

  // ---------- Card table（卡片式表格：事件管理列表） ----------
  // 業務規則（設計師確認）：
  //  - 已上架（lead 為狀態色條）：單一事件 → 色條＋狀態依投分狀態；多選項主事件 → 主題色色條＋「• 投分狀態 ⌄ / N 個時間軸」，展開後每個選項有自己的狀態色條。
  //  - 未上架（select: true）：左側灰底勾選欄；多選項的「顯示 N 個時間軸 ⌄」在事件名稱下方。
  //  - expired: true（投分時間已過期）→ 該列底色變灰（base-50）；全部過期時整張卡片一致為灰，部分過期只有過期的選項列是灰。
  //  - 展開不改變主列底色；選項子表格固定淺灰底（base-alpha-5）。
  async function applyModes(node) {
    for (const m of REG.modes) {
      try {
        const v = await LIB.v(m.varKey);
        const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
        node.setExplicitVariableModeForCollection(col, m.modeId);
      } catch (e) { if (!R.warnings.some(w => w.includes(m.name))) R.warnings.push('無法套用變數模式 ' + m.name + '（顏色可能偏純灰）'); }
    }
  }

  async function renderCardTable(node, parent, where) {
    const K = REG.cardTable;
    const sets = {};
    for (const k of ['header', 'stripe', 'status', 'cell', 'expand', 'checkbox']) {
      sets[k] = await LIB.set(K[k]).catch(() => null);
      if (!sets[k]) { R.errors.push('無法匯入 CardTable 元件（請確認 Core 已發布 CardTable--System backend）'); return; }
    }
    const iconBtn = await LIB.comp(K.iconButton).catch(() => null);
    const CT_TONES = { success: 'Success', warning: 'Warning', info: 'Info', neutral: 'Neutral', danger: 'Danger', primary: 'Primary' };
    const CELL_TONES = { default: 'Default', primary: 'Primary', danger: 'Danger', success: 'Success', muted: 'Muted' };
    const KINDS_CT = ['status', 'image', 'text', 'strong', 'number', 'datetime'];
    const cols = (node.columns || []).map(c => c.kind === 'image' && !c.width ? Object.assign({}, c, { width: 76 }) : c);
    cols.forEach((c, n) => { if (!KINDS_CT.includes(c.kind)) R.errors.push(where + '.columns[' + n + ']：卡片表格的 kind 只能是 ' + KINDS_CT.join('/')); });
    const mode = node.select ? 'select' : 'status';   // 左側：勾選欄（未上架）或狀態色條（已上架）
    const actions = node.actions === true ? ['edit', 'menu'] : (node.actions || []);
    const ACT_W = actions.length ? 16 + actions.length * 32 + (actions.length - 1) * 12 : 0;
    const toneOf = (v, dflt) => CT_TONES[String((v && v.tone) || dflt || 'neutral').toLowerCase()] || 'Neutral';

    const sizeCell = (i, c) => { if (c.width) { i.resize(c.width, i.height); i.layoutSizingHorizontal = 'FIXED'; } else i.layoutSizingHorizontal = 'FILL'; };
    const headerRow = (p2, columns, opts) => {
      const hr = place(p2, frame('H', 'Header'), 'fill');
      if (opts.border) { hr.strokes = [paint(V.border)]; hr.strokeAlign = 'INSIDE'; hr.strokeTopWeight = hr.strokeLeftWeight = hr.strokeRightWeight = 0; hr.strokeBottomWeight = 1; hr.paddingLeft = hr.paddingRight = 16; }
      const add = (label, c, align, sort) => {
        const v = findVariant(sets.header, { Align: align, Sort: sort ? 'Sortable' : 'None' }); if (!v) return;
        const i = inst(v); hr.appendChild(i); setProp(i, 'Label', label); i.resize(i.width, opts.h); if (c) sizeCell(i, c);
      };
      add('', { width: mode === 'select' ? 36 : 8 }, 'Left', false);
      for (const c of columns) add(c.title || '', c, c.kind === 'number' ? 'Right' : 'Left', c.sortable);
      if (opts.act) add('操作', { width: opts.act }, 'Center', false);
    };
    const leadFor = (holder, row, isGroup, h) => {
      if (mode === 'select') {
        // 勾選欄：灰底，勾選框置中於主列高度（主列 70、選項列 52），展開時仍停在主列位置
        const box = frame('V', 'Select'); holder.appendChild(box);
        box.resize(36, box.height); box.layoutSizingHorizontal = 'FIXED'; box.layoutSizingVertical = 'FILL';
        box.fills = [paint(V.leadSelect)];
        const cellBox = frame('H', 'Checkbox Cell'); box.appendChild(cellBox);
        cellBox.resize(36, h); cellBox.primaryAxisSizingMode = 'FIXED'; cellBox.counterAxisSizingMode = 'FIXED';
        cellBox.primaryAxisAlignItems = 'CENTER'; cellBox.counterAxisAlignItems = 'CENTER';
        const v = findVariant(sets.checkbox, { Status: row.checked ? 'Checked' : 'Default' }); if (v) cellBox.appendChild(inst(v));
      } else {
        const statusCol = cols.find(c => c.kind === 'status');
        const tone = isGroup ? 'Primary' : toneOf(statusCol ? row[statusCol.key] : null);
        const v = findVariant(sets.stripe, { Tone: tone }); if (v) { const s = inst(v); holder.appendChild(s); s.layoutSizingVertical = 'FILL'; }
      }
    };
    const statusCell = (val, group) => {
      const tone = group ? 'Primary' : toneOf(val);
      const v = findVariant(sets.status, { Tone: tone }); if (!v) return null;
      const i = inst(v);
      setProp(i, 'Label', group ? (group.status || '投分狀態') : (typeof val === 'object' ? val.text : String(val == null ? '-' : val)));
      if (group) {
        setProp(i, 'Show Down', !group.open, true); setProp(i, 'Show Up', group.open, true);
        setProp(i, 'Show Sub', true, true); setProp(i, 'Sub', group.label, true);
      }
      return i;
    };
    const cell = (c, val) => {
      const obj = val && typeof val === 'object' ? val : { text: val };
      let text = obj.text == null || obj.text === '' ? '-' : String(obj.text), sub = obj.sub;
      if (c.kind === 'datetime' && sub == null && text.includes(' ')) { [text, sub] = text.split(' '); }
      const tone = CELL_TONES[String(obj.tone || 'default').toLowerCase()] || 'Default';
      const v = findVariant(sets.cell, { Weight: c.kind === 'strong' ? 'Strong' : 'Regular', Tone: tone }); if (!v) return null;
      const i = inst(v); setProp(i, 'Value', text); setProp(i, 'Show Sub', sub != null); if (sub != null) setProp(i, 'Sub', String(sub));
      if (c.kind === 'number') i.counterAxisAlignItems = 'MAX';
      return i;
    };
    const imageCell = () => {   // 事件圖片：48×48 圓角 4 的佔位
      const box = frame('H', 'Event Image', { pad: [10, 8, 10, 8] });
      const img = figma.createRectangle(); img.name = 'Image'; img.resize(48, 48); img.cornerRadius = 4; img.fills = [paint(V.border)];
      box.appendChild(img); return box;
    };
    const fillRow = async (rowFrame, columns, row, group, compact) => {
      for (const c of columns) {
        let i = null;
        if (c.kind === 'status') i = statusCell(row[c.key], group);
        else if (c.kind === 'image') i = imageCell();
        else i = cell(c, row[c.key]);
        if (!i) continue;
        R.counts.tableCells++;
        if (c.kind === 'strong' && group && mode === 'select') {
          // 未上架：「顯示 N 個時間軸 ⌄」在事件名稱下方
          const nm = frame('V', 'Name', { pad: [12, 8, 12, 8], gap: 4 }); rowFrame.appendChild(nm); sizeCell(nm, c);
          nm.appendChild(i); i.layoutSizingHorizontal = 'FILL'; i.paddingTop = i.paddingBottom = i.paddingLeft = i.paddingRight = 0;
          const ev = findVariant(sets.expand, { State: group.open ? 'Open' : 'Closed' });
          if (ev) { const e = inst(ev); nm.appendChild(e); setProp(e, 'Label', group.label); }
        } else { rowFrame.appendChild(i); sizeCell(i, c); }
        if (compact && i.type === 'INSTANCE') { i.paddingTop = i.paddingBottom = 5; }   // 選項列高 52（兩行文字約 42＋上下 5）
      }
    };
    const cardFrame = (name, expired) => {
      const f = frame('H', name); f.cornerRadius = 6; f.clipsContent = true;
      f.strokes = [paint(expired ? V.border : V.rowBorder)]; f.strokeWeight = 1; f.strokeAlign = 'INSIDE';   // 過期列外框較淡（base-100）
      f.fills = [paint(expired ? V.rowOpen : V.bg)];
      return f;
    };

    const wrap = place(parent, frame('V', node.name || 'CardTable'), 'fill');
    headerRow(wrap, cols, { border: true, h: 44, act: ACT_W || null });
    const list = place(wrap, frame('V', 'List', { pad: 16, gap: 4 }), 'fill');
    list.clipsContent = true;
    const rows = node.rows || [];
    if (!rows.length) R.warnings.push(where + '：卡片表格沒有資料列（請另外提供空狀態畫面）');

    for (const [ri, row] of rows.entries()) {
      R.counts.tableRows++;
      const kids = row.children;
      const group = kids ? { open: !!row.expanded, label: kids.label || ((kids.rows || []).length + ' 個選項'), status: kids.status } : null;
      const allExpired = !!row.expired || !!(kids && (kids.rows || []).length && kids.rows.every(r => r.expired));
      // 全部過期：整張卡片用和選項區相同的淺底（base-alpha-5），不分層；單一事件過期則整列 base-50
      const card = place(list, cardFrame('Row ' + (ri + 1) + (group ? (group.open ? ' / 展開' : ' / 收合') : '') + (allExpired ? ' / 已過期' : ''), allExpired && !group), 'fill');
      if (allExpired && group) card.strokes = [paint(V.border)];
      card.counterAxisAlignItems = 'MIN';
      leadFor(card, row, !!group, 70);
      const body = place(card, frame('V', 'Body'), 'fill');
      if (allExpired && group) body.fills = [paint(V.subArea)];
      const main = place(body, frame('H', 'Main', { align: 'CENTER' }), 'fill');
      main.minHeight = 70;
      await fillRow(main, cols, row, group);
      if (actions.length) {
        const act = frame('H', 'Actions', { pad: [0, 8, 0, 8], gap: 12, align: 'CENTER' }); main.appendChild(act); act.resize(ACT_W, 36); act.primaryAxisSizingMode = 'FIXED'; act.primaryAxisAlignItems = 'CENTER';
        for (const a of actions) { if (!iconBtn) break; const ic = await icon(a, where + '.actions'); const b = inst(iconBtn); act.appendChild(b); if (ic) setProp(b, 'Left Icon', ic.id, true); }
      }
      if (group && group.open) {
        const sub = place(body, frame('V', 'Options', { pad: [8, 16, 16, 16], gap: 4 }), 'fill');
        sub.fills = allExpired ? [] : [paint(V.subArea)];   // 全部過期時淺底已在 Body，不重複疊色
        const scols = kids.columns || cols.filter(c => c.kind !== 'image');
        const hr = place(sub, frame('H', 'Header'), 'fill');
        const addH = (label, c, align, sort) => {
          const v = findVariant(sets.header, { Align: align, Sort: sort ? 'Sortable' : 'None' }); if (!v) return;
          const i = inst(v); hr.appendChild(i); setProp(i, 'Label', label); i.resize(i.width, 32); sizeCell(i, c);
          const t = i.findOne(n => n.type === 'TEXT'); if (t) t.fills = [paint(V.subHeader)];   // 選項子表格表頭用較深的 base-550
        };
        addH('', { width: mode === 'select' ? 36 : 8 }, 'Left', false);
        for (const c of scols) addH(c.title || '', c, c.kind === 'number' ? 'Right' : 'Left', c.sortable);
        for (const sr of (kids.rows || [])) {
          const rc = place(sub, cardFrame('Option' + (sr.expired ? ' / 已過期' : ''), sr.expired), 'fill');
          rc.counterAxisAlignItems = 'CENTER';
          leadFor(rc, sr, false, 52);
          rc.minHeight = 52;
          await fillRow(rc, scols, sr, null, true);
        }
      }
    }
    // 超出可視寬度時：彈性欄固定 140，其餘裁切
    const need = cols.reduce((sum, c) => sum + (c.width || 140), 0) + (mode === 'select' ? 36 : 8) + ACT_W + 32;
    if (need > wrap.width) {
      for (const n of wrap.findAll(x => x.type === 'FRAME' && (x.name === 'Header' || x.name === 'Main'))) n.children.forEach(ch => { if (ch.layoutSizingHorizontal === 'FILL') { ch.layoutSizingHorizontal = 'FIXED'; ch.resize(140, ch.height); } });
      wrap.clipsContent = true;
      R.warnings.push(where + '：欄寬合計 ' + need + 'px 超過可視寬度 ' + Math.round(wrap.width) + 'px，超出部分裁切');
    }
  }

  async function renderTable(node, parent, where) {
    for (const k of Object.keys(REG.table)) if (!T[k]) { R.errors.push('找不到表格元件：' + REG.table[k].name + '（請確認此檔案已啟用 Constructor X - Core Library）'); return; }
    const cols = node.columns || [];
    if (!cols.length) { R.errors.push(where + '：表格沒有 columns'); return; }
    cols.forEach((c, n) => { if (!KINDS.includes(c.kind)) R.errors.push(where + '.columns[' + n + ']：未知的 kind「' + c.kind + '」，可用：' + KINDS.join(', ')); });
    const rows = node.rows || [];
    if (!rows.length) R.warnings.push(where + '：表格沒有資料列（請另外提供空狀態畫面）');
    // Layout: [Scroll Area (clips overflowing columns)] [Action Column (sticky, always visible at the right)]
    const tbl = place(parent, frame('H', node.name || 'DataTable', { pad: [0, 16, 0, 16] }), 'fill');
    tbl.counterAxisAlignItems = 'MIN';
    const scroll = place(tbl, frame('V', 'Scroll Area'), 'fill');
    scroll.clipsContent = true;
    let actCol = null;
    if (node.actions) {
      actCol = frame('V', 'Action Column (sticky)');
      tbl.appendChild(actCol);
      actCol.effects = [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.08 }, offset: { x: -4, y: 0 }, radius: 8, spread: 0, visible: true, blendMode: 'NORMAL' }];
    }
    // Header row
    const hr = place(scroll, frame('H', 'Header Row'), 'fill');
    if (node.select) { const v = findVariant(T.checkbox, { Check: 'Unchecked', State: 'Default' }); if (v) hr.appendChild(inst(v)); }
    for (const c of cols) {
      const right = c.kind === 'number' || c.kind === 'profit';
      const v = findVariant(T.header, { Sort: c.sortable ? 'Sortable' : 'None', Align: right ? 'Right' : 'Left' }); if (!v) continue;
      const i = inst(v); place(hr, i, c.width || 'fill'); setProp(i, 'Label', c.title || '');
    }
    if (actCol) { const v = findVariant(T.header, { Sort: 'None', Align: 'Center' }); if (v) { const i = inst(v); place(actCol, i, 40); setProp(i, 'Label', '操作'); } }
    // Body rows
    for (const [ri, row] of rows.entries()) {
      const state = cap(row.state || 'default');
      if (!ROW_STATES.includes(state)) R.errors.push(where + '.rows[' + ri + ']：state 只能是 ' + ROW_STATES.join('/'));
      let st = ROW_STATES.includes(state) ? state : 'Default';
    if (st === 'Default' && node.striped !== false && ri % 2 === 1) st = 'Striped';
      const r = place(scroll, frame('H', 'Row ' + (ri + 1) + ' / ' + st), 'fill');
      R.counts.tableRows++;
      if (node.select) { const v = findVariant(T.checkbox, { Check: row.checked ? 'Checked' : 'Unchecked', State: st }); if (v) r.appendChild(inst(v)); }
      for (const c of cols) {
        let val = row[c.key];
        if (val === undefined || val === null || val === '') { R.warnings.push(where + '.rows[' + ri + ']：缺少「' + c.key + '」，以 - 顯示'); val = '-'; }
        const w = c.width || 'fill';
        let i = null;
        if (c.kind === 'status') {
          const tone = typeof val === 'object' ? cap(val.tone) : 'Neutral';
          if (!TONES.includes(tone)) R.errors.push(where + '.rows[' + ri + '].' + c.key + '：tone 只能是 ' + TONES.join('/'));
          const v = findVariant(T.status, { Tone: TONES.includes(tone) ? tone : 'Neutral', State: st }); if (!v) continue;
          i = inst(v); place(r, i, w); setProp(i, 'Value', typeof val === 'object' ? val.text : val);
        } else if (c.kind === 'badge' && val !== '-') {
          const v = findVariant(T.badge, { State: st }); if (!v) continue;
          i = inst(v); place(r, i, w);
          const b = i.findOne(n => n.type === 'INSTANCE' && n.name === 'Badge');
          const color = typeof val === 'object' ? val.color : null;
          if (color) {
            if (!REG.badges[color]) R.errors.push(where + '.rows[' + ri + '].' + c.key + '：badge color 只能是 ' + Object.keys(REG.badges).join(', '));
            else { const bc = await imp(REG.badges[color], 'Badge ' + color); if (bc && b) b.swapComponent(bc); }
          }
          if (b) await setNestedText(b, typeof val === 'object' ? val.text : val);
        } else {
          const s = String(typeof val === 'object' ? val.text : val);
          let type = { text: 'Text', number: 'Number', datetime: 'Datetime', badge: 'Text' }[c.kind];
          if (c.kind === 'profit') type = s === '-' ? 'Number' : (s.startsWith('-') ? 'Profit-' : 'Profit+');
          const v = findVariant(T.body, { Type: type, State: st }); if (!v) continue;
          i = inst(v); place(r, i, w); setProp(i, 'Value', s);
        }
        R.counts.tableCells++;
      }
      if (actCol) { const v = findVariant(T.action, { State: st }); if (v) actCol.appendChild(inst(v)); }
    }
    // Too wide for the visible area: rows keep their real width and the overflow is clipped
    // (flexible columns get a 120px minimum instead of being squashed). The action column stays visible.
    const minW = node.minColWidth || 120;   // 彈性欄最小寬度（欄數少的表格可在手機調小以免裁切）
    const need = cols.reduce((sum, c) => sum + (c.width || minW), 0) + (node.select ? 40 : 0);
    if (need > scroll.width) {
      const off = node.select ? 1 : 0;
      for (const row of scroll.children) {
        row.layoutSizingHorizontal = 'HUG';
        row.children.forEach((cell, idx) => { const c = cols[idx - off]; if (c && !c.width) { cell.resize(minW, cell.height); cell.layoutSizingHorizontal = 'FIXED'; } });
      }
      R.warnings.push(where + '：欄寬合計 ' + need + 'px 超過可視寬度 ' + Math.round(scroll.width) + 'px，超出部分裁切（操作欄固定在右側）');
    }
  }

  // Page lookup (menu tree)
  let current = null;
  if (spec.page) {
    const tree = (spec.shell && spec.shell.type === 'platform-backend') ? REG.platformNavTree : REG.navTree;
    for (const g of tree) for (const p of g.pages) if (p.id === spec.page) current = { group: g, page: p };
    if (!current) R.errors.push('未知的 page「' + spec.page + '」，可用：' + tree.map(g => g.pages.map(p => p.id).join(', ')).join(', '));
  }

  // v1.2.0：側欄改用 Core 具名選單元件（與交付稿相同），做法見 registry/v1.0/sidebar-navigation.md。
  async function selectChild(item, g, pg) {
    if (!g.child) return;
    const list = item.findOne(n => n.type === 'INSTANCE' && n.name === g.child);
    if (!list) { R.warnings.push('側欄：找不到「' + g.group + '」的子頁清單（' + g.child + '）'); return; }
    try { list.setProperties({ 'Property 1': pg.option || pg.label }); } catch (e) { R.errors.push('側欄：「' + g.group + '」沒有子頁「' + (pg.option || pg.label) + '」'); }
  }
  async function renderNamedSidebar(side, cur, shellType) {
    const S = REG.shells[shellType];
    if (shellType === 'system-backend') {
      const rootC = await imp(S.sideRoot, '側欄 navigate--開關--system-backend'); if (!rootC) return false;
      const root = inst(rootC); place(side, root, 'fill');
      if (cur && cur.group.variant) {
        const item = root.findAll(n => n.type === 'INSTANCE' && n.name === S.itemName).find(n => { const v = n.componentProperties['Property 1']; return v && v.value === cur.group.variant; });
        if (!item) { R.errors.push('側欄：找不到群組「' + cur.group.group + '」'); return true; }
        try { item.setProperties({ 'Property 1': cur.group.variant + ' - Select' }); } catch (e) { R.errors.push('側欄：群組「' + cur.group.group + '」無法展開'); return true; }
        await selectChild(item, cur.group, cur.page);
      }
      if (!cur) R.warnings.push('沒有指定 page，側邊選單全部收合');
      return true;
    }
    // platform-backend：框「navigate--平台後台」＝標題 Navigate ＋每個群組一個具名項目
    const sw = await imp(S.sideSwitch, '側欄 navigate--開關--merchant-backend');
    let set = null; try { set = await LIB.set(S.itemSet); } catch (e) { R.errors.push('無法匯入 navigate--list-item--merchant-backend（Library 未啟用或無權限）'); }
    if (!sw || !set) return false;
    const box = place(side, frame('V', 'navigate--平台後台', { gap: 4 }), 'fill');
    place(box, inst(sw), 'fill');
    for (const g of REG.platformNavTree.filter(x => x.menu !== false)) {
      const active = cur && cur.group === g;
      const v = set.children.find(c => c.name === 'Property 1=' + g.variant + (active ? ' - Select' : ''));
      if (!v) { R.errors.push('側欄：平台後台沒有群組「' + g.variant + '」'); continue; }
      const item = inst(v); place(box, item, 'fill');
      if (active) await selectChild(item, g, cur.page);
    }
    return true;
  }
  async function renderSidebarNav(side, cur) {
    const N = REG.nav;
    const pD = await imp(N.parentDefault, 'nav 父級'), pS = await imp(N.parentSelect, 'nav 父級選取');
    const cD = await imp(N.childDefault, 'nav 子級'), cS = await imp(N.childSelect, 'nav 子級選取');
    if (!pD || !pS || !cD || !cS) return;
    const nav = place(side, frame('V', 'Navigate'), 'fill');
    // Head: "Navigate" + collapse arrow
    const head = place(nav, frame('H', 'Head', { pad: 12, align: 'CENTER' }), 'fill');
    const hs = await LIB.st(N.headStyle).catch(() => null);
    await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
    const ht = figma.createText(); ht.fontName = { family: 'Inter', style: 'Bold' };
    if (hs) await ht.setTextStyleIdAsync(hs.id); else ht.fontSize = 12;
    ht.characters = 'Navigate'; ht.fills = [paint(await LIB.v(N.headColor))];
    place(head, ht, 'fill');
    const ha = await imp(N.headIcon, 'arrow_up'); if (ha) head.appendChild(inst(ha));
    // Items
    const list = place(nav, frame('V', 'Items', { gap: 4 }), 'fill');
    for (const g of REG.navTree.filter(x => x.menu !== false)) {
      const active = cur && cur.group === g;
      const ic = await imp(g.icon, 'icon ' + g.group);
      const wrap = active ? place(list, frame('V', g.group, { gap: 4 }), 'fill') : list;
      const p = inst(active ? pS : pD); place(wrap, p, 'fill');
      setProp(p, '標題', g.group); setProp(p, 'Show Right', true, true);
      if (ic) setProp(p, '標題Icon', ic.id, true);
      if (active) {
        const kids = place(wrap, frame('V', g.group + ' / pages', { gap: 4 }), 'fill');
        for (const pg of g.pages) { const c = inst(pg === cur.page ? cS : cD); place(kids, c, 'fill'); setProp(c, '子標題', pg.label); }
      }
    }
    if (!cur) R.warnings.push('沒有指定 page，側邊選單全部收合');
  }

  // Auto breadcrumb / card title from the menu tree
  const kids = (spec.children || []).slice().filter(n => !(D === 'mobile' && n.type === 'breadcrumb'));
  if (current) {
    // 有分頁籤時，麵包屑最後一層是目前的分頁籤（例：事件設置 > 事件管理列表 > 已上架事件）
    const findTabs = (n) => n && (n.type === 'tabs' ? n : (n.children || []).map(findTabs).find(Boolean));
    const tabs = (spec.children || []).map(findTabs).find(Boolean);
    const crumbs = [current.group.crumb || current.group.group, current.page.label];
    if (tabs && (tabs.items || []).length) { const it = tabs.items[tabs.selected || 0]; if (it) crumbs.push(typeof it === 'string' ? it : it.label); }
    if (D !== 'mobile' && !kids.some(n => n.type === 'breadcrumb')) kids.unshift({ type: 'breadcrumb', items: crumbs });
    for (const n of kids) if (n.type === 'card' && !n.title) n.title = current.page.label;
  }

  // ---------- Dialog (overlay + centered dialog on top of the screen) ----------
  const DLG_TONES = ['default', 'active', 'warning'];
  async function addDialog(root, dl, where) {
    const K = REG.dialog;
    const setCache = {};
    const impSet = async (key, what) => {
      if (setCache[key]) return setCache[key];
      try { setCache[key] = await LIB.set(key); return setCache[key]; }
      catch (e) { R.errors.push('無法匯入 ' + what + '（Library 未啟用或無權限）'); return null; }
    };
    const variant = (set, props) => set && set.children.find(ch => Object.entries(props).every(([k, v]) => ch.name.split(',').map(x => x.trim()).includes(k + '=' + v)));
    const W = D === 'mobile' ? 320 : 344;

    // Overlay (black 30%) covering the whole screen
    const ov = figma.createRectangle(); ov.name = 'overlay';
    root.appendChild(ov); ov.layoutPositioning = 'ABSOLUTE';
    ov.resize(root.width, root.height); ov.x = 0; ov.y = 0;
    ov.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
    try { ov.fills = [paint(await LIB.v(K.overlay))]; }
    catch (e) { ov.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.3 }]; }

    // Dialog shell
    const box = frame('V', '彈窗-' + (dl.title || 'Dialog'), { fill: 'bg', radius: 6 });
    root.appendChild(box); box.layoutPositioning = 'ABSOLUTE';
    box.resize(W, 100); box.primaryAxisSizingMode = 'AUTO'; box.counterAxisSizingMode = 'FIXED';
    try {
      const sv = await LIB.v(K.shadow);
      box.effects = [figma.variables.setBoundVariableForEffect({ type: 'DROP_SHADOW', color: { r: 0.376, g: 0.42, b: 0.5, a: 0.05 }, offset: { x: 0, y: 16 }, radius: 24, spread: 0, visible: true, blendMode: 'NORMAL' }, 'color', sv)];
    } catch (e) { }

    const hc = await imp(K.head, 'head--dialog');
    if (hc) {
      const h = inst(hc); place(box, h, 'fill');
      const tc = h.findOne(n => n.type === 'INSTANCE' && n.name === 'text cell--dialog');
      if (tc) setProp(tc, 'title', dl.title || '');
    }
    const content = place(box, frame('V', 'Content', { pad: 12, gap: 12, align: 'CENTER' }), 'fill');

    for (const [bi, b] of (dl.content || []).entries()) {
      const w2 = where + '.content[' + bi + ']/' + (b.type || '?');
      switch (b.type) {
        case 'hint': {           // 提示說明（驚嘆號＋文字）
          const set = await impSet(K.hintSet, 'alert-title--dialog'); const v = variant(set, { 'Property 1': 'Default' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'Text', b.text || ''); }
          break;
        }
        case 'field': {          // 欄位：名稱（左）＋值（右）
          const set = await impSet(K.fieldSet, 'content--dialog'); const v = variant(set, { 'Property 1': 'Default' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'item', b.label || ''); setProp(i, 'status', b.value == null ? '-' : String(b.value)); }
          break;
        }
        case 'title': {          // 區塊小標題（例：事件名稱）
          const set = await impSet(K.fieldSet, 'content--dialog'); const v = variant(set, { 'Property 1': 'title' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'item', b.text || ''); }
          break;
        }
        case 'options': {        // 選項清單（單選：selected 顯示勾選；danger 顯示紅字）
          const c = await imp(K.item, 'Item--dialog'); if (!c) break;
          let red = null;
          for (const [oi, o] of (b.items || []).entries()) {
            const it = typeof o === 'string' ? { label: o } : o;
            const i = inst(c); place(content, i, 'fill');
            setProp(i, 'item', it.label || '');
            setProp(i, 'Show Right Icon', b.selected === oi, true);
            if (it.danger) {
              if (!red) red = await LIB.v(K.danger);
              const t = i.findOne(n => n.type === 'TEXT'); if (t) t.fills = [paint(red)];
            }
          }
          break;
        }
        case 'radio': {          // 單選按鈕組
          const set = await impSet(K.radioSet, 'radio--dialog');
          for (const [oi, o] of (b.items || []).entries()) {
            const v = variant(set, { item: b.selected === oi ? 'on' : 'off' }); if (!v) continue;
            const i = inst(v); place(content, i, 'fill'); setProp(i, 'Text', String(o));
          }
          break;
        }
        case 'checkboxes': {     // 複選清單（有 label 時用有底色的群組樣式；最多 3 項，超過顯示捲軸）
          const set = await impSet(K.groupSet, 'item--group');
          const v = variant(set, { 'Property 1': b.label ? 'language' : 'merchant' }); if (!v) break;
          const i = inst(v); place(content, i, 'fill');
          if (b.label) { const t = i.findChild(n => n.type === 'TEXT'); if (t) await setNestedText(t, b.label); }
          const boxes = i.children.filter(n => n.type === 'INSTANCE' && n.name === 'item--checkbox--dialog');
          const items = b.items || [];
          boxes.forEach((bx, n) => { if (n < items.length) setProp(bx, 'item', String(items[n])); else bx.visible = false; });
          if (items.length > boxes.length) R.warnings.push(w2 + '：複選清單最多顯示 ' + boxes.length + ' 項（其餘以捲軸表示）');
          const sc = i.findChild(n => n.name === 'Scroll'); if (sc) sc.visible = items.length > boxes.length;
          break;
        }
        case 'input': {          // 輸入框（Core Input + Select；label 選填）
          const c = await imp(REG.comps.search, 'Input + Select'); if (!c) break;
          const i = inst(c); place(content, i, 'fill');
          for (const k of ['Show Required', 'Show Add Text Top', 'Show Add Text Bottom', 'Show Left Icon', 'Show Right Icon', 'Show Top Icon']) setProp(i, k, false, true);
          setProp(i, 'Show Top', !!b.label, true); if (b.label) setProp(i, 'Label Text', b.label);
          setProp(i, 'Text', b.value || b.placeholder || '');
          break;
        }
        case 'outcome': {        // 結果圖示＋訊息（成功／失敗）
          const set = await impSet(K.outcomeSet, 'outcome--dialog');
          const v = variant(set, { 'Property 1': b.result });
          if (!v) { R.errors.push(w2 + '：outcome 沒有「' + b.result + '」，可用：' + (set ? set.children.map(c => c.name.replace('Property 1=', '')).join('、') : '')); break; }
          place(content, inst(v));
          break;
        }
        case 'text': { await text(content, b.text || '', 'caption', 'fill'); break; }
        default: R.errors.push(w2 + '：未知的彈窗內容類型，可用：hint, title, field, options, radio, checkboxes, input, outcome, text');
      }
    }

    // Buttons: PC/Tablet hug & centered, Mobile split full width
    const btns = dl.buttons == null ? [{ label: '取消' }, { label: '確認', tone: 'active' }] : dl.buttons;
    if (btns.length) {
      const set = await impSet(K.buttonSet, 'secondary button--dialog');
      const g = place(content, frame('H', 'button--group', { align: 'CENTER' }), 'fill');
      g.itemSpacing = 10; g.primaryAxisAlignItems = 'CENTER';
      for (const bt of btns.slice(0, 2)) {
        const tone = bt.tone || 'default';
        if (!DLG_TONES.includes(tone)) R.errors.push(where + '.buttons：tone「' + tone + '」不存在，可用：default, active, warning');
        const v = variant(set, { type: DLG_TONES.includes(tone) ? tone : 'default', status: bt.disabled ? 'disable' : 'default' }); if (!v) continue;
        const i = inst(v); setProp(i, 'text', bt.label || '');
        if (D === 'mobile') { i.maxWidth = null; place(g, i, 'fill'); } else g.appendChild(i);   // 元件預設 maxWidth 72
      }
    }

    // Center over the screen
    box.x = Math.round((root.width - box.width) / 2); box.y = Math.round((root.height - box.height) / 2);
    box.constraints = { horizontal: 'CENTER', vertical: 'CENTER' };
  }

  // Dialog on top of an existing screen (selection): clone it, then add the dialog
  if (spec._base) {
    const root = spec._base.clone(); page.appendChild(root);
    root.name = spec.name || (spec._base.name + ' — 彈窗-' + ((spec.dialog && spec.dialog.title) || ''));
    R.frameIds.push(root.id); if (!R.frameId) R.frameId = root.id;
    await addDialog(root, spec.dialog, 'dialog');
    // Copies go in a row below the selected screens, each under its original
    root.x = spec._base.x; root.y = spec._rowY;
    const hit = () => page.children.find(n => n !== root && n.x < root.x + root.width && n.x + n.width > root.x && n.y < root.y + root.height && n.y + n.height > root.y);
    for (let g = 0, o; (o = hit()) && g < 100; g++) root.y = o.y + o.height + 100;
    return root;
  }

  // Root
  const shell = spec.shell || {};
  const width = D === 'pc' ? (shell.width || 1600) : DEVICES[D].width;
  const root = frame('V', spec.name || 'Screen', { fill: 'page' });
  page.appendChild(root);
  await applyModes(root);
  root.resize(width, 100); root.primaryAxisSizingMode = 'AUTO'; root.counterAxisSizingMode = 'FIXED';
  const anchor = anchorNode;
  let right = 0; for (const n of page.children) if (n !== root) right = Math.max(right, n.x + n.width);
  root.x = right ? right + 200 : 0; root.y = 0;
  R.frameIds.push(root.id); if (!R.frameId) R.frameId = root.id;

  let main = root, bodyRow = null;
  const SHELL = REG.shells[shell.type];
  if (SHELL) {
    const nav = await imp(REG.comps.navigate, 'navigate');
    if (nav) { const i = inst(nav); place(root, i, 'fill'); setProp(i, 'title', shell.appTitle || SHELL.appTitle); }
    if (D !== 'pc') {
      // Tablet/Mobile: no sidebar (menu lives behind the ☰ in the top bar)
      main = place(root, frame('V', 'Content', D === 'mobile' ? { pad: [16, 20, 16, 20], gap: 16 } : { pad: 32, gap: 8 }), 'fill');
    } else {
    const body = place(root, frame('H', 'Body'), 'fill'); bodyRow = body;
    const side = place(body, frame('V', 'Sidebar', { pad: 16, gap: 8, border: 'r' }), 300, 'fill');
    const ui = await imp(REG.comps.userInfo, 'user-information');
    if (ui) {
      const i = inst(ui); place(side, i, 'fill'); const u = Object.assign({}, SHELL.user, shell.user || {});
      // Core 已發布的版本沒有文字屬性：改寫內層文字（name／mail／帳號類別 佔位字一律換成範例資料）
      const map = { name: u.name, mail: u.mail, '帳號類別': u.role };
      const hasProps = Object.keys(i.componentProperties).some(k => /^(name|mail|帳號類別)#/.test(k));
      if (hasProps) { setProp(i, 'name', u.name, true); setProp(i, 'mail', u.mail, true); setProp(i, '帳號類別', u.role, true); }
      else for (const t of i.findAll(n => n.type === 'TEXT' && map[n.characters] !== undefined)) { try { await figma.loadFontAsync(t.fontName); t.characters = map[t.characters]; } catch (e) { R.warnings.push('使用者資訊卡文字無法改寫：' + t.characters); } }
    }
    if (!(await renderNamedSidebar(side, current, shell.type))) await renderSidebarNav(side, current);
    main = place(body, frame('V', 'Content', { pad: 32, gap: 8 }), 'fill');
    }
  } else if (shell.type) {
    R.errors.push('未知的 shell「' + shell.type + '」，可用：system-backend、platform-backend');
  }

  for (const [i, ch] of kids.entries()) { PROGRESS(DEVICES[D].label + '：' + ch.type); await render(ch, main, 'children[' + i + ']'); }

  if (SHELL) {
    const ft = await imp(D === 'mobile' ? REG.comps.footerMobile : REG.comps.footer, D === 'mobile' ? 'Footer--mobile' : 'Footer--pc');
    if (ft) { const i = inst(ft); place(root, i, 'fill'); i.fills = [paint(V.bg)]; setProp(i, 'content', shell.footer || '© 2025 XXX Ltd.', true); }
  }
  // Desktop screens share one height (default 900): the last card stretches so pagination sits at the bottom.
  const targetH = shell.height || (SHELL ? 900 : null);
  if (targetH && SHELL) {
    if (root.height <= targetH) {
      root.primaryAxisSizingMode = 'FIXED'; root.resize(root.width, targetH);
      if (bodyRow) bodyRow.layoutSizingVertical = 'FILL';
      main.layoutSizingVertical = 'FILL';
      const cards = main.children.filter(n => n.type === 'FRAME' && n.name === 'Card');
      const card = cards[cards.length - 1];
      if (card) {
        card.layoutSizingVertical = 'FILL';
        const cb = card.findChild(n => n.name === 'Card Body');
        if (cb) { cb.layoutSizingVertical = 'FILL'; for (const ch of cb.children) if (ch.type === 'FRAME' && cb.layoutMode === 'HORIZONTAL') ch.layoutSizingVertical = 'FILL'; }
      }
    } else R.warnings.push('畫面內容高度 ' + Math.round(root.height) + 'px 超過 ' + targetH + 'px，保留內容實際高度');
  }
  if (spec.dialog) await addDialog(root, spec.dialog, 'dialog');
  // Place next to the anchor (100px gap, top-aligned); move down until nothing overlaps.
  if (anchor) {
    root.x = anchor.x + anchor.width + 100; root.y = anchor.y;
    const hit = () => page.children.find(n => n !== root && n.x < root.x + root.width && n.x + n.width > root.x && n.y < root.y + root.height && n.y + n.height > root.y);
    for (let g = 0, o; (o = hit()) && g < 100; g++) root.y = o.y + o.height + 100;
  }
  return root;
}

// Build one screen spec for one or more devices, placed side by side (PC → Tablet → Mobile).
async function buildScreen(spec, targetPage) {
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [] };
  const page = targetPage || figma.currentPage;
  const devices = spec.devices && spec.devices.length ? spec.devices : ['pc'];
  for (const d of devices) if (!DEVICES[d]) R.errors.push('未知的 device「' + d + '」，可用：pc, tablet, mobile');
  const list = devices.filter(d => DEVICES[d]);
  // Anchor for the first screen: top-level node of the current selection
  let anchor = (() => {
    const sel = page.selection && page.selection[0];
    if (!sel) return null;
    let n = sel; while (n.parent && n.parent.type !== 'PAGE') n = n.parent;
    return n.parent && n.parent.type === 'PAGE' ? n : null;
  })();
  // Dialog-only JSON (no children): put the dialog over each selected screen (copies, originals untouched)
  if (spec.dialog && !(spec.children && spec.children.length)) {
    const tops = [];
    for (const sel of page.selection) { let n = sel; while (n.parent && n.parent.type !== 'PAGE') n = n.parent; if (n.type === 'FRAME' && !tops.includes(n)) tops.push(n); }
    if (!tops.length) { R.errors.push('只有 dialog 的 JSON 需要先選取要疊加彈窗的畫面（可多選 PC／Tablet／Mobile）'); return R; }
    const rowY = Math.max(...tops.map(t => t.y + t.height)) + 200;
    PROGRESS('載入彈窗元件…');
    for (const base of tops) {
      const d = base.width <= 400 ? 'mobile' : base.width <= 1000 ? 'tablet' : 'pc';
      await buildOne(Object.assign({}, spec, { _base: base, _rowY: rowY, name: spec.name ? spec.name + ' — ' + DEVICES[d].label : null }), page, d, null, R);
    }
    return R;
  }
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  for (const d of list) {
    PROGRESS(DEVICES[d].label + '：建立中');
    const s = Object.assign({}, spec, { name: (spec.name || 'Screen') + (list.length > 1 ? ' — ' + DEVICES[d].label : '') });
    const before = R.warnings.length;
    const root = await buildOne(s, page, d, anchor, R);
    // De-duplicate identical warnings produced by every device
    const seen = new Set(R.warnings.slice(0, before));
    R.warnings = R.warnings.slice(0, before).concat(R.warnings.slice(before).filter(w => !seen.has(w) && (seen.add(w), true)));
    anchor = root;
  }
  return R;
}

// Health check: verify every Library key the builder depends on can still be imported in this file.
async function checkRegistry() {
  const items = [];
  for (const [k, v] of Object.entries(REG.buttons)) items.push(['元件', k, 'c', v.key]);
  for (const [k, v] of Object.entries(REG.comps)) if (k !== 'sideNav') items.push(['元件', k, 'c', v]);
  items.push(['元件', '平台後台側欄標題', 'c', REG.shells['platform-backend'].sideSwitch]); items.push(['元件組', '平台後台側欄項目', 'set', REG.shells['platform-backend'].itemSet]); items.push(['元件', '系統後台側欄', 'c', REG.shells['system-backend'].sideRoot]);
  for (const [k, v] of Object.entries(REG.icons)) items.push(['圖示', k, 'c', v]);
  for (const [k, v] of Object.entries(REG.badges)) items.push(['Badge', k, 'c', v]);
  for (const k of ['parentDefault', 'parentSelect', 'childDefault', 'childSelect', 'headIcon']) items.push(['選單', k, 'c', REG.nav[k]]);
  for (const g of REG.navTree.filter(x => x.icon)) items.push(['選單圖示', g.group, 'c', g.icon]);
  for (const [k, v] of Object.entries(REG.vars)) items.push(['Variable', k, 'v', v]);
  for (const [k, v] of Object.entries(REG.styles)) items.push(['文字樣式', k, 's', v]);
  for (const [k, v] of Object.entries(REG.tabs)) items.push(['分頁籤／統計', k, 'set', v]);
  for (const [k, v] of Object.entries(REG.table)) items.push(['表格', v.name, 'set', v.key]);
  // All imports run in parallel (each has a 20 s timeout), with progress for the UI
  const failed = [], tableMissing = [];
  let done = 0;
  PROGRESS('檢查 0 / ' + items.length);
  await Promise.all(items.map(async ([cat, name, kind, key]) => {
    try {
      if (kind === 'c') await LIB.comp(key);
      else if (kind === 'v') await LIB.v(key);
      else if (kind === 'set') await LIB.set(key);
      else await LIB.st(key);
    } catch (e) {
      const why = /逾時/.test(String(e && e.message)) ? '（逾時，可再按一次檢查）' : '';
      (cat === '表格' ? tableMissing : failed).push((cat === '表格' ? name : cat + '：' + name) + why);
    }
    done++; if (done % 10 === 0) PROGRESS('檢查 ' + done + ' / ' + items.length);
  }));
  let headerOutdated = false;
  try {
    const hc = await LIB.comp(REG.comps.cardHeader);
    const h = hc.createInstance();
    headerOutdated = h.findAll(n => n.type === 'INSTANCE' && n.name === 'Primary Action Button').length < 2;
    h.remove();
  } catch (_) { }
  return { checked: items.length, failed, tableMissing, headerOutdated };
}
