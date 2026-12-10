# Asset Studio — 畫面 JSON 格式 v0.9（Hub Manager「生成畫面」）

AI 產生畫面時**只輸出這份格式的 JSON**。Figma 外掛 Backoffice Design Hub Manager v1.4.0 以上的「生成畫面」分頁會用它建立真正的 Library Instance（原 Backoffice Screen Builder 已併入）。

- 元件選用規則見 `asset-studio-registry-v0.1.md`。
- 頁面 ID 見 `asset-studio-nav-map.md` 與下方「平台後台頁面 ID」。
- 交付稿的頁面類型盤點見 `design-types-survey-2026-11.md`。
- 外掛遇到格式外的值會回報錯誤，不會自行猜測。

**v0.9 新增**（外掛 v1.4.0）：
- 三種模式：從零生成、從模板生成 `from-template`、交付稿 `deliverable`。
- 一律排成 HM Section（Light／Dark × PC／Tablet／Mobile）。
- 表格改用 Hub 12px 元件。
- `component.hub`；`ref` 自動改用已收錄的 Hub 元件。
- `label`／`labelShort`／`themes`。
- 新增 `empty` 節點與 `dialog.node`。
- 生成後自動產生 QA 報告；可對照基底稿。

## 三種模式

| 模式 | JSON 根層 | 什麼時候用 |
|---|---|---|
| 從零生成 | 不寫 `mode`；單一畫面物件或陣列 | 新版型，從 Hub／Core 元件組起 |
| 從模板生成 | `"mode": "from-template"` | 新功能和既有畫面版型相同，只換內容與狀態（例：照平台角色管理做系統角色管理） |
| 交付稿 | `"mode": "deliverable"` | 把畫面整理成整套交付稿 Section（HM、User Flows、元件、畫面內容組件、userstory、快捷導覽），舊版封存 |

三種模式可以串接：先從零或從模板產出 HM，再選取該 HM 跑 `deliverable`。

## 根節點（從零生成）

```json
{
  "name": "營運總覽 — 今日",
  "label": "今日",
  "labelShort": { "mobile": "今日" },
  "page": "platform.overview",
  "devices": ["pc", "tablet", "mobile"],
  "themes": ["light", "dark"],
  "shell": { "type": "platform-backend", "width": 1600, "appTitle": "平台後台", "footer": "© 2025 XXX Ltd." },
  "children": [ /* 內容節點，依序放在主內容區 */ ],
  "dialog": { /* 選填：疊在畫面上的彈窗，見「彈窗」 */ }
}
```

- `page`：頁面 ID。外掛依此**自動**展開側邊選單並選取該頁、產生麵包屑、填入卡片標題。請一律提供 `page`，不要自己寫 breadcrumb 和 card.title，除非需要不同於選單的文字。
- `devices`：省略時只產生 `pc`。
- `themes`（v0.9）：`["light"]` 或 `["light", "dark"]`。省略時依外掛面板「同時產生 Dark」，預設勾選。
  - Dark 是 Light 的複本：Color Mode＝Dark 設在畫面框上（說明標籤不設），名稱加「 — Dark」，遮罩改 `Black/black-alpha-60`。
  - 陣列時看第一個狀態的設定。
- `label`（v0.9）：畫面上方說明標籤的文字。省略時取 `name` 最後一段（「營運總覽 — 今日」→「今日」）。
- `labelShort`（v0.9）：各裝置的短標籤，例 `{ "tablet": "預設畫面", "mobile": "預設畫面" }`。Tablet 約 12 字、Mobile 約 6 字內。
- `hm`（選填）：HM Section 名稱。省略時為 `HM_<平台後台｜系統後台>-<頁名>--<YYYY/MM/DD> 修正`。
- `shell.type`：`system-backend`（系統後台）或 `platform-backend`（平台後台）。
  - 兩者的頂部列、Footer 相同。
  - 側欄依後台使用各自的 Core 具名選單元件，依 `page` 自動展開群組並選取子頁（見智庫 `registry/v1.0/sidebar-navigation.md`）。
  - `shell.footer` 省略時為「© 2025 XXX Ltd.」。
- `shell.user`：側欄使用者資訊卡 `{ name, mail, role }`。省略時填範例資料：
  - 系統後台：admin01／admin01@example.com／Admin Group
  - 平台後台：pa_finance／pa_finance@example.com／平台A｜財務

### 產出位置與排版（v0.9）

建立後一律排成一個 HM Section，放在目前頁面現有內容右邊 256、頂端對齊。數值依《畫布排版指南》：

| 項目 | 數值 |
|---|---|
| 裝置 Section | `Light--PC`、`Light--Tablet`、`Light--Mobile` 一列，間距 36，頂部對齊。`Dark--…` 在下方一列，與 Light 間距 128，同裝置左側對齊 |
| Section 內距 | 100 |
| 裝置框 | 橫向換行，間距 36。一列最多 PC 2、Tablet 4、Mobile 7 張 |
| 每張畫面 | 包裝框（名稱＝標籤）＝說明標籤（高 92、Semi Bold 18、base-800、置中）＋畫面 |

### 平台後台頁面 ID

