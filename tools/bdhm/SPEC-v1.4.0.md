# BDHM v1.4.0 規格：從模板生成＋交付稿整套 Section（2026-12-02）

給實作的 Claude（新帳號）：本文件是 Daigu 確認的方向，請照此實作插件 v1.4.0。原始碼基準是 `tools/bdhm/`（v1.3.4）。

## 0. 原則（Daigu 確認）

- **整理與生成都由插件做，MCP 只用來審核**（截圖、唯讀查核）。不要把插件做不到的事改用 MCP 補，做不到就列進插件下一版。
- **設計稿的排版與呈現邏輯，必須和 Daigu 手做的設計稿一致**，數值依《Canvas Layout Guidelines v1.0》（`policies/v1.0/canvas-layout-guidelines.md`）。插件產出的 Section 結構、命名、間距、裝置排列、Light／Dark、彈窗擺法，以同一份交付稿裡既有的手做 Section 為準；沒有參照時才用本文件 §4 的預設值。
- 只用 Hub／Core 的 Library Instance；不 Detach、不重畫已有元件；舊內容移到 `_封存--`，不刪。
- 插件無法跨檔讀取：模板必須在目標檔案內（Daigu 先把模板畫面複製貼進來）。

## 1. 新增三個模式

| 模式 | 用途 | JSON 根欄位 |
|---|---|---|
| 從模板生成（`from-template`） | 新功能和既有畫面版型相同，只換內容與狀態（例：照平台角色管理做系統角色管理） | `mode`、`template`、`ops` |
| 交付稿 Section（`deliverable`） | 把畫面整理成交付稿整套 Section，並產生 Dark | `mode`、`feature`、`screens`… |
| 排版整理（`layout`） | 依畫布排版指南整理既有 Page（見 §4-1） | 插件 UI 操作，不需 JSON |

既有的「從零生成」（v0.8 格式）保留不變。三種模式可以串接：先 `from-template` 或從零產出 Light 畫面，再用 `deliverable` 組成整套 Section。

## 2. 從模板生成 `from-template`

```json
{
  "mode": "from-template",
  "template": { "selection": true },
  "devices": ["pc", "tablet", "mobile"],
  "states": [
    {
      "name": "預設畫面",
      "label": "角色管理列表 - 預設畫面",
      "labelShort": { "tablet": "預設畫面", "mobile": "預設畫面" },
      "ops": [
        { "op": "texts", "map": { "平台角色管理列表": "角色管理列表" } },
        { "op": "nav", "page": "system-account.roles" },
        { "op": "swap", "find": { "componentSetKey": "<舊 key>" }, "to": { "key": "efd9286d9ac4cfb0b1aee897cb63275635553952", "keepVariant": true } },
        { "op": "props", "find": { "name": "role-management-table-row" }, "set": { "Show 帳號數": true } },
        { "op": "rows", "find": { "componentSetKey": "efd9286d…" }, "data": [ { "角色名稱": "客服主管", "帳號數": "3" } ] }
      ]
    },
    {
      "name": "操作 → 顯示權限概況",
      "base": "預設畫面",
      "ops": [
        { "op": "dialog", "node": { "type": "component", "ref": "系統角色權限概況（候選）", "variantByDevice": { "pc": "裝置=PC", "tablet": "裝置=Tablet", "mobile": "裝置=Mobile-權限概況" } } }
      ]
    }
  ]
}
```

### template（模板來源，擇一）
- `selection: true`：使用者在 Figma 選取的畫面（可同時選 PC／Tablet／Mobile，依寬度判斷裝置）。
- `nodeId` 或 `nodeIds: { pc, tablet, mobile }`：同檔案的節點。
- 每個裝置各自 clone 一份模板再套 ops；`base` 表示以同一批次已產生的另一個狀態為底。

### find（找節點）優先順序
1. `componentSetKey`／`componentKey`／`canonicalId`（找 main component 屬於該 key 的實例）
2. `name`（圖層名稱）＋選填 `index`、`within`（限定在某個祖先名稱內）
- 預設**排除祖先是 INSTANCE 的節點**（例：表格右側「操作」黏欄裡也包著 row 實例），需要時用 `"nested": true` 明確開啟。
- 找不到、或找到的數量和 `expect` 不符 → 停止該狀態，報錯，不猜。

### ops

