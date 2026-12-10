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
    title: '00bc519fd59478e872a2e6477b96fdea53499114',   // Base/base-800
    muted: '67e7d8a9e5317de8e367272a3f55508e83550350',   // Base/base-500（儀表板說明文字、區塊副標）
    skeleton: '8c1f718dd252406df7fc8b7035208cd84f2bd8ca' // Base/base-100（載入骨架）
  },
  styles: {
    group: '10a52a77209f6d72b48a5d50d62653cfccbf7cd2',   // Semi Bold 600/11
    caption: '09b1fe229599d9fafabc2862fa1f4a47309c1c18', // Medium 500/10
    filterTitle: '8dd7566bd48b8084450aeec90313dab2d1b41fd3', // Semi Bold 600/12
    title: 'fc8922f4c34e36e77a7934c39650fa9e4ceb075e',       // Bold 700/12 (published)
    sectionTitle: 'a085b20fc341d539f1ef74260609a27333af47a5' // Semi Bold 600/14（儀表板區塊標題）
  },
  // v1.4.0：表格改用 Hub 儲存格（表頭 700/12、內容 600/12），取代 DataTable（10px）。
  hubTable: {
    header: '8cb8d47f1d515b5209d72928ebed583814f61786',   // [report-column-header]（類別=…）
    cell: 'ef5c107de52dc173f49cf75e463e945d9f1a390e'      // [report-identifier-and-value]（類型=名稱／數值／無數值…）
  },
  // v1.4.0：Light／Dark 成對生成。Dark 用 Color Mode 變數模式，設在畫面框上（不設在說明標籤上）。
  colorMode: { varKey: '7f53dfba97683f80f0543125f325db05480a5eb6', light: '3876:0', dark: '3876:1' },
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
    detailRowSet: '997d683af77a9ccca098338a84a5a553aa67e33a',  // Hub [detail-info-row]（位置=上/中/下，外框＋分隔線）
    detailContentSet: '2aae70e176b80b51c338abfea14694ea41eef38e', // Hub [detail-info-content]（類型／狀態）
    buttonSet: 'e8856fe5c9781bde620526041ff95b1e5696b275',     // secondary button--dialog（type × status）
    overlay: 'b614bc8b6afd8988290c86e77769d231cf1eda24',       // Black/black-alpha-30
    overlayDark: 'a771aea95afb11f5b90f8f5217e1a24e45559511',   // Black/black-alpha-60（Dark 遮罩，比 Light 深）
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
// v1.4.0：Hub 指紋索引（換成 Hub 用的那份，存在 clientStorage）也拿來解析 component.ref／hub
let HUB_INDEX_CACHE = null;
async function hubIndex() {
  if (HUB_INDEX_CACHE) return HUB_INDEX_CACHE;
  let idx = null;
  try { idx = await figma.clientStorage.getAsync('bdhm-hub-swap-index'); } catch (_) { idx = null; }
  HUB_INDEX_CACHE = idx && Array.isArray(idx.sets) ? idx.sets : [];
  return HUB_INDEX_CACHE;
}
async function preloadLibrary() {
  const jobs = [];
  const add = (f, k) => { if (k) jobs.push(f(k).catch(() => null)); };
  Object.values(REG.vars).forEach(k => add(LIB.v, k));
  Object.values(REG.styles).forEach(k => add(LIB.st, k));
  Object.values(REG.table).forEach(e => add(LIB.set, e.key));
  Object.values(REG.tabs).forEach(k => add(LIB.set, k));
  Object.values(REG.hubTable).forEach(k => add(LIB.set, k));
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
  const STYLE_FALLBACK = { group: ['Semi Bold 600/11', 'Semi Bold', 11], caption: ['Medium 500/10', 'Medium', 10], filterTitle: ['Semi Bold 600/12', 'Semi Bold', 12], title: ['Bold 700/12', 'Bold', 12], sectionTitle: ['Semi Bold 600/14', 'Semi Bold', 14] };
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
    if (style === 'sectionTitle') t.fontSize = 14;
    if (ST[style] && ST[style].id) await t.setTextStyleIdAsync(ST[style].id);
    else if (ST[style] && ST[style].fallback) { t.fontName = { family: 'Inter', style: ST[style].fallback[1] }; t.fontSize = ST[style].fallback[2]; }
    t.characters = String(value); t.fills = [paint(V[color || 'text'])];
    place(parent, t, w);
    return t;
  };

  // v1.4.0：component.ref／hub 解析（見 render 的 component）
  async function resolveRef(node, where) {
    const idx = await hubIndex();
    const importEntry = async (e) => {
      if (!e || !e.key) return null;
      try { return await LIB.set(e.key); } catch (_) { try { return await LIB.comp(e.key); } catch (__) { return null; } }
    };
    if (node.hub) {
      const e = idx.find(x => x.canonicalId === node.hub);
      const c = await importEntry(e);
      if (c) { R.counts.hub = (R.counts.hub || 0) + 1; return c; }
      if (!node.ref) { R.errors.push(where + '：Hub 指紋索引裡找不到「' + node.hub + '」或無法匯入（請在 Hub 檔把該頁加入指紋索引，並確認已發布）'); return null; }
    }
    const ref = String(node.ref || '');
    const base = ref.replace(/（候選）|\(候選\)|（區域元件[^）]*）/g, '').trim();
    if (base && !/區域元件/.test(ref)) {
      const hits = idx.filter(x => x.canonicalId === base || x.canonicalId.endsWith('-' + base));
      if (hits.length === 1) {
        const c = await importEntry(hits[0]);
        if (c) { R.counts.hub = (R.counts.hub || 0) + 1; return c; }
      } else if (hits.length > 1) R.warnings.push(where + '：「' + ref + '」對到多個 Hub 元件（' + hits.map(h => h.canonicalId).join('、') + '），改用 hub 欄位指定 canonicalId');
    }
    const isMaster = n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET'));
    const find = (name) => { const f = n => isMaster(n) && n.name === name; return page.findOne(f) || (figma.currentPage !== page ? figma.currentPage.findOne(f) : null); };
    let c = find(ref);
    if (!c) { c = find('_封存/' + ref); if (c) R.warnings.push(where + '：「' + ref + '」只找到已封存的本地元件，已暫用；建議改用 Hub 元件（hub 欄位）'); }
    if (!c) R.errors.push(where + '：找不到元件「' + ref + '」：Hub 指紋索引沒有對應元件，目前頁也沒有同名的候選元件');
    return c;
  }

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
        const f = place(parent, frame(node.type === 'row' && !stacked ? 'H' : 'V', node.name || node.type, { pad: dv(node.pad), gap: dv(node.gap) != null ? dv(node.gap) : (stacked ? 16 : undefined), fill: node.fill, border: node.border, radius: node.radius }), node.width || 'fill');
        if (node.height === 'fill') { try { f.layoutSizingVertical = 'FILL'; } catch (_) {} }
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
        // v1.4.0：開頭的「區塊標題＋說明」合成一組（間距 2），和交付稿的區塊標題一致
        const kidsB = (node.children || []).slice();
        let lead = 0;
        while (lead < kidsB.length && kidsB[lead].type === 'text' && (lead === 0 ? kidsB[lead].style === 'section-title' : kidsB[lead].style === 'caption')) lead++;
        if (lead) {
          const head = place(f, frame('V', '區塊標題', { gap: 2 }), 'fill');
          for (let i = 0; i < lead; i++) await render(kidsB[i], head, where + '[' + i + ']');
        }
        for (let i = lead; i < kidsB.length; i++) await render(kidsB[i], f, where + '[' + i + ']');
        break;
      }
      case 'component': {      // 引用元件：key（Library componentKey／componentSetKey）或 ref（本檔元件名稱，如候選元件）
        let c = null;
        if (node.key) {
          try { c = await LIB.set(node.key); } catch (e) { try { c = await LIB.comp(node.key); } catch (e2) { c = null; } }
          if (!c) { R.errors.push(where + '：無法匯入元件 key ' + node.key + '（未發布或 Library 未啟用）'); break; }
        } else if (node.nodeId) {
          // v1.4.5：同檔案的元件（任何 Page），例：交付稿自己的本地元件「搜尋篩選--請輸入使用者名稱或帳號」
          const n = await figma.getNodeByIdAsync(node.nodeId);
          c = n && (n.type === 'COMPONENT' && n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent : n);
          if (!c || (c.type !== 'COMPONENT' && c.type !== 'COMPONENT_SET')) { R.errors.push(where + '：nodeId ' + node.nodeId + ' 不是這個檔案的元件'); break; }
          if (n.type === 'COMPONENT' && n.parent.type === 'COMPONENT_SET' && !node.variant) node = Object.assign({}, node, { variant: Object.fromEntries(n.name.split(',').map(x => x.split('=').map(y => y.trim()))) });
        } else if (node.ref || node.hub) {
          // v1.4.0：ref／hub 解析順序
          //  1. hub: '<canonicalId>' → Hub 指紋索引裡的 key（在 Hub 檔建過索引就讀得到）
          //  2. ref 的候選元件已收錄進 Hub（例：overview-kpi-card（候選）→ platform-overview-kpi-card）→ 用 Hub
          //  3. 同頁的本地元件（名稱完全相同）
          //  4. 已封存的本地元件（_封存/<名稱>），會列警告
          c = await resolveRef(node, where);
          if (!c) break;
        } else { R.errors.push(where + '：component 需要 key、hub、ref 或 nodeId'); break; }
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
        // v1.4.3：直向容器裡元件比可用寬度還寬時（例：手機的「更新失敗，目前顯示…」），改滿版並讓文字換行，不要超出卡片內距
        if (parent.layoutMode === 'VERTICAL' && node.width == null) {
          const inner = parent.width - (parent.paddingLeft || 0) - (parent.paddingRight || 0);
          if (i.width > inner + 0.5) {
            i.layoutSizingHorizontal = 'FILL';
            for (const t of i.findAll(x => x.type === 'TEXT' && x.textAutoResize === 'WIDTH_AND_HEIGHT')) {
              try { if (t.parent.layoutMode && t.parent.layoutMode !== 'NONE') t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; } catch (_) {}
            }
          }
        }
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
        // v1.4.0：儀表板卡片（直向、內含 block）內距與間距 PC／平板 20、手機 16；也可用 card.pad／gap 指定
        const dash = node.direction === 'column' && kidsC.some(ch => ch.type === 'block');
        const dvC = v => (v && typeof v === 'object' && !Array.isArray(v)) ? (v[D] !== undefined ? v[D] : v.pc) : v;
        const bodyPad = node.pad != null ? dvC(node.pad) : (dash ? (D === 'mobile' ? 16 : 20) : undefined);
        const bodyGap = node.gap != null ? dvC(node.gap) : (dash ? (D === 'mobile' ? 16 : 20) : undefined);
        const body = place(card, frame(node.direction === 'column' || stacked ? 'V' : 'H', 'Card Body', { pad: bodyPad, gap: bodyGap }), 'fill');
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
        // v1.4.0：放在橫向列裡（例：統計日期＋更新時間）預設 240 寬，手機改滿版
        const i = inst(c); place(parent, i, node.width || (parent.layoutMode === 'HORIZONTAL' && D !== 'mobile' ? 240 : 'fill'));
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
        // v1.4.0：style＝section-title（儀表板區塊標題 600/14，base-800）、caption（說明 500/10，base-500）、group
        const st = { group: 'group', 'section-title': 'sectionTitle', caption: 'caption' }[node.style] || 'caption';
        const color = node.style === 'section-title' ? 'title' : node.style === 'caption' ? 'muted' : 'text';
        const t = await text(parent, node.text || '', st, parent.layoutMode === 'VERTICAL' ? 'fill' : undefined, color);
        if (t.layoutSizingHorizontal === 'FILL') t.textAutoResize = 'HEIGHT';
        break;
      }
      case 'table': await renderTable(node, parent, where); break;
      case 'cardtable': await renderCardTable(node, parent, where); break;
      case 'pagination': {
        if (!node._inTable && /card|block|main/.test(path)) R.warnings.push(where + '：pagination 應放在根 children、card 之後（放在卡片內會緊貼表格）');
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
      case 'empty': {          // v1.4.0：空狀態（rules「內容不足時撐滿、空狀態置中」）：撐滿剩餘高度，文字水平垂直置中
        const f = place(parent, frame('V', node.name || '空狀態', { gap: 8 }), 'fill', 'fill');
        f.primaryAxisAlignItems = 'CENTER'; f.counterAxisAlignItems = 'CENTER'; f.minHeight = node.minHeight || 240;
        await text(f, node.text || '目前沒有資料', 'caption', undefined, 'muted');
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

  // ---------- v1.4.0：Hub 表格（表頭 report-column-header 700/12、內容 report-identifier-and-value 600/12） ----------
  // 規則（rules v1.0.8「表格字級與列高」、SPEC §8-2）：
  //  - 表頭：類別＝欄名的 variant；沒有對應值時用同一對齊方式的 variant 覆寫文字，並列為「共用層代用」。
  //  - 金額：類型＝數值，「58,188.00」拆成 數值 58,188＋數值2 00；筆數：數值且 Show 小數後四位＝false；空值：無數值（-）。
  //  - 表格區開 clip；PC／平板欄寬平分（FILL），手機依內容量欄寬、放得下時補滿可視寬度，放不下就裁切成橫向捲動。
  //  - 超過 pageSize（預設 10）筆：只顯示第一頁，表格下方加 Core 分頁（rules v1.0.6 預設做法）。
  //  - loading：表頭保留，資料列換成骨架；emptyRow：保留表頭，一列「-」。
  const HUB_HEADER_RIGHT_FALLBACK = '投分', HUB_HEADER_LEFT_FALLBACK = '商戶';
  function splitAmount(v) {
    const t = String(v).trim();
    const m = /^([+-]?)([\d,]+)(?:\.(\d+))?$/.exec(t);
    if (!m) return null;
    return { sign: m[1], int: m[2], dec: m[3] };
  }
  async function renderHubTable(node, parent, where) {
    const hset = await LIB.set(REG.hubTable.header).catch(() => null);
    const cset = await LIB.set(REG.hubTable.cell).catch(() => null);
    if (!hset || !cset) { R.errors.push(where + '：無法匯入 Hub 表格元件（report-column-header／report-identifier-and-value），請確認此檔案已啟用 Core Components Hub Library'); return; }
    const cols = node.columns || [];
    if (!cols.length) { R.errors.push(where + '：表格沒有 columns'); return; }
    const pageSize = node.pageSize || 10;
    let rows = node.rows || [];
    const total = node.total || rows.length;
    if (rows.length > pageSize) rows = rows.slice(0, pageSize);
    if (!rows.length && node.emptyRow) rows = [Object.fromEntries(cols.map(c => [c.key, '-']))];
    if (!rows.length && !node.loading) R.warnings.push(where + '：表格沒有資料列（空狀態請用 emptyRow: true 保留表頭並顯示「-」）');
    const tbl = place(parent, frame('V', node.name || '表格'), 'fill'); tbl.clipsContent = true;
    const right = c => c.kind === 'number' || c.kind === 'profit';
    const headerVariant = (c) => {
      const exact = hset.children.find(v => v.name === '類別=' + (c.title || ''));
      if (exact) return { v: exact, override: false };
      const fb = right(c) ? HUB_HEADER_RIGHT_FALLBACK : HUB_HEADER_LEFT_FALLBACK;
      return { v: hset.children.find(v => v.name === '類別=' + fb), override: true };
    };
    const hr = place(tbl, frame('H', '表頭'), 'fill'); hr.clipsContent = true;
    const headCells = [];
    for (const c of cols) {
      const { v, override } = headerVariant(c); if (!v) { R.errors.push(where + '：report-column-header 沒有可用的 variant'); return; }
      const i = inst(v); hr.appendChild(i); i.layoutSizingHorizontal = 'HUG';
      if (override) {
        const t = i.findOne(n => n.type === 'TEXT'); if (t) await setNestedText(t, c.title || '');
        R.warnings.push('共用層代用：表頭「' + (c.title || '') + '」沒有專屬 variant，用「類別=' + (right(c) ? HUB_HEADER_RIGHT_FALLBACK : HUB_HEADER_LEFT_FALLBACK) + '」覆寫文字（' + where + '）');
      }
      headCells.push(i);
    }
    const cellFor = async (c, raw) => {
      const val = raw === undefined || raw === null || raw === '' ? '-' : (typeof raw === 'object' ? raw.text : raw);
      const pickV = (name) => cset.children.find(v => v.name === '類型=' + name);
      const missing = { createInstance: () => { throw new Error('report-identifier-and-value 沒有 variant'); } };
      const pick = (name) => { const v = pickV(name); if (!v) R.errors.push(where + '：report-identifier-and-value 沒有「類型=' + name + '」'); return v || missing; };
      let i;
      if (c.kind === 'number' || c.kind === 'profit') {
        const a = val === '-' ? null : splitAmount(val);
        if (!a) { i = inst(pick(c.kind === 'profit' ? '無盈虧' : '無數值')); return i; }
        if (c.kind === 'profit' && (a.sign === '+' || a.sign === '-')) {
          i = inst(pick(a.sign === '+' ? '盈虧-正' : '盈虧-負'));
          setProp(i, a.sign === '+' ? '正數' : '負數', a.int, true);
        } else {
          i = inst(pick('數值'));
          setProp(i, '數值', a.int, true);
        }
        setProp(i, 'Show 小數後四位', a.dec != null, true);
        if (a.dec != null) setProp(i, '數值2', a.dec, true);
        return i;
      }
      if (c.kind === 'datetime' && val !== '-') {
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(val));
        if (m) {
          i = inst(pick('時間'));
          [['年', m[1]], ['月', m[2]], ['日', m[3]], ['時', m[4] || '00'], ['分', m[5] || '00'], ['秒', m[6] || '00']].forEach(([k, v]) => setProp(i, k, v, true));
          return i;
        }
      }
      if (val === '-') return inst(pick('無名稱'));
      i = inst(pick('名稱')); setProp(i, '名稱', String(val), true);
      return i;
    };
    const bodyRows = [];
    if (node.loading && node.skeleton) {
      // v1.4.2：表頭照常，資料列換成指定的骨架元件（例：platform-overview-table-skeleton）
      await render(Object.assign({ width: 'fill' }, node.skeleton), tbl, where + '/skeleton');
    } else if (node.loading) {
      // 骨架：3 列，每格一條 base-100 圓角條，寬度隨欄位填滿
      for (let r = 0; r < 3; r++) {
        const row = place(tbl, frame('H', '骨架列', { pad: [12, 8, 12, 8], gap: 16 }), 'fill');
        for (const c of cols) { const bar = figma.createRectangle(); bar.name = 'skeleton'; bar.resize(60, 16); bar.cornerRadius = 4; bar.fills = [paint(V.skeleton)]; place(row, bar, 'fill'); }
      }
    } else {
      for (const [ri, row] of rows.entries()) {
        const rf = place(tbl, frame('H', '列'), 'fill'); rf.clipsContent = true;
        const cells = [];
        for (const c of cols) { const i = await cellFor(c, row[c.key]); if (!i) continue; rf.appendChild(i); i.layoutSizingHorizontal = 'HUG'; cells.push(i); R.counts.tableCells++; }
        bodyRows.push({ rf, cells }); R.counts.tableRows++;
      }
    }
    // 欄寬：先依內容量（HUG），再決定 FILL（PC／平板）或固定寬（手機）
    // 欄寬需求＝可見文字的實際字寬＋左右內距＋間距。儲存格裡的文字圖層常是固定寬（例：名稱 73），
    // 不能直接用儲存格 HUG 寬，所以用一個暫時文字量字寬（v1.4.3）。
    const measure = async (t) => {
      if (t.fontName === figma.mixed || t.textAutoResize === 'WIDTH_AND_HEIGHT') return t.width;
      try { await figma.loadFontAsync(t.fontName); const m = figma.createText(); m.fontName = t.fontName; m.fontSize = t.fontSize; if (t.letterSpacing !== figma.mixed) m.letterSpacing = t.letterSpacing; m.characters = t.characters; const w = m.width; m.remove(); return w; } catch (_) { return t.width; }
    };
    // 依 auto layout 結構遞迴計算：橫向＝內距＋子層合計＋間距；直向＝內距＋最寬子層；文字＝實際字寬
    const need = async (n) => {
      if (n.type === 'TEXT') return n.characters ? await measure(n) : 0;
      if (!n.children || !n.layoutMode || n.layoutMode === 'NONE') return n.width;
      const kids = n.children.filter(c => c.visible && c.layoutPositioning !== 'ABSOLUTE');
      const ws = []; for (const c of kids) ws.push(await need(c));
      const pad = (n.paddingLeft || 0) + (n.paddingRight || 0);
      return n.layoutMode === 'HORIZONTAL' ? pad + ws.reduce((a, b) => a + b, 0) + Math.max(0, kids.length - 1) * (n.itemSpacing || 0) : pad + Math.max(0, ...ws);
    };
    const natural = [];
    for (const [k] of cols.entries()) {
      let m = await need(headCells[k]);
      for (const r of bodyRows) if (r.cells[k]) m = Math.max(m, await need(r.cells[k]));
      natural.push(Math.max(node.minColWidth || 72, Math.ceil(m)));
    }
    const avail = tbl.width;
    const sum = natural.reduce((a, b) => a + b, 0);
    const setW = (i, w) => { i.resize(w, i.height); i.layoutSizingHorizontal = 'FIXED'; };
    if (D !== 'mobile' && sum <= avail) {
      headCells.forEach(i => { i.layoutSizingHorizontal = 'FILL'; });
      bodyRows.forEach(r => r.cells.forEach(i => { i.layoutSizingHorizontal = 'FILL'; }));
    } else {
      // 放得下時，多出的寬度只分給數值欄（依需求比例），文字欄維持需求寬（對照 MCP 版 72／104／76）
      const widths = natural.slice();
      if (sum < avail) {
        const grow = cols.map((c, k) => (right(c) ? k : -1)).filter(k => k >= 0);
        const idx = grow.length ? grow : cols.map((_, k) => k);
        const base = idx.reduce((a, k) => a + natural[k], 0);
        let extra = avail - sum;
        idx.forEach((k, j) => { const add = j === idx.length - 1 ? extra : Math.floor((avail - sum) * natural[k] / base); widths[k] += add; extra -= add; });
      }
      headCells.forEach((i, k) => setW(i, widths[k]));
      bodyRows.forEach(r => r.cells.forEach((i, k) => setW(i, widths[k])));
      if (sum > avail) {
        hr.layoutSizingHorizontal = 'HUG'; bodyRows.forEach(r => { r.rf.layoutSizingHorizontal = 'HUG'; });
        R.warnings.push(where + '：欄寬合計 ' + sum + 'px 超過可視寬度 ' + Math.round(avail) + 'px，表格區裁切成橫向捲動');
      } else { hr.layoutSizingHorizontal = 'HUG'; bodyRows.forEach(r => { r.rf.layoutSizingHorizontal = 'HUG'; }); }
    }
    headCells.forEach(i => { i.resize(i.width, 40); i.layoutSizingVertical = 'FIXED'; });
    if ((node.rows || []).length > pageSize) {
      await render({ type: 'pagination', summary: '顯示第 1－' + pageSize + ' 筆，共 ' + total + ' 筆', _inTable: true }, parent, where + '/pagination');
    }
  }

  async function renderTable(node, parent, where) {
    // v1.4.0：預設用 Hub 儲存格；欄位有 status／badge、或指定 source: 'datatable' 時才走舊的 DataTable（10px）
    const legacy = node.source === 'datatable' || (node.columns || []).some(c => c.kind === 'status' || c.kind === 'badge') || node.select || node.actions;
    if (!legacy) return renderHubTable(node, parent, where);
    R.warnings.push(where + '：表格含狀態／標籤欄、勾選或操作欄，仍使用 DataTable（10px）；表格字級規則要求 12px，請改用對應的 Hub 表格元件');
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
  // 彈窗擺法（SPEC §4）：水平置中；垂直置中於 min(畫面高, 1000)（Mobile 800）；彈窗比畫面高時畫面改固定高（彈窗高＋80）
  function centerDialog(root, box) {
    if (box.height > root.height) {   // v1.4.10：只有彈窗比畫面高時才加高（原本 +80 的判斷讓 652 高的彈窗把 700 的平板畫面撐成 732）
      root.primaryAxisSizingMode = 'FIXED'; root.resize(root.width, box.height + 80);
      const ov = root.findChild(n => n.name === 'overlay'); if (ov) ov.resize(root.width, root.height);
    }
    const frameH = Math.min(root.height, D === 'mobile' ? 800 : 1000);
    box.x = Math.round((root.width - box.width) / 2); box.y = Math.max(0, Math.round((frameH - box.height) / 2));
    box.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
  }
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

    // v1.4.0：dialog.node＝現成的彈窗元件（例：系統角色權限概況（候選）），直接放上去置中
    if (dl.node) {
      const before = root.children.length;
      await render(dl.node, root, where + '.node');
      const added = root.children.slice(before);
      const hv = dl.node.height && (typeof dl.node.height === 'object' ? dl.node.height[D] : dl.node.height);
      for (const n of added) {
        n.layoutPositioning = 'ABSOLUTE';
        // v1.4.8：彈窗內容很長時（例：權限概況），依畫面固定高度，內部捲動
        if (typeof hv === 'number') { try { n.resize(n.width, hv); n.layoutSizingVertical = 'FIXED'; } catch (_) {} }
        centerDialog(root, n);
      }
      return;
    }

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
        case 'details': {        // v1.5.5：詳細資訊（Hub detail-info-row：有外框與分隔線，同帳號詳細資訊）
          const set = await impSet(K.detailRowSet, 'detail-info-row（Hub）'); if (!set) break;
          const items = b.items || [];
          if (!items.length) { R.errors.push(w2 + '：details 需要 items'); break; }
          const grp = place(content, frame('V', '詳細資訊', { gap: 0 }), 'fill');
          const KIND = { text: { '類型': '文字' }, number: { '類型': '數值' }, datetime: { '類型': '時間' }, 'profit+': { '類型': '盈虧-正' }, 'profit-': { '類型': '盈虧-負' }, yes: { '類型': 'Yes' }, no: { '類型': 'No' }, enabled: { '類型': '帳號狀態', '狀態': '已啟用' }, disabled: { '類型': '帳號狀態', '狀態': '已停用' } };
          for (const [ii, it] of items.entries()) {
            const pos = items.length === 1 ? '中' : ii === 0 ? '上' : ii === items.length - 1 ? '下' : '中';
            const v = variant(set, { '位置': pos }); if (!v) { R.errors.push(w2 + '：detail-info-row 沒有 位置=' + pos); break; }
            const r = inst(v); place(grp, r, 'fill'); R.counts.hub++;
            const lt = r.findOne(n => n.type === 'TEXT' && n.name === '標題') || r.findOne(n => n.type === 'TEXT');
            if (lt) await setNestedText(lt, it.label || '');
            const ci = r.findOne(n => n.type === 'INSTANCE' && /detail-info-content/.test(n.name));
            if (!ci) continue;
            const kind = it.kind || 'text';
            if (!KIND[kind]) R.errors.push(w2 + '.items[' + ii + ']：kind「' + kind + '」不存在，可用：' + Object.keys(KIND).join(', '));
            else if (kind !== 'text') { try { ci.setProperties(KIND[kind]); } catch (e) { R.warnings.push(w2 + '.items[' + ii + ']：無法切換成 ' + JSON.stringify(KIND[kind])); } }
            const val = it.value == null || it.value === '' ? '-' : String(it.value);
            const vis = (n) => { let q = n; while (q && q !== ci) { if (q.visible === false) return false; q = q.parent; } return true; };
            const texts = ci.findAll(n => n.type === 'TEXT').filter(vis);
            const setT = async (t, v) => { await loadTextFonts(t); t.characters = v; };
            if (/^(enabled|disabled|yes|no)$/.test(kind)) { /* variant 自帶文字 */ }
            else if (kind === 'datetime') {
              // v1.5.6：時間類型拆成 YYYY - MM - DD 00 : 00 : 00 多個圖層
              const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(val);
              if (!m) { R.warnings.push(w2 + '.items[' + ii + ']：時間格式要 YYYY-MM-DD HH:mm:ss，收到「' + val + '」'); if (texts[0]) await setT(texts[0], val); }
              else {
                const parts = [m[4] || '00', m[5] || '00', m[6] || '00']; let pi = 0;
                for (const t of texts) {
                  if (t.name === 'YYYY') await setT(t, m[1]); else if (t.name === 'MM') await setT(t, m[2]); else if (t.name === 'DD') await setT(t, m[3]);
                  else if (t.name === '00' && pi < 3) await setT(t, parts[pi++]);
                }
              }
            } else if (/^(number|profit\+|profit-)$/.test(kind)) {
              // 數值類型：數值（整數）＋「.」＋數值2（小數）；沒有小數就隱藏小數點與小數
              const mm = /^[+-]?([\d,]+)(?:\.(\d+))?$/.exec(val.trim());
              const ti = texts.find(t => t.name === '數值'), td = texts.find(t => t.name === '數值2'), dot = texts.find(t => t.name === '.');
              if (!mm || !ti) { if (ti || texts[0]) await setT(ti || texts[0], val); }
              else { await setT(ti, mm[1]); if (mm[2] && td) await setT(td, mm[2]); else { if (td) td.visible = false; if (dot) dot.visible = false; } }
            } else { const vt = texts[0]; if (vt) await setT(vt, val); }
          }
          break;
        }
        case 'text': { await text(content, b.text || '', 'caption', 'fill'); break; }
        default: R.errors.push(w2 + '：未知的彈窗內容類型，可用：hint, title, field, details, options, radio, checkboxes, input, outcome, text');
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

    centerDialog(root, box);
  }

  // Dialog on top of an existing screen (selection): clone it, then add the dialog
  // v1.4.0：從模板生成的 ops 會借用這裡的 render（insert／nav／dialog），在既有畫面上局部修改
  if (spec._edit) return applyEdit(spec._edit);
  async function applyEdit(E) {
    if (E.kind === 'insert') {
      const P = E.parent; const before = P.children.length;
      await render(E.node, P, 'insert');
      const added = P.children.slice(before);
      if (E.index != null) added.forEach((n, k) => P.insertChild(E.index + k, n));
      return added;
    }
    if (E.kind === 'dialog') { await addDialog(E.root, E.dialog, 'dialog'); return E.root; }
    if (E.kind === 'nav') {
      const root = E.root;
      if (!current) return null;
      // 側欄：保留使用者資訊卡，其餘選單重建
      const side = root.findOne(n => n.type === 'FRAME' && n.name === 'Sidebar');
      if (side) {
        // 保留原本選單項目的尺寸設定（手做稿多為 HUG），重建後套回同名項目
        const keepSz = {}; for (const ch of side.children) if (!/user-information/.test(ch.name)) keepSz[ch.name] = [ch.layoutSizingHorizontal, ch.layoutSizingVertical];
        for (const ch of side.children.slice()) if (!/user-information/.test(ch.name)) ch.remove();
        E._keepSz = keepSz;
        if (!(await renderNamedSidebar(side, current, (spec.shell || {}).type || E.shellType))) await renderSidebarNav(side, current);
        for (const ch of side.children) { const k = E._keepSz[ch.name]; if (k) { try { ch.layoutSizingHorizontal = k[0]; ch.layoutSizingVertical = k[1]; } catch (_) {} } }
      } else if (D === 'pc') R.warnings.push('nav：畫面裡找不到名稱為「Sidebar」的側欄框，側欄未更新');
      // 麵包屑：換成新的（Mobile 沒有）
      const old = root.findOne(n => n.type === 'INSTANCE' && /^Breadcrumb/.test(n.name));
      if (old && D !== 'mobile') {
        const P = old.parent, idx = P.children.indexOf(old);
        const before = P.children.length;
        await render({ type: 'breadcrumb', items: [current.group.crumb || current.group.group, current.page.label] }, P, 'nav');
        const nb = P.children.slice(before)[0];
        if (nb) { P.insertChild(idx, nb); if (old.layoutPositioning === 'ABSOLUTE') { nb.layoutPositioning = 'ABSOLUTE'; nb.x = old.x; nb.y = old.y; } old.remove(); }
      }
      return root;
    }
    return null;
  }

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

// ===== v1.4.0：多狀態 × 多裝置 × Light／Dark，依畫布排版指南排成整組 Section =====
// canvas-layout-guidelines：裝置 Section 內距 100、Light--PC → Tablet → Mobile 間距 36、Light 與 Dark 之間 128；
// Section 內每張畫面上方是情境標籤（92 高、Semi Bold 18、base-800），畫面之間 36、超過欄數自動換行。
const BATCH_COLS = { pc: 2, tablet: 4, mobile: 7 };
function todayStamp() { const d = new Date(); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0'); }
function pageLabelOf(spec) {
  const tree = (spec.shell && spec.shell.type === 'platform-backend') ? REG.platformNavTree : REG.navTree;
  for (const g of tree) for (const p of g.pages) if (p.id === spec.page) return p.label;
  return spec.page || '';
}
function stateLabelOf(spec, d) {
  if (spec.labelShort && spec.labelShort[d]) return spec.labelShort[d];
  if (spec.label) return spec.label;
  const parts = String(spec.name || '').split(/\s+—\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : (spec.name || '畫面');
}
async function setColorMode(node, mode, R) {
  try {
    const v = await LIB.v(REG.colorMode.varKey);
    const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
    node.setExplicitVariableModeForCollection(col, mode === 'dark' ? REG.colorMode.dark : REG.colorMode.light);
  } catch (e) { R.errors.push('無法套用 Color Mode「' + mode + '」（請確認 Core 變數可用）'); }
}
async function darkenOverlays(root, R) {
  const ovs = root.findAll(n => n.type === 'RECTANGLE' && n.name === 'overlay');
  if (!ovs.length) return;
  try {
    const v = await LIB.v(REG.dialog.overlayDark);
    for (const o of ovs) o.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)];
  } catch (e) { R.errors.push('無法匯入 Black/black-alpha-60（Dark 遮罩）'); }
}
async function labelFrame(text, width) {
  await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  const f = figma.createFrame(); f.name = '說明標籤'; f.layoutMode = 'HORIZONTAL'; f.fills = [];
  f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(width, 92);
  f.primaryAxisAlignItems = 'CENTER'; f.counterAxisAlignItems = 'CENTER';
  const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; t.characters = text;
  try { const v = await LIB.v(REG.vars.title); t.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; } catch (_) {}
  f.appendChild(t);
  return f;
}
function wrapperFor(name) {
  const w = figma.createFrame(); w.name = name; w.layoutMode = 'VERTICAL'; w.fills = [];
  w.primaryAxisSizingMode = 'AUTO'; w.counterAxisSizingMode = 'AUTO'; w.itemSpacing = 0; w.clipsContent = false;
  return w;
}

// v1.4.0：Dark 複本。darkModes（{ collectionId: modeId }，交付稿模式從檔案既有的 Dark Section 讀）優先，否則用 Core Color Mode＝Dark
async function makeDarkCopies(page, built, R, darkModes) {
  const out = { pc: [], tablet: [], mobile: [] };
  for (const d of Object.keys(built)) for (const wrap of built[d]) {
    const dup = wrap.clone(); page.appendChild(dup);
    const scr = dup.children[dup.children.length - 1];
    if (!/ — Dark$/.test(scr.name)) scr.name = scr.name + ' — Dark';
    if (darkModes && Object.keys(darkModes).length) {
      for (const [cid, mid] of Object.entries(darkModes)) {
        try { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) scr.setExplicitVariableModeForCollection(col, mid); } catch (e) { R.errors.push('無法套用 Dark 變數模式（collection ' + cid + '）'); }
      }
    } else await setColorMode(scr, 'dark', R);
    await darkenOverlays(scr, R);
    out[d].push(dup);
  }
  return out;
}
// v1.5.11：Dark--<裝置> Section 本身也切 Dark 變數模式（QA mode-name 檢查 Section 與上層；只設在畫面框上會被判錯）
async function markDarkSections(hm, R, darkModes) {
  for (const sec of hm.children) {
    if (sec.type !== 'SECTION' || !/^Dark--/.test(sec.name)) continue;
    if (darkModes && Object.keys(darkModes).length) {
      for (const [cid, mid] of Object.entries(darkModes)) {
        try { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) sec.setExplicitVariableModeForCollection(col, mid); } catch (e) { R.errors.push('無法在「' + sec.name + '」套用 Dark 變數模式'); }
      }
    } else await setColorMode(sec, 'dark', R);
  }
}
// v1.4.0：依畫布排版指南把「說明標籤＋畫面」包裝框排成 HM Section（§6、§7、§11）
function layoutHM(page, hmName, built, darkBuilt, R, place) {
  const hm = figma.createSection(); hm.name = hmName; page.appendChild(hm);
  const rows = [['Light', built]].concat(darkBuilt ? [['Dark', darkBuilt]] : []);
  let y = 100, right = 0;
  const xByDevice = {};
  for (const [theme, set] of rows) {
    let x = 100, rowH = 0;
    for (const d of ['pc', 'tablet', 'mobile']) {
      const items = set[d]; if (!items.length) continue;
      if (xByDevice[d] !== undefined) x = Math.max(x, xByDevice[d]);
      const sec = figma.createSection(); sec.name = theme + '--' + DEVICES[d].label; hm.appendChild(sec);
      // 換行容器：先固定寬度（欄數 × 畫面寬）再開 WRAP，最後放入畫面，高度跟著內容
      const cols = Math.min(items.length, BATCH_COLS[d]);
      const w = Math.max(...items.map(it => it.width));
      const box = figma.createFrame(); box.name = DEVICES[d].label; box.fills = []; box.clipsContent = false;
      box.layoutMode = 'HORIZONTAL'; box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'AUTO';
      box.resize(cols * w + (cols - 1) * 36, 100);
      box.layoutWrap = 'WRAP'; box.itemSpacing = 36; box.counterAxisSpacing = 36;
      sec.appendChild(box); box.x = 100; box.y = 100;
      for (const it of items) box.appendChild(it);
      sec.resizeWithoutConstraints(box.width + 200, box.height + 200);
      sec.x = x; sec.y = y;
      xByDevice[d] = x;
      x = sec.x + sec.width + 36; rowH = Math.max(rowH, sec.height); right = Math.max(right, sec.x + sec.width);
      R.frameIds.push(sec.id);
    }
    y += rowH + 128;
  }
  hm.resizeWithoutConstraints(right + 100, y - 128 + 100);
  if (place !== false) {
    // 放在頁面現有內容右邊（獨立群組間距 256），頂端對齊最上方的內容
    let pageRight = 0, pageTop = null;
    for (const n of page.children) if (n !== hm) { pageRight = Math.max(pageRight, n.x + n.width); pageTop = pageTop === null ? n.y : Math.min(pageTop, n.y); }
    hm.x = pageRight ? pageRight + 256 : 0; hm.y = pageTop || 0;
  }
  R.hmId = hm.id; R.frameId = hm.id; R.frameIds.unshift(hm.id);
  return hm;
}