| 群組 | 頁面 | page |
|---|---|---|
| （獨立項目，無子頁） | 營運總覽 | `platform.overview`（麵包屑「首頁 › 營運總覽」） |
| 報表查詢 | 事件報表 | `platform.report.event` |
| 報表查詢 | 會員注單 | `platform.report.member-bets` |
| 報表查詢 | 對帳報表 | `platform.report.reconciliation` |
| 報表查詢 | 跨站賠付報表 | `platform.report.cross-site` |
| 帳號管理 | 帳號管理列表 | `platform.account.list` |
| 帳號管理 | 角色管理列表 | `platform.account.roles` |
| （選單外，從使用者資訊卡進入） | 個人設定 | `platform.profile` |

系統後台 v0.7 起的變動：
- 新增 `report.bet-history`（投分歷史紀錄）、`report.cross-site`（跨站賠付報表）、`database.image-paths`（圖片路徑管理）。
- 「商戶服務」改名「平台服務」（page 仍為 `merchant.event-visibility`）。
- 新增 `system-account.roles`（角色管理列表）、`system.profile`（個人設定）、`settings.futures-rate`（Futures 匯率紀錄）。

### 共通

- `width`、`pad`、`gap` 可依裝置給值：`{ "pc": 280, "tablet": "fill", "mobile": "fill" }`。
- JSON 根節點可以是**陣列**：同一功能的多個狀態（正常、無資料、更新失敗…）一次貼上，排在同一個 HM 裡。

## 裝置規則（設計師確認，2026-11-17）

| | PC 1600 | Tablet 768 | Mobile 360 |
|---|---|---|---|
| 側邊選單 | 有（300，自動選取 page） | 無 | 無 |
| 麵包屑 | 有 | 有 | **無** |
| 內容區內距 | 32 | 32 | 16／20 |
| 卡片標題列 | 標題＋右側按鈕 | 標題＋右側按鈕 | **只有標題**；按鈕改成標題下方滿版（主要按鈕在上） |
| 左側篩選區 `panel` | 左側 272，表格工具列自動加「< 篩選」 | 改為表格上方的篩選區，最上方是「篩選器」收合列 | 同 Tablet |
| 篩選群組／篩選列欄位 | 依原寬度（filterbar 240） | **每列 2 個** | **每列 1 個** |
| 分頁籤 `tabs` | 依內容寬度 | 同 PC | **平分整列** |
| 統計摘要 `stats` | 一列 | 自動換行 | 自動換行 |
| 表格 | 欄寬平分；超出時裁切，操作欄固定右側 | 同左 | 依內容量固定欄寬，補滿可視寬度；放不下就裁切 |
| 分頁 | 分頁置中＋筆數靠右 | 同 PC | **只有分頁**：箭頭＋1–3 頁，置中 |
| Footer | Footer--pc | Footer--pc | Footer--mobile |

**高度**：內容在 900 內就固定 900，卡片撐滿；空狀態用 `empty` 在內容區置中。超過 900 依內容實際高度，並列入警告。

## 後台頁面版型規則（設計師確認，2026-11-17）

### 1. 主要功能按鈕 → 卡片標題列右側

新增、匯入等**頁面層級的主要操作**，電腦版一律放在卡片標題列右側（`card.actions`），不要放在表格工具列。
- 主要功能用 `button.primary`：主題色，對應 header 的 Button 2，在最右側。
- 次要功能用 `button.secondary`，對應 Button 1。

```json
{ "type": "card", "back": true, "actions": [ { "use": "button.primary", "label": "新增事件主類別", "icon": "add_circle" } ], "children": [ ... ] }
```

- `back: true`：標題左側顯示返回鍵（子頁面、從上層進入的管理頁）。
- `actions`：最多 2 個，`use` 只能是 `button.primary` 或 `button.secondary`，各一個。

### 2. 篩選器兩種形式，依功能類別決定

| 情況 | 版型 | 寫法 |
|---|---|---|
| 有**性質相近、可歸為一組**的篩選條件 | **左側篩選區**：搜尋框＋有標題的篩選群組，可收合 | `card`（預設 row）→ `panel`（search ＋ `group`）＋ `main`（table） |
| 篩選條件**各自獨立、沒有分組** | **上方篩選列**：欄位橫向攤開，每個欄位上方有標籤 | `card` 設 `"direction": "column"` → `filterbar` ＋ `table` |

- 用左側篩選區時，外掛會**自動**在表格上方工具列加入「< 篩選」收合鈕：有分頁籤時放在分頁籤右邊，否則放最前面。
- 篩選群組標題列固定為：篩選圖示＋標題＋收合箭頭＋分隔線。`"collapsed": true` 可產生收合狀態畫面。

### 3. 表格

見下方「table」。重點：
- 一般資料表用 Hub 12px 儲存格。
- 含狀態／標籤欄、勾選或操作欄的表格，暫時沿用 DataTable，外掛會列警告。

### 4. 分頁籤列表（事件管理列表、事件參數管理）

在表格上方工具列放分頁籤，下方可接統計摘要列；需要批次操作時表格加 `select`，批次按鈕放 `card.actions`。