| op | 欄位 | 行為 |
|---|---|---|
| `texts` | `map`，選填 `find` | 全畫面（或範圍內）文字替換；只改可見文字，改前 loadFontAsync |
| `nav` | `page` | 依 `sidebar-navigation`／`shell-component-registry` 設定側欄群組與子頁、麵包屑 |
| `swap` | `find`, `to.key`, `to.variant?`, `keepVariant?` | `swapComponent`；**換前記下 layoutPositioning、x、y、尺寸、layoutGrow、min/max，換後還原** |
| `props` | `find`, `set` | `setProperties`；鍵名自動補 `#id` |
| `rows` | `find`, `data` | 依資料列數增減 row 實例（複製第一列），逐列設文字屬性／文字 |
| `remove` | `find` | 刪除（同一次呼叫刪除後不要再引用該實例的子層） |
| `insert` | `after`／`before`／`into`, `node` | 插入 v0.8 節點（`component`、`text`…） |
| `empty` | `find`（列容器）, `title`, `desc` | 移除資料列、放 Core Alert 空狀態、隱藏分頁與黏欄 |
| `dialog` | `node` | 依 §4 彈窗規則加 overlay＋彈窗（Mobile 按鈕滿版） |
| `label` | `text` | 改畫面上方情境標籤 |

### 注意（實作過的坑）
- `resetOverrides()` 會把 `layoutPositioning` 重設成 AUTO，用前記錄、用後還原。
- 換 Hub 表格列後，表格寬度不足時 row 設 FILL；Tablet／Mobile 表格框 clip。
- 下拉展開被下一張卡蓋住：父層 `itemReverseZIndex=true`。

## 3. 交付稿 Section `deliverable`

```json
{
  "mode": "deliverable",
  "backend": "system",
  "feature": "系統帳號-角色管理列表",
  "date": "2026/12/02",
  "suffix": "修正",
  "reference": { "sectionId": "<同檔手做的 HM Section，用來量排版>" },
  "screens": { "selection": true },
  "dark": true,
  "extras": ["user-flows", "components", "content-components", "userstory", "quick-nav"],
  "archive": ["<舊 HM Section id>"]
}
```

產出（缺一不可，命名照 Daigu 手做稿）：
1. `HM_系統後台-<功能>--<YYYY/MM/DD> 修正`：內含 `Light--PC`｜`Light--Tablet`｜`Light--Mobile`，`dark: true` 時第二列 `Dark--PC`｜`Dark--Tablet`｜`Dark--Mobile`。
   - Dark：clone Light Section，依檔案中既有 Dark Section 的 `explicitVariableModes` 逐一 `setExplicitVariableModeForCollection`。
2. `User Flows/Story-<功能>`：子 Section「User Flows」，step 卡片（標題文字＋觸發按鈕＋向下箭頭＋結果彈窗 PC&Tablet、Mobile）；結構照同檔既有 User Flow 的 step 複製。
3. `元件--<功能>--Light`（＋`--Dark`）：攤開畫面實際使用的 Hub／Core 實例與候選元件。
4. `畫面內容組件`：每個彈窗／下拉一個子 Section `<名稱>--Light`／`--Dark`，內含一個虛線框（dash 10/5、圓角 5、內距 20、間距 36，依畫布排版指南 §9；Daigu 2026-12-02 確認），框名寫用到的元件。
5. `📌 userstory <後台> - <功能>`：JSON 提供文字段落（H／P），套 Core 文字樣式（Bold 700/12、Medium 500/12）。
6. 快捷導覽：auto layout，用 Core「快捷導覽」元件；每項文字 `hyperlink={type:'NODE', value:<本頁 Section id>}`；放在所有 Section 上方。
7. `archive`：舊 Section 移入 `_封存--<說明>`，放到頁面最右側。

排列（v1.4.13 修訂，Daigu 2026-12-07）：
- 頂層由左到右 `📌 userstory` → `HM_` → `User Flows/Story` → `元件` → `畫面內容組件`，彼此間距 **128**、頂部對齊，和排版整理（§4-1）與標準頁「跨站賠付報表」一致。
- **256** 只用在：整組與頁面既有內容（不同功能）之間、`_封存--` 與左側內容之間、快捷導覽與下方 Section 之間。
- `畫面內容組件` 內：Light 子 Section 一列（間距 36），Dark 子 Section 在 Light 區塊下方 128，每組 Dark 對齊自己的 Light。
- 驗收：交付稿產出後再跑排版整理應為 0 項。

## 4. 排版規則（依 `policies/v1.0/canvas-layout-guidelines.md`）