async function buildBatch(specs, targetPage, opts) {
  opts = opts || {};
  HUB_INDEX_CACHE = null;
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null };
  const first = specs[0] || {};
  const themes = (first.themes && first.themes.length ? first.themes : (opts.dark ? ['light', 'dark'] : ['light'])).filter(t => t === 'light' || t === 'dark');
  if (!themes.includes('light')) themes.unshift('light');
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  // 1) Light：每個狀態、每個裝置各一張
  const built = { pc: [], tablet: [], mobile: [] };
  for (const [n, spec] of specs.entries()) {
    const devices = (spec.devices && spec.devices.length ? spec.devices : ['pc']).filter(d => DEVICES[d]);
    for (const d of devices) {
      PROGRESS('［' + (n + 1) + '/' + specs.length + '］' + DEVICES[d].label + '：' + stateLabelOf(spec, d));
      const tag = specs.length > 1 ? '［' + (spec.name || ('#' + (n + 1))) + '］' : '';
      const sub = { errors: [], warnings: [], counts: R.counts, frameId: null, frameIds: [] };
      const root = await buildOne(Object.assign({}, spec, { name: (spec.name || 'Screen') + ' — ' + DEVICES[d].label }), page, d, null, sub);
      R.errors.push(...sub.errors.map(x => tag + x));
      for (const w of sub.warnings.map(x => tag + x)) if (!R.warnings.includes(w)) R.warnings.push(w);
      const wrap = wrapperFor(stateLabelOf(spec, d)); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(stateLabelOf(spec, d), root.width));
      wrap.appendChild(root);
      root.setPluginData('bdhmScreen', d);
      await setColorMode(root, 'light', R);   // Light 也明確指定，避免放進 Dark Section 時跟著父層變色
      built[d].push(wrap);
    }
  }
  // 2) Dark：複製 Light，畫面框切 Color Mode＝Dark，遮罩換 black-alpha-60
  const darkBuilt = themes.includes('dark') ? await makeDarkCopies(page, built, R, opts.darkModes) : null;
  // 3) 排成 HM Section
  const shellType = first.shell && first.shell.type;
  const backend = shellType === 'platform-backend' ? '平台後台' : '系統後台';
  const hmName = opts.hmName || first.hm || ('HM_' + backend + '-' + pageLabelOf(first) + '--' + todayStamp() + ' 修正');
  const hmNode = layoutHM(page, hmName, built, darkBuilt, R);
  if (darkBuilt) await markDarkSections(hmNode, R, opts.darkModes);
  R.themes = themes;
  return R;
}