```json
{ "type": "main", "children": [
  { "type": "toolbar", "children": [
    { "type": "tabs", "items": [ { "label": "已上架事件", "count": 24 }, { "label": "未上架事件", "count": 8 }, { "label": "待結算事件", "count": 3 } ], "selected": 0 }
  ] },
  { "type": "stats", "items": [
    { "label": "投分中事件數", "value": 1, "tone": "success" },
    { "label": "等待投分事件數", "value": 1, "tone": "warning" },
    { "label": "結算中事件數", "value": 1, "tone": "info" },
    { "label": "結束投分事件數", "value": 1, "tone": "neutral" }
  ] },
  { "type": "table", "select": true, "...": "..." }
] }
```

- `tabs.items`：字串或 `{ label, count? }`；沒有 `count` 就不顯示筆數徽章。`selected` 為目前分頁的索引（預設 0）。
- `stats.items`：
  - `label` 結尾自動補「:」。
  - `tone`：success（綠）／warning（琥珀）／info（青）／neutral（灰）／danger（紅）。
- 元件：Core「Tab & Stat--System backend」的 `Tab/Item`、`Stat/Item`。

### 5. 儀表板（design-types 第 7 類，v0.9）

範例是營運總覽：`card`（`direction: "column"`）裡放多個 `block`，block 內是「區塊標題＋說明」、指標卡、趨勢圖、表格。

- block 開頭的 `text`（`style: "section-title"`）與緊接的 `text`（`style: "caption"`）會合成一組「區塊標題」，間距 2。
  - 標題：Semi Bold 600/14、base-800
  - 說明：Medium 500/10、base-500
- 儀表板卡片內距／間距 20（手機 16）；直向堆疊列預設間距 16。
- `select` 在 PC 橫列中固定寬 240，在手機或直向排列時滿版。
- 指標卡、趨勢圖等用 `component`；載入中、資料延遲、部分失敗用元件的 variant 表達。

## 彈窗 `dialog`

外觀依交付稿：
- 黑色 30% 遮罩蓋滿畫面；Dark 版自動改 60%。
- 彈窗水平置中，垂直置中於 min(畫面高, 1000)（Mobile 800）。
- 彈窗比畫面高時，畫面改成固定高：彈窗高＋80。
- 寬度：PC／Tablet 344，Mobile 320。
- 結構：標題列（標題＋關閉）＋內容區（內距 12、間距 12）＋按鈕列。元件全部來自 Core 的 Dialog--System backend。

三種用法：

1. **疊在既有畫面上（最常用）**：JSON 只有 `dialog`、沒有 `children`。
   - 先在 Figma 選取要疊加的畫面（可同時選 PC／Tablet／Mobile）。
   - 外掛會在下方複製一份再加上彈窗，原畫面不動；裝置依畫面寬度自動判斷。
2. **連同畫面一起產生**：在一般畫面 JSON 加上 `dialog`。
3. **現成的彈窗元件**（v0.9；v1.4.8 起可加 `height: { pc, tablet, mobile }` 固定高度）：`"dialog": { "node": { "type": "component", "ref": "系統角色權限概況（候選）", "variantByDevice": { "pc": "裝置=PC", "mobile": "裝置=Mobile-權限概況" } } }`。
   - 遮罩照常產生，元件置中。
   - `variantByDevice` 的值可以是物件，也可以是「屬性=值」字串。

```json
{
  "name": "平台帳號管理列表 — 停用帳號",
  "dialog": {
    "title": "停用帳號",
    "content": [
      { "type": "field", "label": "帳號", "value": "admin_01" },
      { "type": "radio", "items": ["立即停用", "排程停用"], "selected": 0 },
      { "type": "input", "label": "停用原因", "placeholder": "請輸入停用原因" }
    ],
    "buttons": [ { "label": "取消" }, { "label": "停用", "tone": "warning" } ]
  }
}
```

| content type | 欄位 | Core 元件 | 用途 |
|---|---|---|---|
| `hint` | `text` | alert-title--dialog | 驚嘆號＋說明文字 |
| `title` | `text` | content--dialog（title） | 區塊小標題 |
| `field` | `label`, `value` | content--dialog（Default） | 名稱（左）＋值（右） |
| `options` | `items`（字串或 `{label, danger}`）, `selected?` | Item--dialog | 操作選單清單；選取項顯示勾選，`danger` 為紅字 |
| `radio` | `items`, `selected` | radio--dialog | 單選 |
| `checkboxes` | `items`, `label?` | item--group | 複選；有 `label` 時為灰底群組。最多顯示 3 項，超過顯示捲軸 |
| `input` | `placeholder`, `label?`, `value?` | Input + Select | 輸入框 |
| `details`（外掛 v1.5.5） | `items: [{ label, value, kind }]` | Hub detail-info-row（位置=上/中/下）＋ detail-info-content | 詳細資訊清單，有外框與分隔線（同帳號詳細資訊）。`kind`：text、number、datetime、profit+、profit-、yes、no、enabled、disabled |
| `outcome` | `result` | outcome--dialog | 結果圖示＋訊息；`result` 必須是元件內已有的文字（上架成功、儲存成功、事件新增失敗…） |
| `text` | `text` | — | 一般文字 |

- `buttons`：最多 2 個，省略時為「取消／確認」。
  - `tone`：`default`（取消、關閉）、`active`（確認、下一步，主題色）、`warning`（刪除、停用等危險操作，紅色）。
  - `disabled: true` 為停用狀態。