畫布排版一律依《Backoffice Canvas Layout Guidelines v1.0》（智庫 `policies/v1.0/canvas-layout-guidelines.md`）；本節只列插件實作要用到的數值，衝突時以該文件為準。產生前仍先量同頁手做 Section（`reference`），手做稿有明確規律的例外（例：80 內距、60／63／111 特殊間距）照抄。

| 項目 | 數值（指南章節） |
|---|---|
| Section 內距 | 標準 100；原本 80 且有規律者維持 80；小型展示 48（§4） |
| Section 尺寸 | 寬＝內容最右＋右內距，高＝內容最底＋下內距；內容變更後重算（§4） |
| 同一功能內大型分類 Section 間距 | 128；獨立功能／流程群組 256；同列頂部對齊、同欄左側對齊；保留原有分類順序（§3、§5） |
| 裝置 Section | Light--PC → Tablet → Mobile 水平間距 **36**、頂部對齊；Dark 列在下，與 Light 間距 128；同裝置 Light／Dark 左側對齊（§6） |
| Section 內 Frame | 水平／垂直 36；不同操作分類 128；每列頂部對齊，下一列依前一列最高內容計算；不垂直置中（§7） |
| 展示容器 Auto Layout | Horizontal＋Wrap，Item／Row Spacing 36，Start／Start，高度 Hug（§11） |
| 標題與畫面 | 主要說明標題到畫面 36；小型狀態標籤到元件 12；標題水平置中於畫面（§8） |
| 元件展示 | 同類 36、不同分類 128、Light／Dark 同順序（§9） |
| User Flow | 無箭頭同類 36；有箭頭與說明 128；不同情境 128；獨立流程群組 256（§10） |
| 畫布過長 | 增加欄數（2～4 欄）用 Wrap 重排，不縮放、不刪內容（§12） |
| 列表「操作」欄 | 40 寬 Hug、ABSOLUTE、約束水平 Right（MAX）、垂直 Top（MIN）；X＝Content X＋Content 寬−16−40；Y＝表頭 Y；距捲軸 5.5；依各裝置實際表格寬計算，不複製固定 X（§13） |

以下為交付稿畫面本身的規則（不屬畫布排版，維持原規範）：

| 項目 | 規則 |
|---|---|
| 畫面寬 | PC 1600、Tablet 768、Mobile 360（常用值，不強制改既有 Frame） |
| PC 畫面高 | 最小 900：不足時畫面固定 900、Content FILL 讓卡片撐到 Footer 上方，空狀態等提示在內容區水平垂直置中；超過 900 照實際高度並在報告標出（Daigu 2026-12-02）。Tablet／Mobile 照內容高度 |
| 情境標籤長度 | Tablet 約 12 字、Mobile 約 6 字內（`labelShort`），避免撐寬 |
| 彈窗 | overlay 等於畫面大小、位置 0,0；彈窗水平置中，垂直置中於 `min(畫面高, 1000)`（Mobile 800）；彈窗比畫面高時畫面改固定高（彈窗高＋80） |
| Mobile 彈窗按鈕 | 一律滿版，兩顆平分 |
| 側欄使用者卡 | 範例資料，不留 name／mail／帳號類別 |

## 4-1. 第三個模式：排版整理 `layout`

把指南 §14 的 Audit → Classify → Plan → Execute → Verify → Report 做成插件功能，取代用 MCP 整理排版：
- 範圍：使用者勾選的 Page（沿用有效 Page 規則，跳過封存、歷史版本、Sketch、Wireframe、隱藏與鎖定圖層）。
- 只動 Section 的 X／Y／寬高、展示 Frame 的 X／Y、展示容器的 Auto Layout 屬性、符合 §13 的操作欄；不改產品 UI 內部、不縮放畫面、不改文字。
- 先輸出計畫（預計座標與 Section 尺寸、無法辨識的特殊排列）讓使用者確認，再執行；執行後重新讀取驗證並出報告（幾何驗證與需截圖確認的項目分開列）。
- 驗收：系統帳號檔角色頁 `10663:89360` 與帳號頁 `6020:32630`（2026-12-02 由 MCP 產出，裝置 Section 間距 128、頂層間距 400、修改角色 HM 高 86,736，皆不符指南）整理後符合指南、無重疊。

## 5. QA 報告（插件產出，Claude 用 MCP 截圖審核）