// ===== v1.4.0：從模板生成（SPEC §2）=====
// 模板必須在目前檔案；每個裝置各自 clone 一份再套 ops。find 找不到或數量不符就停止該狀態（不猜）。
const CORE_ALERT_SET = 'c14d68ab37e6633a0165202b3b66edfb5cd382a5';   // Constructor X - Core「Alert」（空狀態）
function deviceOfWidth(w) { return w >= 1200 ? 'pc' : w >= 600 ? 'tablet' : 'mobile'; }
function visibleWithin(n, root) { let q = n; while (q && q !== root) { if (q.visible === false) return false; q = q.parent; } return true; }
function hasInstanceAncestor(n, stop) { let p = n.parent; while (p && p !== stop) { if (p.type === 'INSTANCE') return true; p = p.parent; } return false; }
function ancestorNamed(n, name, stop) { let p = n.parent; while (p && p !== stop) { if (p.name === name) return true; p = p.parent; } return false; }
async function mainInfo(inst) {
  const m = await inst.getMainComponentAsync(); if (!m) return null;
  const set = m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : null;
  return { main: m, set, key: m.key, setKey: set ? set.key : null, setName: set ? set.name : m.name, variant: set ? m.name : '' };
}
async function findTargets(root, f, R, where) {
  if (!f) { R.errors.push(where + '：缺少 find'); return null; }
  if (f.root) return [root];
  // v1.4.8：path＝從畫面根往下的圖層名稱（用 / 分隔），例 "Content/Content/Group/Content"
  if (f.path) {
    const segs = String(f.path).split('/').map(x => x.trim());
    let cur = [root];
    for (const sname of segs) cur = [].concat(...cur.map(n => (n.children || []).filter(c => c.name === sname)));
    const hits = f.index != null ? (cur[f.index] ? [cur[f.index]] : []) : cur;
    if (!hits.length) { R.errors.push(where + '：找不到路徑「' + f.path + '」'); return null; }
    if (f.expect != null && hits.length !== f.expect) { R.errors.push(where + '：路徑「' + f.path + '」找到 ' + hits.length + ' 個，預期 ' + f.expect); return null; }
    return hits;
  }
  // v1.5.13：text＝依看得到的文字找（例：「新增角色」）。目標是最近一層名稱含 button／按鈕 的祖先，沒有就是文字本身
  if (f.text) {
    const out = [];
    for (const t of root.findAllWithCriteria({ types: ['TEXT'] })) {
      if (t.characters !== f.text || !visibleWithin(t, root)) continue;
      let tgt = t, p = t.parent;
      while (p && p !== root) { if (/button|按鈕/i.test(p.name)) { tgt = p; break; } p = p.parent; }
      if (!out.includes(tgt)) out.push(tgt);
    }
    const hits = f.index != null ? (out[f.index] ? [out[f.index]] : []) : out;
    if (!hits.length) { R.errors.push(where + '：找不到文字「' + f.text + '」'); return null; }
    return hits;
  }
  let keys = null;
  if (f.canonicalId) {
    const e = (await hubIndex()).find(x => x.canonicalId === f.canonicalId);
    if (!e) { R.errors.push(where + '：Hub 指紋索引沒有 canonicalId「' + f.canonicalId + '」'); return null; }
    keys = [e.key];
  }
  const out = [];
  for (const n of root.findAll(() => true)) {
    if (!f.nested && hasInstanceAncestor(n, root)) continue;
    if (f.within && !ancestorNamed(n, f.within, root)) continue;
    if (f.componentSetKey || f.componentKey || keys) {
      if (n.type !== 'INSTANCE') continue;
      const mi = await mainInfo(n); if (!mi) continue;
      const ok = (f.componentKey && mi.key === f.componentKey) || (f.componentSetKey && mi.setKey === f.componentSetKey) || (keys && (keys.includes(mi.key) || keys.includes(mi.setKey)));
      if (!ok) continue;
      if (f.name && n.name !== f.name) continue;
    } else if (f.name) { if (n.name !== f.name) continue; }
    else { R.errors.push(where + '：find 需要 componentSetKey／componentKey／canonicalId／name'); return null; }
    out.push(n);
  }
  let hits = f.index != null ? (out[f.index] ? [out[f.index]] : []) : out;
  if (!hits.length) { R.errors.push(where + '：找不到 ' + JSON.stringify(f)); return null; }
  if (f.expect != null && hits.length !== f.expect) { R.errors.push(where + '：' + JSON.stringify(f) + ' 找到 ' + hits.length + ' 個，預期 ' + f.expect); return null; }
  return hits;
}
async function loadTextFonts(t) {
  if (t.fontName === figma.mixed) { for (const f of t.getRangeAllFontNames(0, t.characters.length)) await figma.loadFontAsync(f); }
  else await figma.loadFontAsync(t.fontName);
}
function propKeyOf(inst, base) { return Object.keys(inst.componentProperties || {}).find(k => k === base || k.split('#')[0] === base); }
async function setRowData(row, data, R, where) {
  for (const [k, v] of Object.entries(data)) {
    const pk = propKeyOf(row, k);
    if (pk) { try { row.setProperties({ [pk]: v }); } catch (e) { R.errors.push(where + '：屬性「' + k + '」無法設定為 ' + JSON.stringify(v)); } continue; }
    // v1.4.5：同名文字圖層用「名稱[序號]」指定第幾個（從 0 起，依圖層順序），例：日期欄的 YYYY[1]、00[3]
    // v1.4.10：只算看得見的文字圖層（元件裡常有隱藏的同名圖層，例：隱藏的「0」「00」會讓序號錯位）
    const mm = /^(.*)\[(\d+)\]$/.exec(k);
    const visIn = (n) => { let q = n; while (q && q !== row) { if (q.visible === false) return false; q = q.parent; } return true; };
    const named = (nm) => row.findAll(n => n.type === 'TEXT' && n.name === nm);
    const pickVis = (list) => { const v = list.filter(visIn); return v.length ? v : list; };
    const t = mm ? pickVis(named(mm[1]))[Number(mm[2])] : pickVis(named(k))[0];
    if (t) {
      await loadTextFonts(t); t.characters = String(v);
      // v1.5.7：填完檢查有沒有被儲存格裁切（模板資料列的欄寬是照原本資料設計的，例：角色的「帳號數量」欄只有 80）
      try {
        let c = t.parent; while (c && c !== row && !c.clipsContent) c = c.parent;
        if (c && c.clipsContent && t.width > c.width + 0.5) {
          const key = (c.name || '') + '|' + k;
          if (!R._clipSeen) Object.defineProperty(R, '_clipSeen', { value: new Set(), enumerable: false });
          if (!R._clipSeen.has(key)) { R._clipSeen.add(key); R.warnings.push(where + '：「' + v + '」被儲存格「' + c.name + '」裁切（文字寬 ' + Math.round(t.width) + '，儲存格 ' + Math.round(c.width) + '）。模板欄寬放不下這種資料，建議在 Hub 新增這個功能專用的資料列，或縮短示意資料'); }
        }
      } catch (_) {}
      continue;
    }
    // v1.5.4：要清空的圖層不存在就略過（本來就沒有東西要清）
    if (v === '' || v === null) { R.warnings.push(where + '：資料列沒有文字圖層「' + k + '」，略過清空'); continue; }
    R.errors.push(where + '：資料列沒有屬性或文字圖層「' + k + '」');
  }
}
async function swapKeep(inst, comp) {
  // swapComponent／resetOverrides 會把 layoutPositioning 等重設，換前記錄、換後還原（SPEC §2 注意事項）
  const keep = {};
  for (const k of ['layoutPositioning', 'x', 'y', 'layoutGrow', 'layoutAlign', 'layoutSizingHorizontal', 'layoutSizingVertical', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'constraints']) { try { keep[k] = inst[k]; } catch (_) {} }
  const w = inst.width, h = inst.height;
  inst.swapComponent(comp);
  try { inst.layoutPositioning = keep.layoutPositioning; } catch (_) {}
  for (const k of ['layoutGrow', 'layoutAlign', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'constraints']) { try { if (keep[k] !== undefined) inst[k] = keep[k]; } catch (_) {} }
  try { if (keep.layoutSizingHorizontal === 'FIXED' || keep.layoutSizingVertical === 'FIXED' || keep.layoutPositioning === 'ABSOLUTE') inst.resize(keep.layoutSizingHorizontal === 'FIXED' || keep.layoutPositioning === 'ABSOLUTE' ? w : inst.width, keep.layoutSizingVertical === 'FIXED' ? h : inst.height); } catch (_) {}
  for (const k of ['layoutSizingHorizontal', 'layoutSizingVertical']) { try { if (keep[k]) inst[k] = keep[k]; } catch (_) {} }
  if (keep.layoutPositioning === 'ABSOLUTE') { inst.x = keep.x; inst.y = keep.y; }
}
async function runOps(scr, ops, ctx) {
  const { R, D, spec, page, where0, expect } = ctx;
  for (const [i, op] of (ops || []).entries()) {
    const where = where0 + '.ops[' + i + ']/' + op.op;
    if (op.devices && !op.devices.includes(D)) continue;   // v1.4.5：只套用在指定裝置
    switch (op.op) {
      case 'texts': {
        const scope = op.find ? await findTargets(scr, op.find, R, where) : [scr]; if (!scope) return false;
        let n = 0;
        // v1.5.3：沒指定 find 時不改側欄（nav 已重建；子字串替換會把「平台角色管理列表」之類的選單項目一起改掉）
        // v1.5.13：只略過側邊選單。左側篩選區有時也叫 Sidebar，裡面沒有 navigate 選單就照常替換
        const navSide = new Map();
        const isNavSidebar = (p) => { if (!navSide.has(p)) navSide.set(p, !!(p.findOne && p.findOne((x) => /^navigate/i.test(x.name)))); return navSide.get(p); };
        const inNav = (t) => { if (op.find || op.includeNav) return false; let p = t.parent; while (p && p !== scr) { if (/^navigate/i.test(p.name) || (/^Sidebar/i.test(p.name) && isNavSidebar(p))) return true; p = p.parent; } return false; };
        for (const sc of scope) for (const t of (sc.type === 'TEXT' ? [sc] : sc.findAll(x => x.type === 'TEXT'))) {
          if (!t.visible || inNav(t)) continue;
          let s = t.characters, changed = false;
          for (const [from, to] of Object.entries(op.map || {})) if (s.includes(from)) { s = s.split(from).join(to); changed = true; }
          if (changed) { await loadTextFonts(t); t.characters = s; n++; }
        }
        if (!n) R.warnings.push(where + '：沒有任何文字被替換');
        expect.texts.push(...Object.values(op.map || {}));
        break;
      }
      case 'nav': {
        await buildOne({ _edit: { kind: 'nav', root: scr }, page: op.page, shell: spec.shell || { type: op.shell || (String(op.page).startsWith('platform') ? 'platform-backend' : 'system-backend') } }, page, D, null, R);
        break;
      }
      case 'swap': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const to = Object.assign({}, op.to || {});
        // v1.5.9：to.hub＝Hub canonicalId，從 Hub 指紋索引取 key（Asset Studio 不知道 key）
        if (!to.key && to.hub) { const e = (await hubIndex()).find(x => x.canonicalId === to.hub); if (e && e.key) to.key = e.key; else { R.errors.push(where + '：Hub 指紋索引裡找不到「' + to.hub + '」（請在 Hub 檔把該頁加入指紋索引，並確認已發布）'); return false; } }
        let c = null; try { c = await LIB.set(to.key); } catch (_) { try { c = await LIB.comp(to.key); } catch (__) {} }
        if (!c) { R.errors.push(where + '：無法匯入 ' + (to.hub || to.key)); return false; }
        if (to.hub) R.counts.hub = (R.counts.hub || 0) + hits.length;
        for (const h of hits) {
          let comp = c;
          if (c.type === 'COMPONENT_SET') {
            let want = {};
            // v1.5.12：預設就沿用原本的 variant（例：資料列 背景=白底／黑底 交錯）；keepVariant:false 才不沿用
            const keepV = to.keepVariant !== false;
            if (keepV) { const mi = await mainInfo(h); if (mi && mi.variant) mi.variant.split(',').forEach(p => { const [k, v] = p.split('=').map(x => x.trim()); want[k] = v; }); }
            if (to.variant) want = Object.assign(want, typeof to.variant === 'string' ? Object.fromEntries(to.variant.split(',').map(p => p.split('=').map(x => x.trim()))) : to.variant);
            const match = (v) => { const m = {}; v.name.split(',').forEach(p => { const [k, val] = p.split('=').map(x => x.trim()); m[k] = val; }); return Object.entries(want).every(([k, val]) => m[k] === undefined || m[k] === val); };
            comp = c.children.find(match) || c.defaultVariant;
            if (!c.children.find(match) && (to.keepVariant || to.variant)) R.warnings.push(where + '：新元件沒有相同 variant ' + JSON.stringify(want) + '，改用預設');
          }
          await swapKeep(h, comp);
        }
        break;
      }
      case 'props': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        for (const h of hits) for (const [k, v] of Object.entries(op.set || {})) {
          const pk = propKeyOf(h, k);
          if (!pk) { R.errors.push(where + '：' + h.name + ' 沒有屬性「' + k + '」'); return false; }
          h.setProperties({ [pk]: v });
        }
        break;
      }
      case 'rows': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const P = hits[0].parent;
        const rows = hits.filter(h => h.parent === P);
        const data = op.data || [];
        if (!data.length) { R.errors.push(where + '：data 是空的，空資料請用 empty'); return false; }
        // 增減：多的刪掉，不夠就依原本的列循環複製（保留白灰交錯等序列）
        const pattern = rows.slice();
        // 找出最短的重複單位（例：白、灰、白 → 週期 2），新列照週期複製
        const mains = []; for (const r of pattern) { const mi = await mainInfo(r); mains.push(mi ? mi.main : null); }
        let period = pattern.length;
        for (let q = 1; q < pattern.length; q++) if (mains.every((m, k) => m === mains[k % q])) { period = q; break; }
        while (rows.length > data.length) rows.pop().remove();
        for (let k = rows.length; k < data.length; k++) { const src = pattern[k % period]; const cl = src.clone(); P.insertChild(P.children.indexOf(rows[rows.length - 1]) + 1, cl); rows.push(cl); }
        // v1.4.7：reset＝先清掉每列的覆寫（例：模板第 1 列「最高管理員」把日期欄換成「-」，換元件後仍保留），再填資料；
        // resetOverrides 會把列的尺寸設定也清掉，所以先記下再還原
        if (op.reset) for (const row of rows) {
          const keep = { h: row.layoutSizingHorizontal, v: row.layoutSizingVertical, w: row.width, ht: row.height, grow: row.layoutGrow, align: row.layoutAlign };
          try { row.resetOverrides(); } catch (e) { R.warnings.push(where + '：無法清除覆寫：' + e.message); continue; }
          try { row.layoutGrow = keep.grow; row.layoutAlign = keep.align; if (keep.h === 'FIXED') row.resize(keep.w, row.height); row.layoutSizingHorizontal = keep.h; row.layoutSizingVertical = keep.v; } catch (_) {}
        }
        for (const [k, row] of rows.entries()) await setRowData(row, data[k], R, where + '[' + k + ']');
        expect.rows.push(P.name);
        break;
      }
      case 'remove': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        // v1.5.13：在實例裡面的節點不能刪，改成隱藏（例：卡片標題列 header 實例裡的「新增角色」）
        for (const h of hits) {
          let par = h.parent;
          if (hasInstanceAncestor(h, scr)) h.visible = false; else h.remove();
          // v1.5.14：外框因此變空（例：手機版只裝「新增」按鈕的 Group Button），外框一起拿掉，不留空白
          while (par && par !== scr && par.type !== 'INSTANCE' && par.children && !par.children.some((c) => c.visible !== false)) {
            const up = par.parent;
            if (hasInstanceAncestor(par, scr)) par.visible = false; else par.remove();
            par = up;
          }
        }
        break;
      }
      case 'insert': {
        const anchorF = op.after || op.before || op.into;
        const hits = await findTargets(scr, anchorF, R, where); if (!hits) return false;
        const a = hits[0];
        const parent = op.into ? a : a.parent;
        const index = op.into ? null : parent.children.indexOf(a) + (op.after ? 1 : 0);
        await buildOne({ _edit: { kind: 'insert', node: op.node, parent, index }, shell: spec.shell }, page, D, null, R);
        break;
      }
      case 'empty': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const box = hits[0];
        for (const ch of box.children.slice()) if (!/header|表頭|標頭|title/i.test(ch.name) && ch.layoutPositioning !== 'ABSOLUTE') ch.remove();   // 黏欄（ABSOLUTE）只隱藏
        let set = null; try { set = await LIB.set(CORE_ALERT_SET); } catch (_) {}
        if (set) {
          const want = op.variant ? (typeof op.variant === 'string' ? op.variant : Object.entries(op.variant).map(([a, b]) => a + '=' + b).join(', ')) : null;
          const v = (want && set.children.find(c => c.name === want)) || set.defaultVariant;
          if (want && v === set.defaultVariant && set.defaultVariant.name !== want) R.warnings.push(where + '：Alert 沒有 variant「' + want + '」，改用預設');
          const al = v.createInstance(); box.appendChild(al);
          // 空狀態置中（rules：空狀態水平垂直置中）；不撐滿
          if (box.layoutMode && box.layoutMode !== 'NONE') { box.primaryAxisAlignItems = 'CENTER'; box.counterAxisAlignItems = 'CENTER'; }
          const ts = al.findAll(n => n.type === 'TEXT');
          const texts = [op.title, op.desc].filter(x => x != null);
          for (let k = 0; k < Math.min(ts.length, texts.length); k++) { await loadTextFonts(ts[k]); ts[k].characters = String(texts[k]); }
        } else R.errors.push(where + '：無法匯入 Core Alert（空狀態）');
        for (const n of scr.findAll(n => /pagination|分頁/i.test(n.name) && !hasInstanceAncestor(n, scr))) n.visible = false;
        for (const n of scr.findAll(n => n.layoutPositioning === 'ABSOLUTE' && /操作/.test(n.name))) n.visible = false;
        expect.rows.push(box.name);
        break;
      }
      case 'dialog': {
        const dl = op.node ? { node: deviceNode(op.node, D) } : op.dialog || op;
        await buildOne({ _edit: { kind: 'dialog', root: scr, dialog: dl }, shell: spec.shell }, page, D, null, R);
        break;
      }
      case 'layout': {
        // v1.4.8：調整框的排版屬性（和對照組一致用）。只動列出的屬性，不改內容
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        let fx = null;
        if (op.effectsFrom) { const src = await findTargets(scr, op.effectsFrom, R, where + '/effectsFrom'); if (!src) return false; fx = JSON.parse(JSON.stringify(src[0].effects || [])); }
        const ALLOW = ['layoutPositioning', 'layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing', 'clipsContent', 'x', 'y', 'constraints', 'cornerRadius', 'name', 'visible'];
        for (const h of hits) {
          const set = op.set || {};
          for (const k of ALLOW) if (set[k] !== undefined) { try { h[k] = set[k]; } catch (e) { R.errors.push(where + '：' + h.name + ' 無法設定 ' + k + '＝' + JSON.stringify(set[k]) + '（' + e.message + '）'); return false; } }
          if (set.width != null || set.height != null) { try { h.resize(set.width != null ? set.width : h.width, set.height != null ? set.height : h.height); } catch (_) {} }
          if (set.fill) {
            const key = REG.vars[set.fill];
            if (!key) { R.errors.push(where + '：fill 只能用 REG 變數名稱（例：bg）'); return false; }
            // fillHidden：綁好變數但先隱藏（例：列表頁 PC 的 Group 白底要隱藏，露出灰色表格區）
            try { const v = await LIB.v(key); const p = figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }, 'color', v); h.fills = [set.fillHidden ? Object.assign({}, p, { visible: false }) : p]; } catch (e) { R.errors.push(where + '：無法綁定填色變數 ' + set.fill); return false; }
          }
          if (fx) h.effects = fx;
        }
        break;
      }
      case 'columns': {
        // v1.6.0：換欄位。以模板表頭／資料列的元件為底（複製整組 variant），重排、複製、刪除欄位，做成本頁候選元件後換上。
        // 實例本身不能增刪子圖層，所以一定是「複製 Hub 元件 → 改欄 → 候選」，不 Detach 畫面上的實例。
        const cols = Array.isArray(op.columns) ? op.columns : [];
        if (!cols.length || cols.some(c => !c || (c.from == null))) { R.errors.push(where + '：columns 需要陣列，每欄要有 from（模板欄標題文字或從 0 起的欄序號）'); return false; }
        if (!op.header && !op.rows) { R.errors.push(where + '：需要 header 或 rows（find）'); return false; }
        const hdr = op.header ? await findTargets(scr, op.header, R, where + '/header') : []; if (!hdr) return false;
        const rws = op.rows ? await findTargets(scr, op.rows, R, where + '/rows') : []; if (!rws) return false;
        const cellsOf = (n) => (n.children || []).filter(c => c.layoutPositioning !== 'ABSOLUTE');
        const textOf = (n) => n.type === 'TEXT' ? n.characters : (n.findAll ? n.findAll(t => t.type === 'TEXT' && visibleWithin(t, n)).map(t => t.characters).join('') : '');
        // 欄序號：數字直接用；文字依表頭儲存格看得到的文字比對（完全相同優先，其次包含）
        let idx;
        if (cols.every(c => typeof c.from === 'number')) idx = cols.map(c => c.from);
        else {
          if (!hdr.length) { R.errors.push(where + '：from 用文字時需要 header'); return false; }
          // 欄序以母元件為準：實例裡被隱藏的儲存格（例：隱藏的「所屬身份」）在部分環境讀不到，直接數實例的子圖層會錯位。
          // 先複製一份母元件（detach 成一般框）來數欄，數完刪掉。
          const hmi = await mainInfo(hdr[0]); if (!hmi) { R.errors.push(where + '：表頭找不到母元件'); return false; }
          const probe = hmi.main.createInstance().detachInstance();
          const hc = cellsOf(probe).map(c => (c.visible === false ? '' : textOf(c)).trim());
          probe.remove();
          idx = [];
          for (const c of cols) {
            if (typeof c.from === 'number') { idx.push(c.from); continue; }
            let k = hc.indexOf(String(c.from).trim()); if (k < 0) k = hc.findIndex(t => t && t.includes(String(c.from).trim()));
            if (k < 0) { R.errors.push(where + '：表頭找不到欄「' + c.from + '」（表頭：' + hc.filter(Boolean).join('、') + '）'); return false; }
            idx.push(k);
          }
        }
        const base = typeof op.candidate === 'string' ? op.candidate : '';
        const candName = (kind) => ((op.candidate && typeof op.candidate === 'object' ? op.candidate[kind] : '') || (base ? base + '-' + (kind === 'header' ? 'table-header' : 'table-row') : '')) + '（候選）';
        for (const [kind, list] of [['header', hdr], ['rows', rws]]) if (list.length && candName(kind) === '（候選）') { R.errors.push(where + '：需要 candidate（候選元件名稱，例："login-device" 或 { "header": "...", "rows": "..." }）'); return false; }
        if (!R._colCand) Object.defineProperty(R, '_colCand', { value: new Map(), enumerable: false });
        const isMaster = n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET'));
        const sectionFor = () => {
          let sec = page.findOne(n => n.type === 'SECTION' && n.name === '候選元件--換欄位');
          if (!sec) {
            sec = figma.createSection(); sec.name = '候選元件--換欄位'; page.appendChild(sec);
            let r = 0; for (const c of page.children) if (c !== sec) r = Math.max(r, c.x + c.width);
            sec.x = r + 256; sec.y = 0;
          }
          return sec;
        };
        const editCells = async (fr, kind) => {
          const orig = cellsOf(fr);
          for (const k of idx) if (!orig[k]) throw new Error((kind === 'header' ? '表頭' : '資料列') + '只有 ' + orig.length + ' 欄，沒有第 ' + k + ' 欄（從 0 起）');
          const used = new Set(); const ordered = [];
          for (const [j, k] of idx.entries()) {
            const src = orig[k]; const node = used.has(k) ? src.clone() : src; used.add(k);
            const c = cols[j];
            if (kind === 'header' && c.title != null) { const t = node.type === 'TEXT' ? node : node.findAll(x => x.type === 'TEXT' && visibleWithin(x, node))[0]; if (t) { await loadTextFonts(t); t.characters = String(c.title); } }
            if (kind === 'rows') {
              const t = node.type === 'TEXT' ? node : node.findAll(x => x.type === 'TEXT' && visibleWithin(x, node))[0];
              if (t && c.sample != null) { await loadTextFonts(t); t.characters = String(c.sample); }
              if (c.field) { node.name = c.field; if (t && t !== node) { try { t.name = c.field; } catch (_) {} } }
            }
            if (c.width != null) { try { node.minWidth = c.width; } catch (_) {} try { if (node.layoutSizingHorizontal === 'FIXED' || !node.layoutSizingHorizontal) node.resize(c.width, node.height); } catch (_) {} }
            ordered.push(node);
          }
          orig.forEach((n, k) => { if (!used.has(k)) n.remove(); });
          for (const n of ordered) fr.appendChild(n);
          for (const n of (fr.children || []).filter(c => c.layoutPositioning === 'ABSOLUTE')) fr.appendChild(n);   // 黏欄維持在最上層
        };
        const candidateFor = async (inst, kind) => {
          const mi = await mainInfo(inst); if (!mi) throw new Error(inst.name + ' 找不到母元件');
          const src = mi.set || mi.main;
          const key = kind + '|' + src.id + '|' + JSON.stringify(cols);
          if (R._colCand.has(key)) return { cand: R._colCand.get(key), mi };
          const name = candName(kind);
          let cand = page.findOne(n => isMaster(n) && n.name === name);
          if (cand) R.warnings.push(where + '：沿用頁面上已有的「' + name + '」（要重做請先刪掉或改名）');
          else {
            const comps = [];
            for (const v of (mi.set ? mi.set.children.filter(c => c.type === 'COMPONENT') : [mi.main])) {
              const fr = v.createInstance().detachInstance();
              fr.name = v.name;
              await editCells(fr, kind);
              comps.push(figma.createComponentFromNode(fr));
            }
            const sec = sectionFor();
            if (mi.set) { cand = figma.combineAsVariants(comps, sec); }
            else { cand = comps[0]; sec.appendChild(cand); }
            cand.name = name;
            let y = 100; for (const c of sec.children) if (c !== cand) y = Math.max(y, c.y + c.height + 64);
            cand.x = 100; cand.y = y;
            try { cand.description = '換欄位候選：由「' + src.name + '」複製，欄位 ' + cols.map(c => c.title || c.field || c.from).join('／') + '。審核後收錄進 Hub。'; } catch (_) {}
            if (typeof fitSection === 'function') fitSection(sectionFor());
            R.counts.candidates = (R.counts.candidates || 0) + 1;
            (R.candidates || (R.candidates = [])).push({ name, id: cand.id, from: src.name });
          }
          R._colCand.set(key, cand);
          return { cand, mi };
        };
        try {
          for (const [kind, list] of [['header', hdr], ['rows', rws]]) for (const inst of list) {
            if (inst.type !== 'INSTANCE') { R.errors.push(where + '：' + inst.name + ' 不是元件實例'); return false; }
            const { cand, mi } = await candidateFor(inst, kind);
            const comp = cand.type === 'COMPONENT_SET' ? (cand.children.find(c => c.name === mi.variant) || cand.defaultVariant) : cand;
            await swapKeep(inst, comp);
          }
        } catch (e) { R.errors.push(where + '：' + e.message); return false; }
        expect.texts.push(...cols.map(c => c.title).filter(x => x != null).map(String));
        break;
      }
      case 'label': ctx.label = op.text; break;
      default: R.errors.push(where + '：未知的 op「' + op.op + '」'); return false;
    }
  }
  return true;
}
// variantByDevice 的值可以是 "裝置=PC" 這種字串
function deviceNode(node, D) {
  const n = Object.assign({}, node);
  if (n.variantByDevice && typeof n.variantByDevice[D] === 'string') {
    n.variantByDevice = Object.assign({}, n.variantByDevice, { [D]: Object.fromEntries(n.variantByDevice[D].split(',').map(p => p.split('=').map(x => x.trim()))) });
  }
  return n;
}
async function templateNodes(spec, selection, R) {
  const t = spec.template || {};
  const out = {};
  if (t.selection) {
    for (const n of selection || []) {
      // 選到包裝框（說明標籤＋畫面）時取裡面的畫面
      const scr = isScreenWrapper(n) ? n.children[1] : n;
      const d = deviceOfWidth(scr.width);
      if (out[d]) R.warnings.push('模板：選取了多個 ' + DEVICES[d].label + ' 畫面，使用第一個');
      else out[d] = scr;
    }
  } else if (t.nodeIds || t.nodeId) {
    const ids = t.nodeIds || { pc: t.nodeId };
    for (const [d, id] of Object.entries(ids)) { const n = await figma.getNodeByIdAsync(id); if (n) out[d] = n; else R.errors.push('模板：找不到節點 ' + id); }
  } else R.errors.push('template 需要 selection: true 或 nodeId／nodeIds');
  return out;
}
async function buildFromTemplate(spec, targetPage, opts) {
  opts = opts || {};
  HUB_INDEX_CACHE = null;
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null, states: [], expectDiff: [] };
  // v1.5.1：每個狀態可以有自己的 template（nodeIds），根層 template 可省略
  const allOwn = (spec.states || []).length && spec.states.every(st => st.base || st.template);
  const tpl = allOwn && !spec.template ? {} : await templateNodes(spec, opts.selection, R);
  if (R.errors.length) return R;
  const stTpl = {};
  for (const [si, st] of (spec.states || []).entries()) {
    if (!st.template || st.base) continue;
    stTpl[si] = await templateNodes({ template: st.template }, opts.selection, R);
  }
  if (R.errors.length) return R;
  const devices = (spec.devices || Object.keys(tpl).concat(...Object.values(stTpl).map(Object.keys)).filter((d, i, a) => a.indexOf(d) === i)).filter(d => DEVICES[d]);
  if (!allOwn || spec.template) for (const d of devices) if (!tpl[d]) R.errors.push('模板：沒有 ' + DEVICES[d].label + ' 畫面（選取時依寬度判斷裝置：≥1200 PC、≥600 Tablet、其他 Mobile）');
  if (R.errors.length) return R;
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  const produced = {};        // 狀態名稱 → { 裝置: 畫面 }
  const built = { pc: [], tablet: [], mobile: [] };
  for (const [si, st] of (spec.states || []).entries()) {
    const where0 = 'states[' + si + ']（' + (st.name || '') + '）';
    const outs = {};
    let ok = true;
    for (const d of devices) {
      PROGRESS('［' + (si + 1) + '/' + spec.states.length + '］' + DEVICES[d].label + '：' + (st.name || ''));
      const base = st.base ? (produced[st.base] || {})[d] : stTpl[si] ? stTpl[si][d] : tpl[d];
      if (!base && !st.base) { R.errors.push(where0 + '：模板沒有 ' + DEVICES[d].label + ' 畫面'); ok = false; break; }
      if (!base) {
        const failed = (spec.states || []).some((x, j) => j < si && x.name === st.base);
        R.errors.push(where0 + (failed ? '：base「' + st.base + '」產生失敗，這個狀態跳過（先修 base 的錯誤）' : '：base「' + st.base + '」沒有 ' + DEVICES[d].label + ' 畫面（base 必須是前面已產生的狀態）')); ok = false; break;
      }
      const scr = base.clone(); page.appendChild(scr);
      scr.name = (spec.feature || pageLabelOf({ page: spec.page, shell: spec.shell }) || 'Screen') + ' — ' + (st.name || ('#' + (si + 1))) + ' — ' + DEVICES[d].label;
      const expect = { texts: [], rows: [] };
      const ctx = { R, D: d, spec, page, where0: where0 + '[' + d + ']', expect, label: null };
      const errsBefore = R.errors.length;
      const fine = await runOps(scr, st.ops, ctx);
      if (!fine || R.errors.length > errsBefore) { scr.remove(); ok = false; break; }
      try { scr.setPluginData('bdhmScreen', d); scr.setPluginData('bdhmState', st.name || ''); scr.setPluginData('bdhmExpectDiff', JSON.stringify(expect)); } catch (_) {}
      await setColorMode(scr, 'light', R);
      outs[d] = { scr, label: ctx.label || (st.labelShort && st.labelShort[d]) || st.label || st.name || '' };
      R.expectDiff.push({ state: st.name, device: d, expect });
    }
    if (!ok) { for (const o of Object.values(outs)) o.scr.remove(); R.states.push({ name: st.name, ok: false }); continue; }
    produced[st.name] = Object.fromEntries(Object.entries(outs).map(([d, o]) => [d, o.scr]));
    for (const [d, o] of Object.entries(outs)) {
      const wrap = wrapperFor(o.label); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(o.label, o.scr.width));
      wrap.appendChild(o.scr);
      built[d].push(wrap);
    }
    R.states.push({ name: st.name, ok: true });
  }
  if (!built.pc.length && !built.tablet.length && !built.mobile.length) return R;
  const dark = spec.dark !== undefined ? spec.dark : opts.dark !== false;
  const darkBuilt = dark ? await makeDarkCopies(page, built, R, opts.darkModes) : null;
  const backend = spec.backend === 'platform' || (spec.shell && spec.shell.type === 'platform-backend') ? '平台後台' : '系統後台';
  const hmName = spec.hm || ('HM_' + backend + '-' + (spec.feature || pageLabelOf({ page: spec.page, shell: spec.shell })) + '--' + todayStamp() + ' 修正');
  const hmNode = layoutHM(page, hmName, built, darkBuilt, R);
  if (darkBuilt) await markDarkSections(hmNode, R, opts.darkModes);
  R.themes = dark ? ['light', 'dark'] : ['light'];
  return R;
}