- 按鈕 PC／Tablet 置中，Mobile 一律平分滿版。
- 四種常見彈窗：
  - **選項選擇**：options＋取消/確認
  - **列表選擇**：checkboxes 或 radio
  - **確認危險操作**：field＋warning 按鈕
  - **結果提示**：outcome＋關閉

## 節點類型

| type | 欄位 | 說明 |
|---|---|---|
| `card` | `title?`, `back?`, `actions?`, `children`, `direction?: "row"/"column"`, `pad?`, `gap?` | 內容卡片 |
| `panel` | `children`, `width?`（預設 272）, `collapsed?` | 左側篩選區（平板／手機改為上方篩選區） |
| `group` | `title`, `children`, `collapsed?` | 篩選群組（放在 panel 內） |
| `main` | `children` | 卡片右側主區 |
| `filterbar` | `children`（search／select） | 上方篩選列，電腦版欄位寬 240 |
| `toolbar` | `children` | 表格上方工具列（分頁籤、次要操作；左側篩選區時自動含收合鈕） |
| `tabs` | `items`, `selected?` | 分頁籤列（放在 toolbar 內） |
| `stats` | `items` | 統計摘要列（放在 toolbar 之後、table 之前） |
| `panel-toggle` | `collapsed?` | 篩選區收合鈕（通常自動產生） |
| `search` | `placeholder`, `label?`, `icon?`（預設 person） | 搜尋框；在 filterbar 中請給 `label` 與 `"icon": "search"` |
| `select` | `label`, `value` | 下拉選單 |
| `button` | `use`, `label?`, `icon?` | 按鈕 |
| `table` | 見下方「table」 | 表格 |
| `pagination` | `summary?` | 分頁（置中）＋筆數說明（靠右，手機不顯示）。**放在根 `children`、緊接在 `card` 之後，不要放進 card 裡**，外掛會把它貼齊畫面底部 |
| `breadcrumb` | `items` | 通常由 `page` 自動產生 |
| `text` | `text`, `style?` | 純文字。`style`：`section-title`（600/14）、`caption`（500/10、base-500）、`title`、`group` |
| `row` / `column` | `children`, `name?`, `gap?`, `pad?`, `width?`, `height?: "fill"`, `fill?: "bg"`, `border?: "all"`, `radius?`, `stack?`, `wrap?`, `justify?`, `align?` | 一般排版容器。`stack: true`＝手機改直向（也可給裝置陣列）；`wrap: true` 換行；`justify: "between"` 兩端對齊；`align: "center"` 垂直置中 |
| `block` | `children`, `name?`, `gap?` | 儀表板白底區塊（外框、圓角 6，內距 PC 20／手機 16） |
| `component` | `key`、`hub`、`ref` 或 `nodeId`；`variant?`, `variantByDevice?`, `props?`, `texts?`, `width?` | 引用元件，見下方。`nodeId`＝同檔案任何 Page 的本地元件（v1.4.5） |
| `empty`（v0.9） | `text?`, `minHeight?`（預設 240） | 空狀態：撐滿剩餘高度，文字水平垂直置中 |

### component 解析順序（v0.9）

1. `key`：Hub／Core 的 componentKey 或 componentSetKey。
2. `hub`：Hub canonicalId（例 `"platform-overview-kpi-card"`），從 Hub 指紋索引取得 key。Hub 那一頁要先在 Hub 檔「加入 Hub 指紋索引」。
3. `ref`：候選元件名稱（例 `"overview-kpi-card（候選）"`），依序：
   1. 候選已收錄進 Hub（指紋索引裡有 canonicalId＝名稱，或以「-名稱」結尾）→ 自動改用 Hub，報告計入「Hub」。
   2. 目前頁有同名的本地元件。
   3. `_封存/` 下的同名本地元件（會列警告）。
   4. 都找不到 → 錯誤。

`props` 設文字／布林屬性（鍵名不用寫 `#id`）；`texts` 依圖層名稱改文字。

### button.use

`button.primary`、`button.secondary`、`button.secondary.compact`、`button.icon`、`button.icon.compact`（圖示按鈕必須給 `icon`）

### icon 名稱

`add` `add_circle` `edit` `delete` `refresh` `sync` `search` `filter` `download` `upload` `close` `more` `view` `settings` `info` `person` `back` `arrow_up` `arrow_down` `arrow_left` `arrow_right`

## table

欄位用 `key`（資料鍵）＋`title`（表頭文字）＋`kind`，`rows` 是以 `key` 為鍵的物件（**不是陣列**）：

```json
{ "type": "table", "name": "站點表格", "minColWidth": 72, "pageSize": 10,
  "columns": [
    { "key": "site", "title": "站點", "kind": "text" },
    { "key": "amt", "title": "交易總額", "kind": "number" },
    { "key": "cnt", "title": "交易筆數", "kind": "number" }
  ],
  "rows": [ { "site": "站點 A", "amt": "58,188.00", "cnt": "1,455" } ] }
```

### v0.9：Hub 12px 表格（預設）

欄位只有 `text`／`number`／`profit`／`datetime`，而且沒有 `select`、`actions` 時，表格用 Hub 元件：
- 表頭：`report-column-header`，700/12，高 40。
- 內容：`report-identifier-and-value`，600/12。