產出後插件輸出 JSON 報告，至少包含：
- 找不到的 find、數量不符的 op（逐條列出狀態、裝置）
- 文字溢出／裁切、未套 Core 文字樣式的文字
- 佔位字與舊用語（name、mail、帳號類別、平台、TH1、商戶…，清單可設定）
- 非 Library 的實例（main 不是 remote 且不是本頁候選元件）
- Section 重疊、快捷導覽連結指向不存在或 `_封存` 的節點
- 每個結果彈窗是否成功／失敗成對、每個列表是否有空狀態

## 5-1. 對照基底稿（自動偵錯「和基底稿不一致」）

2026-12-02 發現的錯誤（取消按鈕多了圖示、Mobile 按鈕沒滿版、資料列沒有白灰交錯、操作浮動欄沒有陰影）都是「沒有逐一比對基底稿的屬性」造成，固定規則抓不到（例：一般列表要交錯，但對帳、賠付報表刻意全白），所以要拿基底稿當答案比對。

### 流程
1. **匯出基底指紋**（在基底稿所在檔案）：選取基底畫面（可多選三裝置、多個狀態），插件輸出 `base-fingerprint.json`。
2. **比對**（在目標檔案）：貼上指紋 JSON，選取要檢查的畫面（或整個 HM Section），插件依「狀態名稱＋裝置」配對基底畫面後逐項比對，輸出差異報告。
3. 從模板生成（§2）完成後自動跑一次；Claude 用 MCP 只針對報告列出的差異截圖確認。

### 指紋內容（每張畫面）
- 結構路徑上每個實例：main component 的元件組名稱與 variant（key 不同檔可能不同，用元件組名稱＋variant 名稱比對；同一個 Library 元件則比 key）
- 公開屬性：VARIANT、BOOLEAN（含巢狀實例的 Show Left Icon 等）、INSTANCE_SWAP
- 版面：layoutMode、layoutSizingHorizontal／Vertical、layoutPositioning、itemSpacing、padding、寬度（相對父層比例）
- 外觀：effects（陰影）、fills 是否綁變數、clipsContent
- 模式：同一容器內重複實例的 variant 序列（例：資料列背景 白底→黑底→白底…）

### 差異報告分級
| 等級 | 例子 | 處理 |
|---|---|---|
| 錯誤 | 元件組不同、BOOLEAN 不同（多了圖示）、layoutSizing 不同（Mobile 按鈕不滿版）、effects 缺少（沒有陰影）、重複序列不同（沒有交錯） | 必修 |
| 預期差異 | 文字內容、資料列數、規格要求的新欄位／新狀態 | 列出，由 JSON 的 `expectDiff` 宣告後忽略 |
| 提醒 | 寬度差 2px 以上但不影響排版 | 列出 |

`from-template` 的 ops 會自動產生 `expectDiff`（例：`texts` 宣告的文字差異、`rows` 的列數差異），報告裡只剩「沒預期到的差異」。

### 另外加進 QA 報告的通用檢查
- 文字超出所在按鈕／儲存格寬度（裁切）
- Mobile 頁首按鈕組：兩顆時寬度相等、合計等於容器寬
- PC 畫面高度不足 900，或空狀態沒有在內容區置中
- 遮罩顏色不符主題（Light `Black/black-alpha-30`、Dark `Black/black-alpha-60`）或未綁變數
- 有框線＋圓角的卡片外框未開 Clip content（頁首卡片）
- 同一畫面 PC／Tablet／Mobile 的頁首外框（框線、圓角、Clip、填色）與 header 設定不一致
- 以上檢查的 MCP 版本見 `tools/figma-qa/qa-selfcheck.js`，實作時直接移植

## 6. 驗收測試

用系統帳號檔（`Jr9k7HAjqWyydr5UQTzO10`）重做「系統角色管理列表」，和 MCP 手動做的版本比對：
- 模板：平台角色管理列表畫面（Daigu 從平台帳號檔 `FnuZ1PKedbDbMEVK3L02X6` page `12305:94118` 複製貼進系統帳號檔的測試 Page）。
- 對照組：角色頁 `10663:89360` 的 `HM_系統後台-系統帳號-角色管理列表--2026/12/02 修正`（`10678:35465`）：預設、操作選單、操作→顯示權限概況、尚無角色、搜尋查無結果，Light／Dark × 三裝置。
- 通過條件：§5-1 對照基底稿報告 0 個錯誤；結構、命名、元件 key、文字與對照組一致；排版符合畫布排版指南（對照組本身的 128／400 間距不符指南，以指南為準）；QA 報告 0 錯誤；Dark 截圖正確。