// ===== v1.4.0：交付稿整套 Section（SPEC §3）=====
// 產出 HM（Light／Dark）、User Flows/Story、元件、畫面內容組件、userstory、快捷導覽，舊 Section 移入 _封存--；
// 頂層排法：快捷導覽在最上方（下方 256），userstory → HM → User Flows → 元件 → 畫面內容組件，獨立群組間距 256、頂部對齊。
function dashedFrame(name) {
  const f = figma.createFrame(); f.name = name; f.fills = [];
  f.layoutMode = 'HORIZONTAL'; f.layoutWrap = 'WRAP'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'AUTO';
  f.paddingTop = f.paddingRight = f.paddingBottom = f.paddingLeft = 20; f.itemSpacing = 36; f.counterAxisSpacing = 36;
  f.cornerRadius = 5; f.strokes = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }]; f.strokeWeight = 1; f.dashPattern = [10, 5];
  return f;
}
function fitSection(sec, pad) {
  pad = pad == null ? 100 : pad;
  let r = 0, b = 0;
  for (const c of sec.children) { r = Math.max(r, c.x + c.width); b = Math.max(b, c.y + c.height); }
  sec.resizeWithoutConstraints(Math.max(r + pad, 200), Math.max(b + pad, 200));
}
function stackInSection(sec, nodes, gap, pad) {
  let y = pad == null ? 100 : pad;
  for (const n of nodes) { sec.appendChild(n); n.x = pad == null ? 100 : pad; n.y = y; y += n.height + gap; }
  fitSection(sec, pad);
}
async function existingDarkModes(page) {
  const sec = page.findOne(n => n.type === 'SECTION' && /^Dark--/.test(n.name) && n.explicitVariableModes && Object.keys(n.explicitVariableModes).length);
  if (sec) return Object.assign({}, sec.explicitVariableModes);
  // 也可能設在 Dark 畫面框上
  const fr = page.findOne(n => n.type === 'FRAME' && / — Dark$/.test(n.name) && n.explicitVariableModes && Object.keys(n.explicitVariableModes).length);
  return fr ? Object.assign({}, fr.explicitVariableModes) : null;
}
async function textBlock(paras, width) {
  // userstory：H＝Bold 700/12、P＝Medium 500/12（Core 文字樣式；匯入不到時用同字型）
  const f = figma.createFrame(); f.name = 'userstory'; f.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  f.layoutMode = 'VERTICAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'FIXED'; f.resize(width, 100);
  f.paddingTop = f.paddingRight = f.paddingBottom = f.paddingLeft = 32; f.itemSpacing = 12; f.cornerRadius = 6;
  const st = await LIB.st(REG.styles.title).catch(() => null);
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' }); await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  for (const p of paras) {
    const t = figma.createText();
    const isH = p.h != null;
    t.fontName = { family: 'Inter', style: isH ? 'Bold' : 'Medium' }; t.fontSize = 12;
    if (isH && st) await t.setTextStyleIdAsync(st.id);
    t.characters = String(isH ? p.h : (p.p != null ? p.p : p));
    f.appendChild(t); t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT';
  }
  return f;
}
async function collectUsedMains(roots) {
  // 畫面實際用到的元件：最外層 Instance（祖先不是 Instance）的 main，依元件組去重，保留出現順序
  const seen = new Map();
  for (const r of roots) for (const n of r.findAll(x => x.type === 'INSTANCE' && !hasInstanceAncestor(x, r))) {
    const mi = await mainInfo(n); if (!mi) continue;
    const k = (mi.setKey || mi.key || mi.main.id) + '|' + mi.variant;
    if (!seen.has(k)) seen.set(k, mi.main);
  }
  return [...seen.values()];
}
// v1.4.12：「[canonicalId] 中文 / English」→「中文」，和手做稿的子 Section 命名一致
function shortSetName(n) { return String(n).replace(/（候選）|\(候選\)/g, '').replace(/^\s*\[[^\]]+\]\s*/, '').split(/\s+\/\s+/)[0].trim(); }
async function buildDeliverable(spec, targetPage, opts) {
  opts = opts || {};
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null, sections: {} };
  const backend = spec.backend === 'platform' ? '平台後台' : '系統後台';
  const feature = spec.feature || '功能';
  const date = spec.date || todayStamp();
  const suffix = spec.suffix == null ? '修正' : spec.suffix;
  // 1) 畫面：選取的畫面或包裝框（或 screens.nodeIds），依寬度判斷裝置，依位置排序
  let picked = [];
  if (spec.screens && spec.screens.selection) picked = (opts.selection || []).slice();
  else if (spec.screens && spec.screens.nodeIds) for (const id of spec.screens.nodeIds) { const n = await figma.getNodeByIdAsync(id); if (n) picked.push(n); else R.errors.push('screens：找不到節點 ' + id); }
  const archive = (spec.archive || []).slice();
  if (picked.length === 1 && picked[0].type === 'SECTION') {
    const S = picked[0];
    const isWrap = isScreenWrapper;
    const lights = S.findAll(n => n.type === 'SECTION' && /^Light--/.test(n.name));
    // 選的是已排好的 HM（例：從模板生成的結果）：只取 Light 畫面重新組，原 Section（含舊 Dark）移入封存
    if (lights.length) { picked = [].concat(...lights.map(l => l.findAll(isWrap))); if (!archive.includes(S.id)) archive.push(S.id); }
    else picked = S.findAll(isWrap);
  }
  if (!picked.length) { R.errors.push('沒有畫面：請選取要放進交付稿的畫面（可多選三裝置、多個狀態），或選取一個含包裝框的 Section'); return R; }
  picked.sort((a, b) => (a.absoluteBoundingBox.y - b.absoluteBoundingBox.y) || (a.absoluteBoundingBox.x - b.absoluteBoundingBox.x));
  const built = { pc: [], tablet: [], mobile: [] };
  const screens = [];
  for (const n of picked) {
    let wrap = n;
    const isWrap = isScreenWrapper(n);
    if (!isWrap) {
      const label = n.getPluginData && n.getPluginData('bdhmState') || String(n.name).split(/\s+—\s+/).slice(-2, -1)[0] || n.name;
      wrap = wrapperFor(label); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(label, n.width));
      wrap.appendChild(n);
    }
    const scr = wrap.children[1];
    const d = deviceOfWidth(scr.width);
    built[d].push(wrap); screens.push(scr);
    await setColorMode(scr, 'light', R);
  }
  // 2) Dark
  let darkBuilt = null;
  if (spec.dark !== false) {
    const modes = await existingDarkModes(page);
    if (!modes) R.warnings.push('這個檔案沒有既有的 Dark Section，Dark 改用 Core Color Mode＝Dark');
    darkBuilt = await makeDarkCopies(page, built, R, modes);
  }
  const hmName = 'HM_' + backend + '-' + feature + '--' + date + (suffix ? ' ' + suffix : '');
  const hm = layoutHM(page, hmName, built, darkBuilt, R, false);
  if (darkBuilt) await markDarkSections(hm, R, await existingDarkModes(page));
  R.sections.hm = hm.id; R.hmId = hm.id;   // v1.4.12：交付稿跑完也自動 QA
  const extras = spec.extras || ['user-flows', 'components', 'content-components', 'userstory', 'quick-nav'];
  const tops = [];   // 依序水平排列的頂層 Section
  // 3) userstory（放最左）
  let us = null;
  if (extras.includes('userstory')) {
    us = figma.createSection(); us.name = '📌 userstory ' + backend + ' - ' + feature; page.appendChild(us);
    const paras = spec.userstory || [{ h: feature }, { p: '（請在 JSON 的 userstory 提供 [{ "h": "標題" }, { "p": "內文" }]）' }];
    if (!spec.userstory) R.warnings.push('userstory：JSON 沒有提供內容，已放標題與提示，請補文字');
    stackInSection(us, [await textBlock(paras, 1600)], 36);
    tops.push(us); R.sections.userstory = us.id;
  }
  tops.push(hm);
  // 4) User Flows/Story：照同檔既有 User Flow 的 step 複製；沒有範本就用簡單的 step 卡
  if (extras.includes('user-flows')) {
    const uf = figma.createSection(); uf.name = 'User Flows/Story-' + feature; page.appendChild(uf);
    const inner = figma.createSection(); inner.name = 'User Flows'; uf.appendChild(inner);
    const ref = page.findOne(n => n.type === 'SECTION' && n.name === 'User Flows' && n !== inner && n.children.length);
    const stepTpl = ref ? ref.children.find(c => c.type === 'FRAME') : null;
    const steps = [];
    for (const [k, fl] of (spec.flows || [{ title: feature + '流程（請在 JSON 的 flows 提供步驟）' }]).entries()) {
      let st;
      if (stepTpl) {
        st = stepTpl.clone();
        const t = st.findOne(n => n.type === 'TEXT'); if (t) { await loadTextFonts(t); t.characters = fl.title || ''; }
      } else {
        st = figma.createFrame(); st.name = 'step ' + (k + 1); st.layoutMode = 'VERTICAL'; st.primaryAxisSizingMode = 'AUTO'; st.counterAxisSizingMode = 'AUTO'; st.itemSpacing = 36; st.fills = [];
        await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
        const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; t.characters = fl.title || ''; st.appendChild(t);
      }
      // 結果彈窗：flows[].result 指向本批畫面的狀態名稱，PC&Tablet、Mobile 各放一張複本
      if (fl.result) for (const d of ['pc', 'mobile']) {
        const src = screens.find(s => s.getPluginData('bdhmState') === fl.result && s.getPluginData('bdhmScreen') === d) || screens.find(s => s.name.includes(fl.result) && deviceOfWidth(s.width) === d);
        if (src) { const c = src.clone(); st.appendChild(c); }
      }
      steps.push(st);
    }
    if (!stepTpl) R.warnings.push('User Flows：同檔沒有既有的 User Flow step 可複製，已用簡單 step 卡');
    stackInSection(inner, steps, 128);
    inner.x = 100; inner.y = 100; fitSection(uf);
    tops.push(uf); R.sections.userFlows = uf.id;
  }
  // 5) 元件--<功能>--Light／Dark：攤開畫面實際用到的 Hub／Core 與候選元件
  if (extras.includes('components')) {
    const cs = figma.createSection(); cs.name = '元件'; page.appendChild(cs);
    const mains = await collectUsedMains(screens);
    const mk = async (theme) => {
      const sec = figma.createSection(); sec.name = '元件--' + feature + '--' + theme; cs.appendChild(sec);
      const box = figma.createFrame(); box.name = '元件'; box.fills = []; box.layoutMode = 'HORIZONTAL'; box.layoutWrap = 'WRAP';
      box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'AUTO'; box.resize(3200, 100); box.itemSpacing = 36; box.counterAxisSpacing = 36;
      sec.appendChild(box); box.x = 100; box.y = 100;
      for (const m of mains) box.appendChild(m.createInstance());
      if (theme === 'Dark') { const modes = await existingDarkModes(page); if (modes) for (const [cid, mid] of Object.entries(modes)) { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) box.setExplicitVariableModeForCollection(col, mid); } else await setColorMode(box, 'dark', R); }
      else await setColorMode(box, 'light', R);
      fitSection(sec);
      return sec;
    };
    const l = await mk('Light'); l.x = 100; l.y = 100;
    if (spec.dark !== false) { const d = await mk('Dark'); d.x = 100; d.y = l.y + l.height + 128; }
    fitSection(cs);
    tops.push(cs); R.sections.components = cs.id; R.componentCount = mains.length;
  }
  // 6) 畫面內容組件：每個彈窗一個子 Section，內含虛線框（dash 10/5、圓角 5、內距 20、間距 36），框名寫用到的元件
  if (extras.includes('content-components')) {
    const cc = figma.createSection(); cc.name = '畫面內容組件'; page.appendChild(cc);
    const subs = [];
    const dialogs = [];
    for (const s of screens) {
      const ov = s.findChild(n => n.name === 'overlay'); if (!ov) continue;
      const idx = s.children.indexOf(ov);
      for (const dl of s.children.slice(idx + 1)) if (dl.layoutPositioning === 'ABSOLUTE') dialogs.push({ dl, scr: s });
    }
    // 依元件組分組：同一個彈窗的各裝置 variant 放在同一個虛線框
    const groups = new Map();
    for (const { dl } of dialogs) {
      const mi = dl.type === 'INSTANCE' ? await mainInfo(dl) : null;
      const gname = mi ? mi.setName : dl.name.replace(/^彈窗-/, '');
      const vkey = mi ? mi.variant || mi.main.id : dl.name + '|' + Math.round(dl.width);
      if (!groups.has(gname)) groups.set(gname, new Map());
      if (!groups.get(gname).has(vkey)) groups.get(gname).set(vkey, dl);
    }
    for (const [gname, vs] of groups) {
      for (const theme of spec.dark !== false ? ['Light', 'Dark'] : ['Light']) {
        const sub = figma.createSection(); sub.name = shortSetName(gname) + '--' + theme; cc.appendChild(sub);
        const list = [...vs.values()];
        const box = dashedFrame(gname); box.resize(list.reduce((a, d) => a + d.width, 0) + 36 * (list.length - 1) + 40, 100);
        sub.appendChild(box); box.x = 100; box.y = 100;
        for (const dl of list) { const c = dl.clone(); box.appendChild(c); c.layoutPositioning = 'AUTO'; }
        if (theme === 'Dark') { const modes = await existingDarkModes(page); if (modes) for (const [cid, mid] of Object.entries(modes)) { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) box.setExplicitVariableModeForCollection(col, mid); } else await setColorMode(box, 'dark', R); }
        fitSection(sub); subs.push(sub);
      }
    }
    if (!subs.length) R.warnings.push('畫面內容組件：畫面裡沒有彈窗；下拉展開等請另外放');
    // v1.4.13：Light 一列（間距 36）、Dark 一列在 Light 區塊下方 128，同組 Dark 對齊自己的 Light（排版整理的「上下整塊」）
    const lSubs = subs.filter((x2) => /--Light$/.test(x2.name)), dSubs = subs.filter((x2) => /--Dark$/.test(x2.name));
    const lMaxH = lSubs.length ? Math.max(...lSubs.map((x2) => x2.height)) : 0;
    let x = 100;
    for (const l of lSubs) {
      const d = dSubs.find((x2) => x2.name === l.name.replace(/--Light$/, '--Dark'));
      l.x = x; l.y = 100;
      if (d) { d.x = x; d.y = 100 + lMaxH + 128; }
      x += Math.max(l.width, d ? d.width : 0) + 36;
    }
    fitSection(cc);
    tops.push(cc); R.sections.contentComponents = cc.id;
  }
  // 頂層排列：同一功能 128、頂部對齊；整組放在頁面現有內容右邊 256（不同功能之間）
  let pageRight = 0, pageTop = null;
  const mine = new Set(tops);
  // v1.4.13：右界也要算進既有的 _封存--（含隱藏），否則新 Section 會壓在舊封存上；頂端仍以非封存內容為準；本次要移入封存的節點不算
  for (const n of page.children) if (!mine.has(n) && !archive.includes(n.id)) { pageRight = Math.max(pageRight, n.x + n.width); if (!/^_封存--/.test(n.name)) pageTop = pageTop === null ? n.y : Math.min(pageTop, n.y); }
  let x = pageRight ? pageRight + 256 : 0; const top = pageTop || 0;
  for (const t of tops) { t.x = x; t.y = top; x += t.width + 128; }   // v1.4.13：同一功能的頂層 128（和排版整理、標準頁一致）；與既有內容之間 256
  // 7) 快捷導覽：沿用同檔既有的快捷導覽（複製一份改連結）；沒有就建 auto layout 文字連結
  if (extras.includes('quick-nav')) {
    const links = tops.map(t => ({ name: t.name.replace(/^📌 /, ''), id: t.id }));
    const old = page.findOne(n => n.name === '快捷導覽' && !mine.has(n));
    const qn = figma.createFrame(); qn.name = '快捷導覽'; qn.layoutMode = 'HORIZONTAL'; qn.primaryAxisSizingMode = 'AUTO'; qn.counterAxisSizingMode = 'AUTO';
    qn.itemSpacing = 36; qn.paddingTop = qn.paddingBottom = qn.paddingLeft = qn.paddingRight = 32; qn.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; qn.cornerRadius = 6;
    page.appendChild(qn);
    const sample = old ? old.findOne(n => n.type === 'TEXT' && n.hyperlink) : null;
    await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
    for (const l of links) {
      const t = sample ? sample.clone() : figma.createText();
      if (sample) await loadTextFonts(t); else { t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; }
      qn.appendChild(t);
      t.characters = l.name;
      t.hyperlink = { type: 'NODE', value: l.id };
      t.textDecoration = 'UNDERLINE';
    }
    if (!old) R.warnings.push('快捷導覽：Core 沒有發布「快捷導覽」元件，同檔也沒有可沿用的快捷導覽，已用 auto layout 文字連結');
    qn.x = tops[0].x; qn.y = top - 256 - qn.height;
    R.sections.quickNav = qn.id;
  }
  // 8) 封存舊 Section：移入 _封存--<說明>，放到頁面最右側
  if (archive.length) {
    const ar = figma.createSection(); ar.name = '_封存--' + (spec.archiveNote || (feature + ' 舊版 ' + date)); page.appendChild(ar);
    let y = 100;
    for (const id of archive) {
      const n = await figma.getNodeByIdAsync(id); if (!n) { R.warnings.push('archive：找不到 ' + id); continue; }
      ar.appendChild(n); n.x = 100; n.y = y; y += n.height + 128;
    }
    fitSection(ar);
    let right = 0; for (const n of page.children) if (n !== ar) right = Math.max(right, n.x + n.width);
    ar.x = right + 256; ar.y = top;
    R.sections.archive = ar.id;
  }
  R.topIds = tops.map(t => t.id);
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