| kind | 儲存格值 | Hub 類型 |
|---|---|---|
| `text` | 字串；空值 `-` | 名稱／無名稱 |
| `number` | 「58,188.00」→ 數值 58,188＋數值2 00；「1,455」→ 不顯示小數；空值 `-` | 數值／無數值 |
| `profit` | 「+1,200.00」「-300.00」 | 盈虧-正／盈虧-負／無盈虧 |
| `datetime` | `YYYY-MM-DD HH:mm:ss` | 時間 |

- **表頭**：`report-column-header` 的「類別」有和 `title` 同名的 variant 就直接用。
  - 已有的類別：幣別、淨輸贏、淨輸贏 (USDT)、匯率、條件%、結算金額 (USDT)、商戶、投分、派彩、應付、應收、站點、交易總額、交易筆數。
  - 沒有同名 variant 時，數值欄用「投分」、文字欄用「商戶」，再覆寫文字；報告列為「共用層代用」，之後建議在 Hub 新增該類別。
- **欄寬**：
  - PC／Tablet：平分。
  - Mobile：依內容量固定欄寬（不小於 `minColWidth`，預設 120；3 欄建議 72），放得下時補滿可視寬度，放不下就裁切成橫向捲動並警告。
  - 表格區一律開 clip。
- `pageSize`（預設 10）：資料超過時只畫第一頁，表格下方加分頁。`total` 可指定總筆數。
- `loading: true`：保留表頭，資料列換成 3 列骨架。
- `emptyRow: true`：沒有資料時保留表頭，顯示一列「-」。
- `name`：表格框名稱（預設「表格」；營運總覽交付稿用「站點表格」）。

### DataTable（10px，過渡用）

有 `status`／`badge` 欄、`select`、`actions`，或指定 `"source": "datatable"` 時，沿用 DataTable，並警告「表格字級規則要求 12px」。

| kind | 儲存格值 | 呈現 |
|---|---|---|
| `status` | `{ "text": "已啟用", "tone": "success" }` | tone：success／danger／warning／neutral |
| `badge` | `{ "text": "TH1", "color": "Orange Soft" }`；無值填 `"-"` | color：Primary／Green／Orange／Purple／Red／Yellow／Sky／Pink／Rose／Amber + ` Soft` |

- `actions: true`：最右側加「操作」欄（三點選單，固定右側）。`sortable: true`：表頭顯示排序圖示。
- `width` 省略則平均分配剩餘寬度。
- `state`：default／hover／selected。`select: true` 時 `checked` 決定勾選。
- **沒有資料就填 `-`，不要省略欄位**（缺少會列入警告）。

## 從模板生成 `from-template`（v0.9）

模板必須在目前檔案。插件不能跨檔讀取，請先把模板畫面複製貼進來。

```json
{
  "mode": "from-template",
  "template": { "selection": true },
  "devices": ["pc", "tablet", "mobile"],
  "feature": "系統帳號-角色管理列表",
  "backend": "system",
  "shell": { "type": "system-backend" },
  "states": [
    { "name": "預設畫面", "label": "角色管理列表 - 預設畫面", "labelShort": { "tablet": "預設畫面", "mobile": "預設畫面" },
      "ops": [
        { "op": "texts", "map": { "平台角色管理列表": "角色管理列表" } },
        { "op": "nav", "page": "system-account.roles" },
        { "op": "swap", "find": { "componentSetKey": "<舊 key>" }, "to": { "key": "<新 key>", "keepVariant": true } },
        { "op": "props", "find": { "name": "role-management-table-row" }, "set": { "Show 帳號數": true } },
        { "op": "rows", "find": { "componentSetKey": "<新 key>" }, "data": [ { "角色名稱": "客服主管", "帳號數": "3" } ] }
      ] },
    { "name": "操作 → 顯示權限概況", "base": "預設畫面",
      "ops": [ { "op": "dialog", "node": { "type": "component", "ref": "系統角色權限概況（候選）", "variantByDevice": { "pc": "裝置=PC", "tablet": "裝置=Tablet", "mobile": "裝置=Mobile-權限概況" } } } ] }
  ]
}
```

### template

二選一：
- `selection: true`：在 Figma 選取模板畫面，可同時選 PC／Tablet／Mobile。依寬度判斷裝置：≥1200 PC、≥600 Tablet、其他 Mobile。選到「說明標籤＋畫面」包裝框也可以。
- `nodeId` 或 `nodeIds: { pc, tablet, mobile }`：同檔案的節點。
- （外掛 v1.5.1）每個狀態也可以有自己的 `template: { nodeIds }`，從不同的模板畫面複製（例：空狀態直接用模板的空狀態畫面）。所有狀態都有自己的 `template` 或 `base` 時，根層 `template` 可省略。狀態的模板缺少某個裝置時，該狀態不產生並報錯。

### states

- 每個狀態、每個裝置各 clone 一份再依序套 `ops`；模板本身不會被改。
- `base`：以同一批前面已產生的狀態為底，例如彈窗疊在「預設畫面」上。
- 有任何 `find` 找不到，或數量和 `expect` 不符：該狀態整個不產生（所有裝置），報錯，不猜。
- 產生完一樣排成 HM Section（Light／Dark），HM 名稱用 `feature`。
- 檔案裡有基底指紋時，會自動對照基底稿一次。

### find