## 8. 「生成畫面」跟上 rules v1.0.4～v1.0.6（RQ-2026-12-03-05）

營運總覽交付時，插件生成的畫面不符合最新規則，只能改用 MCP 補完。v1.4.0 一併處理以下幾點：

1. **Light／Dark 成對生成**：Dark 用 Color Mode 變數模式，設在畫面框上，不要設在說明標籤上。排法照 canvas-layout-guidelines：裝置 Section 內距 100、裝置間距 36、Light 與 Dark 之間 128。遮罩 Light 用 `Black/black-alpha-30`，Dark 用 `black-alpha-60`。
2. **表格改用 Hub 元件**：表頭用 `report-column-header`（700/12），內容用 `report-identifier-and-value`（600/12），不再用 DataTable（10px）。金額用「數值」＋兩位小數；筆數用「數值」並設 `Show 小數後四位=false`；空值用「無數值」（-）。表頭沒有對應的值時，允許用 `title` 覆寫文字，並在報告中列為「共用層代用」。表格區要開 clip；Mobile 欄寬可依裝置分別給值。
3. **其他規則**：
   - PC 最小 1600×900，內容不足時撐滿、空狀態置中。
   - 有框線和圓角的頁首卡片要開 Clip content。
   - Mobile 彈窗按鈕滿版。
   - 佔位字換成範例資料。
   - 平台後台不得出現禁用詞。
   - 「規格未定時的預設做法」要能用參數產生：載入中骨架、資料延遲、部分區塊失敗、超過 10 筆時分頁。
4. **`component` 節點**：支援 `variant`、`variantByDevice`、`texts`，以及引用同頁候選元件的 `ref`（寫法以 `handoff/2026-12-03-platform-overview/platform-overview.screens.json` 為準）。
5. **生成後自動跑 qa-selfcheck**（A／B 段），結果附在回報裡。
6. **儀表板版型**：支援 block＋指標卡＋趨勢圖＋表格的組合（營運總覽），歸在 design-types 第 7 類。

驗收：用 `platform-overview.screens.json` 重新生成營運總覽，結果要和 MCP 版一致（Light／Dark、表格 12px），且 qa-selfcheck 檢查結果為 0 問題。

## 9. 寫入前先比較，避免 Hub 出現假「待發布」（RQ-2026-12-03-07）

1. 寫入 description、pluginData、名稱、尺寸或 layout 之前，先和現值比較，相同就跳過。
2. 「套用到目前篩選到的全部 Family」和「正式核准目前篩選 Family」在篩選為空（等於全部）時，要再確認一次；只處理 status 或 aiUsage 真的會改變的 Family。
3. 增量排版只動本批移入的 Family，不碰其他 Component Set 的尺寸和位置。
4. 執行完回報「實際寫入 N 個節點／跳過 M 個未變更」。
5. 測試：同一份 Review 連續套用兩次，第二次的寫入數必須是 0。

這一節併入第一批（和第 8 節一起做）。

## 10. Hub 指紋索引的進度與狀態（RQ-2026-12-03-08）

1. 建立索引時顯示逐筆進度：已處理 x／y 個 Component Set、目前處理的名稱、已花時間；提供暫停或取消，中斷時保留已完成的部分。
2. 開啟插件時（不論在 Hub 或交付稿），第 1 張卡顯示索引摘要：總元件數，以及每個 Page 的元件數和最後建立時間；還沒有索引就明確顯示「尚未建立」。
3. 某個 Page 建好索引後如果結構沒有變更，再按建立時先提示「此 Page 索引已是最新（建立於 …），仍要重建嗎？」。
4. 超過 60 秒沒有進度時顯示警告，建議改用較小批次，或先關閉其他檔案。
5. 完成時顯示「本次加入 N 個、更新 M 個、耗時 T 秒」。

這一節併入第一批。

## 7. 交付

- `tools/bdhm/` 改為 v1.4.0：`manifest.json` name、`package.json` version、`CHANGELOG.md`、`README.md`（新增兩個模式的操作說明）、`tests/` 新增 from-template 與 deliverable 的測試，`npm run check` 全過。
- `asset-studio-screen-spec.md` 升為 v0.9，加入 §2、§3 的格式。
- 改好的檔案交給 Daigu，由原帳號提交 repo（`tools/bdhm/`）並開 PR。