1. `componentSetKey`／`componentKey`／`canonicalId`：找 main component 屬於該 key 的實例（canonicalId 經 Hub 指紋索引換成 key）。可再加 `name`。
2. `text`（外掛 v1.5.13）：看得到的文字（例 `"新增角色"`）。目標是最近一層名稱含 button／按鈕 的祖先，沒有就是文字本身。拿掉模板上規格沒有的按鈕：`{ "op": "remove", "find": { "text": "新增角色" } }`。
3. `name`：圖層名稱。選填：
   - `index`：取第幾個，從 0 開始。
   - `within`：限定在某個祖先名稱內。
   - `expect`：預期數量。
- `path`：從畫面根往下的圖層名稱，用 / 分隔，例 `"Content/Content/Group/Content"`；`root: true`＝畫面本身（v1.4.8）。
- 預設**排除祖先是實例的節點**（例：表格右側「操作」黏欄裡也包著 row 實例）。需要時用 `"nested": true` 開啟。

### ops

| op | 欄位 | 行為 |
|---|---|---|
| `texts` | `map`，選填 `find` | 全畫面（或範圍內）可見文字的子字串替換 |
| `nav` | `page` | 重建側欄選單（保留使用者資訊卡）、換麵包屑；側欄框要叫「Sidebar」 |
| `swap` | `find`, `to.key` 或 `to.hub`（canonicalId，外掛 v1.5.9）, `to.variant?`, `to.keepVariant?` | 換元件。換前記下 layoutPositioning、x、y、尺寸、layoutGrow、min／max，換後還原。外掛 v1.5.12 起預設沿用原本的 variant（例：資料列 背景=白底／黑底 交錯），不要沿用時寫 `keepVariant: false`；新元件沒有同名 variant 時用預設 |
| `props` | `find`, `set` | 設元件屬性；鍵名自動補 `#id` |
| `rows` | `find`（資料列實例）, `data` | 依資料列數增減，照原本列的重複規律（白灰交錯）複製。每列依鍵設屬性；沒有同名屬性時改同名文字圖層 |
| `remove` | `find` | 刪除。外掛 v1.5.13：目標在實例裡（例：卡片標題列 header 實例裡的按鈕）時改成隱藏；v1.5.14：刪除後外框變空（例：手機版只裝按鈕的 Group Button）時一起拿掉 |
| `columns` | `header`、`rows`（find）, `columns`, `candidate` | 換欄位（外掛 v1.6.0）。以模板表頭／資料列的元件為底，複製整組 variant 做成本頁候選元件，照 `columns` 重排、複製、刪除欄位後換上畫面（沿用原本 variant）。候選放在「候選元件--換欄位」Section，審核後收錄進 Hub。詳見下方 |
| `insert` | `after`／`before`／`into`（皆為 find）, `node` | 插入一個從零生成格式的節點（`component`、`text`…） |
| `empty` | `find`（列容器）, `title`, `desc` | 移除資料列（保留表頭）、放 Core Alert 空狀態，隱藏分頁與「操作」黏欄 |
| `dialog` | `node`（元件）或 `dialog`（彈窗格式） | 加遮罩＋彈窗，擺法同「彈窗」 |
| `layout` | `find`, `set`, `effectsFrom?` | 設定框的排版屬性（layoutSizing、padding、itemSpacing、clip、ABSOLUTE 位置、約束、名稱、`fill` 變數名稱）；`effectsFrom` 複製另一個節點的陰影（v1.4.8） |
| `label` | `text` | 改畫面上方說明標籤 |

- 每個 op 可加 `"devices": ["pc", "tablet"]`，只套用在指定裝置（例：PC 移除操作黏欄、Mobile 換新增按鈕）。（外掛 v1.4.5）
- `rows` 的資料鍵可寫「名稱[序號]」，改第幾個同名文字圖層，序號從 0 起、依圖層順序。例：`"YYYY[1]": "2026"`、`"00[3]": "09"`。
- `empty` 可加 `"variant": "Property 1=沒有資料結果"` 指定 Core Alert 的 variant。
- `rows` 可加 `"reset": true`：先清掉模板資料列的覆寫（例：某一列的日期欄被換成「-」），再填資料。（v1.4.7）

#### columns（換欄位，外掛 v1.6.0）

Hub 沒有欄位剛好符合的資料列／表頭時用。不要從零畫，也不要 Detach 畫面上的實例：外掛會複製模板用的元件（整組 variant），改完欄位存成候選元件，再把畫面上的表頭和資料列換成候選。

```json
{ "op": "columns",
  "header": { "canonicalId": "role-management-table-header" },
  "rows": { "canonicalId": "role-management-table-row" },
  "candidate": "login-device",
  "columns": [
    { "from": "帳號" },
    { "from": "角色", "title": "裝置名稱", "field": "裝置名稱", "width": 160 },
    { "from": "角色", "title": "IP", "field": "IP" },
    { "from": "狀態" }
  ] }
```

- `columns`：新表格由左到右的欄。`from` 是模板表頭上看得到的欄標題（完全相同優先，其次包含），或從 0 起的欄序號。同一欄可以用兩次（複製），沒列到的欄刪除。
- `title`：表頭新標題；沒寫就沿用。`field`：資料列這一欄的圖層與文字圖層改名，後面的 `rows` 就能用這個鍵填資料（例 `{ "IP": "203.0.113.5" }`）。`sample`：候選元件裡的示意文字。`width`：這一欄的最小寬（表頭與資料列一起設，才會對齊）。
- `candidate`：候選名稱。字串時表頭叫 `<candidate>-table-header（候選）`、資料列叫 `<candidate>-table-row（候選）`；也可寫 `{ "header": "...", "rows": "..." }`。頁面上已有同名候選時直接沿用（要重做先刪掉）。
- 表頭和資料列的儲存格要一一對應（同樣的欄數與順序，絕對定位的黏欄不算）。
- 只寫 `header` 或只寫 `rows` 也可以；`from` 用文字時一定要有 `header`。
- 手機版若是卡片式資料列（欄位不是左右排），用 `"devices": ["pc", "tablet"]` 限定。

`texts` 與 `rows` 會自動記成「預期差異」，對照基底稿時不列為錯誤。

## 交付稿 `deliverable`（v0.9）

先選取畫面（可多選三裝置、多個狀態），或選取一個已排好的 HM Section（例：從模板生成的結果），再貼上：

```json
{
  "mode": "deliverable",
  "backend": "system",
  "feature": "系統帳號-角色管理列表",
  "date": "2026/12/02",
  "suffix": "修正",
  "screens": { "selection": true },
  "dark": true,
  "extras": ["user-flows", "components", "content-components", "userstory", "quick-nav"],
  "userstory": [ { "h": "角色管理列表" }, { "p": "管理員可以檢視、新增、編輯角色。" } ],
  "flows": [ { "title": "點操作 → 顯示權限概況", "result": "操作 → 顯示權限概況" } ],
  "archive": ["<舊 HM Section id>"],
  "archiveNote": "角色管理 2026/11 版"
}
```

產出（命名照 Daigu 手做稿）：

| Section | 內容 |
|---|---|
| `HM_<後台>-<feature>--<date> <suffix>` | Light／Dark × PC／Tablet／Mobile。Dark 依檔案裡既有 Dark Section 的變數模式；沒有就用 Core Color Mode＝Dark |
| `User Flows/Story-<feature>` | 子 Section「User Flows」。每個 `flows` 一張 step 卡，結構照同檔既有 User Flow 的 step 複製；`result` 指向狀態名稱，放 PC 與 Mobile 結果畫面 |
| `元件` → `元件--<feature>--Light`／`--Dark` | 攤開畫面實際用到的 Hub／Core 實例與候選元件，依元件組去重 |
| `畫面內容組件` | 每個彈窗一組 `<名稱>--Light`／`--Dark`。各含一個虛線框：dash 10/5、圓角 5、內距 20、間距 36，框名寫元件名稱 |
| `📌 userstory <後台> - <feature>` | `userstory` 段落：`h`＝Bold 700/12、`p`＝Medium 500/12 |
| `快捷導覽` | 每個 Section 一個文字連結，放在所有 Section 上方 256 |
| `_封存--<archiveNote>` | `archive` 列的舊 Section，以及被重新組合的舊 HM，放到頁面最右側 |

頂層由左到右：userstory → HM → User Flows → 元件 → 畫面內容組件，彼此間距 128、頂部對齊（和排版整理、標準頁「跨站賠付報表」一致）。256 只用在：整組和頁面既有內容（不同功能）之間、`_封存--` 與左側內容之間、快捷導覽與下方 Section 之間。

`畫面內容組件` 內：Light 子 Section 排一列（間距 36），Dark 子 Section 排在 Light 區塊下方 128，每組 Dark 對齊自己的 Light。

交付稿產出後再跑「排版整理」應為 0 項（v1.4.13 起）。

## QA 報告與對照基底稿（v0.9）

- 生成後自動產生 QA 報告，分「錯誤」「提醒」兩級。檢查項目：
  - 自我檢查：重疊、超出 Section、裝置框溢出、頁首外框裁切、遮罩顏色與尺寸、彈窗在排版流、佔位字、平台後台禁用詞、PC 低於 900、Mobile 按鈕不等寬、文字超出卡片內距、浮動操作欄、表格區白底。
  - 文字超出按鈕／儲存格、未套 Core 文字樣式、舊用語、非 Library 實例、Mobile 按鈕不滿版、三裝置頁首外框不一致、結果彈窗沒有成功／失敗成對、列表沒有空狀態、快捷導覽連到不存在或封存的節點。
- 對照基底稿：
  1. 在基底稿匯出 `base-fingerprint.json`。
  2. 在目標檔比對，依「狀態名稱＋裝置」配對；配不到時用同裝置第一張。
  3. 差異分三級：錯誤（元件組、BOOLEAN、layoutSizing、陰影、Clip、重複序列不同）、提醒、預期差異。

### 已接受差異 `accept`（v1.4.11）

三種模式都可以在 JSON 根層加 `accept`，列出和對照組已知、不打算修的差異。符合的項目在對照基底稿與 QA 報告裡會改列「預期差異（已接受）」，不算錯誤。

```json
"accept": [
  { "path": "pagination", "note": "對照組分頁手動調成 1 頁" },
  { "state": "尚無角色", "device": "mobile", "what": "重複序列", "note": "對照組是隱藏資料列，插件是移除" }
]
```

欄位：`what`（差異類型）、`rule`（QA 規則）、`path`、`detail`、`device`、`state`、`note`。都是包含比對，`path`／`detail` 可以寫 `/正規表示式/`。只用在已確認的差異上，不要拿來掩蓋真正的錯誤。

## AI 產生規則

1. 只用本文件列出的 type、use、kind、tone、color、icon、op，以及選單對照表中的 page ID。
2. 先判斷篩選器形式（見版型規則 2），主要操作放 `card.actions`（見版型規則 1）。
3. 同一頁有多種資料狀態（已上架／未上架…）時用 `tabs`；頁面有狀態統計時加 `stats`。
4. 需要平板／手機版時加上 `devices`，**不要另寫一份 JSON**；裝置差異由外掛依「裝置規則」處理。同一功能的多個狀態寫成陣列，每個狀態給 `label`（必要時 `labelShort`）。
5. 交付稿預設要 Dark：根層寫 `"themes": ["light", "dark"]`。
6. 彈窗優先用「只有 dialog」的寫法，疊在使用者選取的畫面上；危險操作的確認按鈕用 `warning`。
7. 欄位類型對照：
   - 帳號／名稱／角色／站點 → text
   - 啟用狀態 → status
   - 平台／遊戲商／類別／發佈介面 → badge
   - 次數／筆數／金額 → number（金額帶兩位小數，筆數不帶）
   - 盈虧 → profit
   - 時間 → datetime
8. 候選元件已收錄進 Hub 時，優先寫 `hub: "<canonicalId>"`；不確定時寫 `ref`，外掛會自動改用 Hub。
9. 新功能和既有畫面版型相同時，用 `from-template`，不要從零重組。
10. 數值與業務規則不明時，用合理的示意資料，並在回覆中列出待確認事項。
11. 頁面不在選單對照表中時，不要自創 page ID：回報「需新增頁面」。
12. 先判斷是系統後台還是平台後台，`shell.type` 與 `page` 要屬於同一個後台；平台後台不放系統後台的審核等內部資訊。

## 已驗證

| 範例 | 版型 | 結果 |
|---|---|---|
| `platform-account.list` | 左側篩選區＋群組＋自動收合鈕 | 0 錯誤；設計師 Figma 實測成功 |
| `database.main-categories` | 返回鍵＋標題列主要按鈕＋上方篩選列 | 0 錯誤；設計師 Figma 實測成功（三裝置） |
| `platform-account.list`（pc／tablet／mobile） | 三裝置一次產出 | 0 錯誤；1600／768／360 × 900 |
| 彈窗 4 種（選項、複選＋提示、危險確認、結果） | 疊在既有畫面上，PC＋Mobile | 0 錯誤；與交付稿「其他操作」彈窗一致 |
| 分頁籤＋統計摘要 | PC／Mobile 元件測試 | 與交付稿事件管理列表一致；手機 3 個分頁籤平分 |
| v0.7 側欄（系統：報表紀錄 > 跨站賠付報表；平台：報表查詢 > 跨站賠付報表） | Core 具名選單元件 | 2026-11-30 MCP 實測，0 錯誤 |
| `platform-overview.screens.json`（營運總覽 10 狀態） | 儀表板＋Hub 表格＋Light／Dark | 外掛 v1.4.0 自動測試 0 錯誤；Figma 實測待 Daigu |

## 已知限制

- 若檔案匯入的 Core `header` 仍是舊版（按鈕組為空），外掛會改用 Library 按鈕組成標題列並提示警告；在檔案中接受 Library 更新即可改回 header 元件。
- 分頁總頁數固定為元件預設（/20）；手機版固定顯示 1–3 頁。
- 彈窗的 `outcome` 只能用元件內已有的訊息；新的結果訊息需先加進 Core 的 outcome--dialog。複選清單一次最多顯示 3 項。
- 手機版分頁籤以 3 個為上限（每個約 96 寬）；更多分頁籤時文字可能被裁切。
- 含狀態／標籤欄、勾選或操作欄的表格仍用 DataTable（10px），要等 Hub 有對應的 12px 元件。
- `ref`／`hub` 要用 Hub 時，Hub 的那一頁必須已加入指紋索引。
- Core 目前沒有發布「快捷導覽」元件：`deliverable` 會沿用同檔既有快捷導覽的文字樣式，沒有就用一般文字連結。
- `from-template` 的 `nav` 要求側欄框名稱為「Sidebar」（插件產生的畫面與多數手做稿都是）。
- 每個狀態自己的 `template.nodeIds` 必須和 JSON 在同一個檔案；Asset Studio 產生的從模板 JSON 要在模板所在檔案執行（可在同檔另開 Page），產出後再把 HM 搬到目標交付稿。
- `texts` 沒指定 `find` 時不改側邊選單（外掛 v1.5.3）；需要時加 `includeNav: true`。v1.5.13 起只略過裡面有 navigate 選單的 Sidebar；左側篩選區即使也叫 Sidebar，搜尋提示字等照常替換。
- 模板原文裡和模板功能有關的字（搜尋提示、篩選值、空狀態搜尋值、範例名稱）一律用 `texts` 換成新功能的用語並沿用原句型（例：「請輸入角色名稱」→「請輸入帳號或裝置名稱」），或用 `remove` 拿掉。
