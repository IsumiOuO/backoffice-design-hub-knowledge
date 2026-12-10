# Backoffice Design Hub — AI／MCP 生成規則

版本：v1.0.9（2026-12-10：自我檢查加「新元件從最接近的 Hub 元件複製」「交付前截圖並排比對原稿」；v1.0.8 2026-12-03：遮罩一律蓋滿、移除「從導覽列下方開始」例外，浮動操作欄垂直約束統一為 Top；v1.0.7 自我檢查加列表表格區灰底、裝置框 Hug、浮動操作欄、遮罩約束；v1.0.6 規格未定時的預設做法；v1.0.5 收錄後更新 Hub 指紋索引、定版以 🔖 為準；v1.0.4 生成後自我檢查；v1.0.3 起畫布排版依 canvas-layout-guidelines.md）

## 目的

本規則適用於 AI／MCP 根據 Backoffice Design Hub 索引生成 Figma 後台畫面。目標是優先重用既有元件、維持真正的 Library Instance 關係，並讓所有新元件都有明確理由與人工審核入口。

## 索引來源

AI／MCP 必須先讀取 Registry 總入口，再依需求讀取 Core、Foundation 與 Shell 索引。

- Registry 總入口：`registry/v1.0/library-registry.json`
- Core：`core/v1.0/hub-manifest.json`
- Core 人類可讀說明：`core/v1.0/*.md`
- Foundation 元件資料：`foundation/v1.0/foundation-library-components-v1.0.json`
- Foundation 人類可讀說明：`foundation/v1.0/foundation-shared-library-index-v1.0.md`
- 完整畫面 Shell 元件：`registry/v1.0/shell-component-registry.json`

當需求包含頂部導覽、側欄、側欄具名項目、麵包屑、頁面 Header、分頁或 Footer 時，必須讀取 Shell 元件索引，不得只依元件名稱猜測或自行繪製替代元件。

## 元件選用優先順序

1. 優先查詢 Core Hub，使用符合後台產品語意的 Core、shared-pattern 或 feature 元件。
2. 當需求包含完整畫面的框架結構時，先確認 Core 沒有相同語意元件，再依 `shell-component-registry.json` 使用頂部導覽、側欄、側欄具名項目、Breadcrumb、Header、Pagination 或 Footer。
3. 畫面中的 Button、Badge、Icon、Form 等最低單位元件，使用 Foundation 元件。
4. Core、Shell Registry 與 Foundation 都沒有符合需求的元件時，才可以建立新元件候選。

Shell Registry 是 Constructor X Foundation Library 的補充索引，不代表新增第三個 Library。AI／MCP 必須使用其中記錄的 `componentKey` 或 `componentSetKey` 建立真正的 Library Instance。

不得因為 Foundation 或 Shell 元件名稱比較接近，就跳過已存在且產品語意更精確的 Core 元件；也不得在 Shell Registry 已有對應元件時自行繪製替代版本。

## 正確重用的判定

- Core 元件必須依 `componentKey` 或 `componentSetKey` 建立真正的 Figma Instance。
- Foundation 元件必須依 Figma `key` 建立真正的 Figma Instance。
- 不得只參考截圖、顏色與尺寸後重畫相似外觀。
- 不得自動 Detach Instance。
- 不得複製或重建 Library 的 Main Component。
- 若 Key 插入失敗，必須回報「Library 尚未啟用、尚未發布或權限不足」，不得靜默改成自製元件。

## 代表畫面的使用方式

- `kind=screen` 的項目是設計參考，不是可跨檔插入的元件。
- 使用 `figmaUrl` 或 `nodeId` 定位代表畫面，理解資訊架構、版型與互動情境。
- 不得宣稱 Frame／Section 已作為 Library 元件重用。

## 流程型元件與互斥畫面狀態

當多個元件屬於同一個操作流程，且 `canonicalId`、功能說明或元件內容顯示它們是 Step 1、Step 2、Step 3 等連續階段時，應視為同一流程中的互斥畫面狀態，而不是可同時排列的內容區塊。

例如：

- `create-event-main-category-step-1`
- `create-event-main-category-step-2`
- `create-event-main-category-step-3`
- `create-event-main-category-step-4-upload-image`

生成規則：

1. 一個產品畫面 Frame 預設只能顯示一個目前作用中的 Step。
2. 需要呈現完整流程時，應建立多個相鄰 Frame 或 Prototype 狀態，每個 Frame 對應一個 Step。
3. 各 Step 畫面應維持相同的 Shell、Breadcrumb、Page Header 與內容寬度，只替換流程內容區的 Step Instance。
4. 不得把同一流程的所有 Step 垂直堆疊在同一個產品畫面中。
5. 只有需求明確指定「流程總覽」、「元件展示板」或「設計文件」時，才可以同時陳列多個 Step；此時必須標記為 `reference-only`，不得宣稱為實際產品畫面。
6. AI／MCP 無法判斷多個 Step 是否屬於同一流程時，必須停止組合並列入人工確認，不得自行猜測。

建議流程 metadata：

- `flowGroupId`：同一操作流程的穩定識別碼。
- `stepIndex`：流程順序，從 1 開始。
- `compositionMode`：流程型元件使用 `exclusive`。
- `initialDataPolicy`：初始資料策略，可使用 `published-default`、`empty`、`placeholder`、`example` 或 `prefilled`。

在正式 metadata 尚未補齊前，AI／MCP 必須綜合 `canonicalId`、`functionSummary`、步驟器文字與實際可見內容判斷；若證據互相衝突，交由人工確認。

## Published 預設值與初始資料

未收到產品需求指定值時，AI／MCP 必須保留所選 Published Component Variant 的實際預設內容與狀態，包括：

- 預設文字。
- 預設選取項目。
- 預設 Toggle／Checkbox／Radio 狀態。
- 預設可見／隱藏狀態。
- 預設 Variant 與巢狀 Instance Properties。

不得因內容看起來像範例資料，就自行清空、重新命名或改成推測的初始狀態。只有符合下列任一條件時才可覆寫：

1. 需求明確指定目標文字、選取狀態或初始值。
2. 智庫明確標記 `initialDataPolicy=empty`、`placeholder` 或其他不同策略。
3. 元件已公開對應 Property，且需求與索引能共同確認應使用的值。

若保留 Published 預設值，生成報告必須列出實際 Variant、重要 Component Properties，以及「保留 Published 預設值」的判定。不得為了取得空白狀態而 Detach Instance、修改 Library Master、建立本地副本或自行新增 Variant。

## 附屬元件的步驟歸屬

共用元件或 shared-pattern 不代表可任意插入任何 Step。AI／MCP 必須先依 `functionSummary`、`useWhen`、來源結構與既有巢狀關係判斷它所屬的流程位置。

若索引無法證明附屬元件屬於哪一個 Step：

- 不得自行選擇位置。
- 不得把它放在流程最下方或所有 Step 之外作為臨時處理。
- 應暫不加入生成畫面。
- 必須在生成報告與 `review-queue.md` 中記錄為「流程歸屬待確認」。

例如 `enabled-status-field` 若只有通用功能說明，卻沒有 `useWhen` 或 Step 歸屬資料，應先交由產品／設計確認，不得自行歸入 Step 1～4。

## 建立新元件的條件

只有下列情況才可以建立新元件：

- Core 沒有符合產品語意的元件。
- Foundation 沒有可組合滿足需求的基礎元件。
- 強行套用既有元件會造成錯誤語意、錯誤互動或無法滿足必要狀態。

建立新元件時必須一併輸出：

- 新元件名稱與用途。
- 找過哪些 Core／Foundation 候選。
- 既有候選無法使用的具體原因。
- 建議放入 Core、Foundation，或只保留為畫面內區域元件。
- 需要的 Variant、State、Device 與 Theme。

新元件放在目標交付稿該頁的「元件--<功能>」Section，名稱加「（候選）」（未指定交付稿時放 AI Sandbox 的 `90_新元件候選`），不得直接發布到正式 Library；🔖 定版後走 Hub 收錄流程。

### 定版與收錄後必做

- 定版以交付稿 Page 名稱的 `🔖v<版本>-<日期>` 為準，由設計師自己維護；AI 不需要也不要提醒「去打 🔖」。收錄候選元件時，記錄來源 Page 名稱裡目前的 🔖 版本。
- 候選元件套用整理、核准、發布之後，在 Hub 收錄後的 Page 開插件「換成 Hub」→「把目前 Page 加入 Hub 指紋索引」，再到交付稿跑「換成 Hub」。少了這步，換成 Hub 會全部找不到（插件 v1.3.4 起會提示）。
- 換成 Hub 後必查：交付稿裡不應再有名稱含「（候選）」的實例；元件區改放 Hub 實例，本地母元件加 `_封存/` 移到封存 Section。
- 用 MCP `swapComponent` 換成 Hub 時：已改變 variant 的巢狀實例，文字覆寫會被重設；換前記錄可見文字與 variant 序列，換完逐一比對還原。

## 共用層（shared-pattern）canonicalId 治理

適用範圍：`sourceLayer=shared-pattern` 的既有元件（03_共用模式 / Shared Patterns）。
不適用於 internal-core、vendor-core、feature、candidate、local。

### 新增

- 只有同一元件被 2 個以上不同 feature／family 重複使用時，才可收斂進 shared-pattern；
  單一 family 專屬的元件留在 feature 或 local 層，不得預先佔用 shared-pattern 的 canonicalId。
- 新增前必須先以 canonicalFamilyId 或功能語意搜尋 hub-manifest.json，
  確認不是既有 shared-pattern 元件的 Viewport／Theme／State 變體，避免語意重複建立。
- 一併記錄：語意用途、目前被哪些 family 使用、為何不適合留在 feature 層。

### 修改

- 修改 Variant Options、Component Properties 或視覺規格前，必須先用
  component-source-map.md 列出所有使用該 canonicalId 的 family，逐一確認不破壞既有畫面語意。
- 不得為單一 family 的特殊需求直接改動既有 Variant 定義；
  特殊需求應建立新的 Variant 值，或另立 feature 層元件，不得覆寫既有語意。
- 任何修改一律人工確認，不得由 AI 自動套用；確認後才更新 hub-manifest.json 與 Description。

### 棄用／降級

- component-source-map.md 顯示某 canonicalId 僅剩 1 個或 0 個 family 使用時，列為降級候選：
  降回 feature／local 層，或標記 `status=legacy`。
- 一律先移入 `99_淘汰 / Deprecated` 並標記 `aiUsage=blocked`，不得直接刪除 Figma 節點；
  舊 canonicalId 保留在 aliases 供追溯。
- 降級需在「遷移備註」說明原因，與功能說明分開填寫（見命名標準）。

### 命名衝突判定

- 兩個 shared-pattern 候選語意重疊時，以 canonicalFamilyId 是否相同為準：
  同一 family 只能有一組 canonicalId 家族；不同 family 即使名稱相似，也需用不同字首區分語意
  （例如 `event-` vs `account-`）。
- 無法用前綴區分的衝突，交由人工在 review-queue.md 標記待確認，AI 不得自行合併或保留。

### 升級為 internal-core 的條件

- 被 3 個以上不同產品模組（非同一模組的不同頁面）使用，且經過至少一次 migration 週期
  未變更 Variant 定義。
- 升級需人工審核，審核後才搬移至 `01_內部正式元件 / Internal Components`。

## 生成位置與修改限制

- 設計師在任務中明確指定目標交付稿與 Page 時，AI 可直接寫入該交付稿：
  - 只動指定的 Page；被取代的舊內容移到「_封存--<說明>」Section，不刪除。
  - 插件（例如「換成 Hub」）正在處理同一份檔案時，不同時用 MCP 寫入。
- 沒有指定交付稿與 Page 時，一律先寫入 AI Sandbox（`uiARlATOCfJ7mEiQHLZC9o`）。
- 不得直接修改 Foundation Library（Constructor X - Core）的 Main Component；需要新增或修改 Variant 時先問設計師。
- Backoffice Core Hub 的元件只在設計師要求時修改（見 backoffice-hub-maintenance 技能），改前截圖、改後比對；發布由設計師手動執行。
- 不得刪除、搬移、重新命名既有 Library 元件。
- 正式收錄、發布或替換元件必須由設計師人工確認。

## 每次生成前的必要流程

1. 先讀取 `registry/v1.0/library-registry.json`，確認可用 Library、邏輯角色與所有主索引／補充索引。
2. 讀取 Core `hub-manifest.json`，依需求、功能說明、`canonicalId`、Component Properties 與 Variant Options 建立 Core 候選清單。
3. 若需求包含完整畫面框架，讀取 `shell-component-registry.json`，依 `assetId`、用途、`componentKey`／`componentSetKey` 與實際 Variant Options 建立 Shell 候選清單。
4. Core 與 Shell 無法滿足最低單位元件需求時，讀取 Foundation 索引，建立 Button、Badge、Icon、Form 等候選清單。
5. 生成前先提出「預計重用元件對照表」，至少列出來源層、識別碼、預計使用的 Variant，以及是否屬於共用層代用。
6. 在設計師指定的交付稿與 Page 建立畫面（未指定時用 AI Sandbox），不得直接修改已發布 Library 的主元件。
7. 完成後檢查所有應重用項目是否為真正的 Library Instance，並確認沒有被 Detach、沒有自行重畫已有元件。
8. 若 Core 元件存在 metadata 或結構問題，記錄到 `core/v1.0/review-queue.md`；若 Shell 元件缺少具名 Variant、公開 Property 或 Property 綁定異常，記錄到 `registry/v1.0/shell-review-queue.md`。只有 Core、Shell Registry 與 Foundation 全部查找失敗後，才能列為新元件候選。
9. 輸出重用報告、共用層代用報告與新元件候選報告。

## 畫面內容與狀態規則

以跨站賠付報表（報表紀錄、報表查詢）為標準。

### 規範優先順序

- 規格書和 Daigu 的規範衝突時，以 Daigu 規範為主，並在 userstory 的待確認事項註記「已確認」。例：無金額的欄位一律顯示「-」，不用規格書的「—」。
- 規格書裡寫給團隊看的提示句（例：「審核通過前，平台後台看不到這份報表」）不放進畫面，只寫在 userstory。
- 生成前先截圖對照同類的既有畫面（例：對帳報表），排版、下拉選單展示格式、手機頁首要和它一致。

### 系統後台與平台後台

- 平台後台不能透露系統後台的內部流程：畫面不出現「審核」「待審核」「未計入」等字樣，也不做只屬於系統後台的操作彈窗；這些差異寫在 userstory 的業務規則。
- 同一功能兩種後台都有時，列表範圍、合計列、空狀態要一致，只換用語（例：商戶→站點）。

### 每次都要有的狀態

- 結果彈窗一定成對：只要操作會跳結果，成功與失敗兩種提示都要做。失敗有多種時（例：已被其他人處理、資料已重新產生）各做一張，並放進 User Flow 的分支。
- 空資料狀態一定要有：至少「還沒有任何資料」（選單沒有選項、內容區空狀態）和「所選條件沒有資料」（列表保留表頭、數值顯示「-」）。兩種後台的文字和樣式一致。
- 不能操作的狀態：資料異常時用 Core Alert（Type=Error）加上停用的按鈕；不允許的操作（例：待審核不能匯出）依規格隱藏或停用，並寫進 userstory。
- 依狀態顯示的資訊只在對應狀態出現（例：待審核不顯示審核人，已審核才顯示審核人與審核時間）。
- 每個狀態都要在畫面區、User Flow、畫面內容組件各出現一次。

### 必要 Section

`HM_<後台>-<功能>--<YYYY/MM/DD> 修正`、`User Flows/Story-<功能>`、`元件`、`畫面內容組件`、`📌 userstory <後台> - <功能>`、auto layout 快捷導覽，缺一不可。快捷導覽的連結要指向實際存在的 Section。

### 畫布排版

- 設計稿在畫布上的排列（Section 間距與內距、裝置 Section 排列、Light／Dark、Frame 排列、標題、元件展示、User Flow、避免畫布過長、列表「操作」欄定位）一律依 `policies/v1.0/canvas-layout-guidelines.md`。本文件與技能、插件規格中的排版數值以該文件為準；衝突時以該文件為準。
- 該文件管畫布排列，不管產品 UI 內部的排版。

### 版面細則

- 有框線＋圓角的卡片外框（例：頁首卡片 Content，裡面放 Core header），一律開 Clip content（`clipsContent=true`），三個裝置都一樣；否則 header 的白底會蓋住圓角與框線，看起來是直角無框。
- PC 畫面最小 1600×900：內容不足時畫面固定 900、主內容區 FILL 讓卡片延伸到 Footer 上方，空狀態等提示在內容區水平垂直置中；超過 900 照實際高度並在回報中標出（Daigu 2026-12-02）。Tablet／Mobile 照內容高度。
- Mobile 彈窗按鈕一律滿版（`layoutSizingHorizontal=FILL`，兩顆時平分），會比 PC／平板寬，屬 Daigu 規範。
- Mobile 頁首用 Core header `裝置=Mobile` 內建的列（例：`Show 審核人--Mobile`），不在實例外另外加框。
- 畫面內容組件除了彈窗，也要展示下拉選單的各狀態（有選項、選項帶狀態標籤、沒有選項）。
- 側欄帳號等佔位字（name、mail、帳號類別）改成範例資料（例：admin01／Admin Group）。

### 表格字級與列高（2026-12-01 起）

- 表格內文最小 Semi Bold 600/12（取代 600/10），表頭 Bold 700/12（取代 700/10），所有裝置一律適用。用 Hub 的儲存格與表頭元件（`report-identifier-and-value`、`identifier-and-value`、`date-time-value`、`report-column-header`、`account-table-column-header` 等），不在畫面裡手動改字級。
- 適用範圍只到表格。狀態標籤（已完成、已啟用、TH1 等 Badge）、詳細資訊面板、表單標籤目前維持原字級，之後另議。原本 11 的表格文字（事件設置表格的表頭 500/11、事件名稱 700/11 等）也一併改為同字重的 12（2026-12-01）；Core `CardTable/Header Cell` 500/11 暫不改。
- 表格內的狀態標籤（badge）與詳細資訊面板文字一律 12 像素（Medium 500/12、Semi Bold 600/12、Bold 700/12，依原字重）。膠囊標籤高度維持 20：上下內距改為 0。Core「Input + Select」（篩選下拉與表單輸入框）的 Small、Extra Small 尺寸文字也改為 12；Extra Small 底部提示文字行高 16，欄位本身高度不變（整體 +4）。麵包屑、頁尾、按鈕等其他 Core 元件維持原字級。
- 表頭文字一律單行，不可換行。字級放大後表頭文字框若是固定寬度，要改為依內容寬度（或加寬到單行寬度）。
- 名稱類欄位允許兩行；有兩行內容的資料列高 48，表頭維持 40。
- 字級放大後欄寬依內容加寬（約內容寬 +4），表頭欄寬以 Hub 表頭母元件為準，資料列逐欄對齊表頭。不要對 Hub 元件做全面自動加寬：部分欄位是刻意截斷。
- 表格比卡片寬時，卡片內的表格區（Group）要裁切（clip），呈現橫向捲動；不可讓表格超出卡片或畫面。
- 寬度固定的欄位（例：角色）要有最小寬度，避免在平板、手機被擠成 1 px。

### 彈窗與浮動元素

- 彈窗、Tooltip、「操作」浮動欄一律絕對定位，不能留在排版流裡（Footer 後面不可有自動排列的彈窗）。
- 遮罩（overlay）等於畫面大小、位置 0,0；彈窗置中。彈窗比畫面高時，畫面改固定高度（彈窗高 + 80），Content 設 FILL，再置中。
- 遮罩顏色：Light 用 `Black/black-alpha-30`，Dark 用 `Black/black-alpha-60`（比 Light 深）。一律綁變數，不寫死色碼。（Daigu 2026-12-02）
- 「操作」浮動欄的頂端對齊表頭，高度等於可見列的總高；X 位置依 canvas-layout-guidelines §13（距表格右側 16、距捲軸 5.5）；約束水平 Right（MAX）、垂直 Top（MIN）。垂直用 Bottom 時，卡片撐高後浮動欄會掉到表格下方（2026-12-03 系統帳號實例）。
- Tooltip 放在對應 ⓘ 圖示正下方 8 px、左緣對齊圖示；被捲出畫面的欄位，Tooltip 靠右放在表頭下方。
- 遮罩一律蓋滿整張畫面（含導覽列與 Footer），沒有例外（Daigu 2026-12-03 確認；原「從導覽列下方開始」的例外取消）。

### 生成後自我檢查（每次改完都跑，不等設計師提醒）

改動任何畫面、Grid、Section 之後，回報前必須跑完以下檢查，結果寫進回報；有問題先修再回報：

1. **排版不重疊**：頁面頂層、每個 Section（含裝置 Section 與 HM 外層）的子層兩兩不重疊；每個子層都在父 Section 範圍內（不超出右邊、下方）。新增或加高畫面後，要依 canvas-layout-guidelines 重新排版裝置 Section（內距 100、裝置間距 36、Light／Dark 128），再檢查外層與頂層。
2. **跨裝置一致**：同一畫面的 PC／Tablet／Mobile 逐項比對頁首外框的框線、圓角、Clip content、填色，以及 header 的裝置版本與按鈕開關；只允許設計稿規定的差異（例：Mobile 按鈕改在頁首下方滿版）。
3. **遮罩與彈窗**：彈窗 ABSOLUTE、遮罩＝畫面大小且位置 0,0、約束 Left & Right／Top & Bottom（或 Scale，畫面加高時跟著撐滿）、遮罩顏色依主題、彈窗依 min(畫面高, 1000／Mobile 800) 置中。
4. **佔位字**：掃所有可見文字，不可有 YYYY、MM、DD、name、mail、帳號類別、「審核時間：」這類預留字。
5. **按鈕**：文字不被裁切；Mobile 兩顆按鈕寬度相等且合計＝按鈕列寬。
6. **PC 尺寸**：PC 畫面至少 1600×900。
7. **列表表格區底色**：左側篩選欄同層的表格區 Group 不加白底，資料列以下露出灰底（基準：系統帳號「角色管理列表－預設畫面」10678:35468）。
8. **改高度或加畫面之後**：裝置框（Section 內的 auto-layout 容器）寬高用 Hug，不可鎖 Fixed，否則加畫面會溢出壓到旁邊的 Section；表格右側浮動「操作」欄（ABSOLUTE）貼齊表頭頂端，垂直約束 Top，否則卡片撐高後會掉到表格下方。
9. **對照基底稿**：從既有設計稿改編的畫面，逐實例比對基底稿的元件、variant、開關屬性、寬度設定、陰影、重複列的交錯（插件 v1.4.0 起用「對照基底稿」，MCP 只補插件抓不到的部分）。
10. **新元件從最接近的 Hub 元件複製**：資料列、表頭、工具列等新元件，一律複製最接近的 Hub 元件再換欄位與文字，不從零畫。欄寬、最小寬度、白灰交錯、手機版捲動、固定操作欄都沿用原元件，只改需要不同的地方，並在回報中列出改了哪些。畫面同理：先找最接近的原稿當模板（插件「從模板生成」），再改差異。
11. **交付前截圖並排比對原稿**：交給設計師之前，用 Figma 截圖把產出和原稿（或模板、姊妹畫面）並排比對，至少每種裝置各一張 Light，以及每種彈窗一張；看得出差異就先修，或列為「刻意不同」並說明原因。插件 QA 與 qa-selfcheck 只檢查結構，通過不代表畫面正確，不能取代這一步。

檢查腳本：`tools/figma-qa/qa-selfcheck.js`（use_figma 唯讀）。A 段整頁排版一次跑；B 段畫面細節一次 1～4 個 HM Section，整頁一次跑會因節點太多失敗（錯誤只顯示 "[unsupported type]"）。

### 生成後的規格對照

每次生成後主動做，不等設計師提醒：

1. 逐條對照規格書（含 wiki 與 wireframe），列出每條是否已做；有落差先修再回報。
2. 數字跨畫面一致：數據總覽、列表合計列、User Flow、彈窗裡的金額與月份是同一份資料。
3. 用腳本掃所有可見文字：舊規格留下的用語、佔位字、平台後台不該出現的詞、依狀態不該出現的元素（例：待審核畫面有「匯出報表」或審核人）。
4. userstory 依規格改寫，不保留舊規格內容，驗收條件涵蓋上述所有狀態。
5. 仍需設計師決定的落差列在回報裡，不自行猜測。

### Figma MCP 操作注意

- 每次 `use_figma` 開頭先 `setCurrentPageAsync` 到目標頁。
- 一次最多處理約 3 頁，避免記憶體不足。
- 同一次呼叫裡刪掉元件子層後，實例的節點引用會失效；刪除與後續修改分兩次呼叫。
- 隱藏的實例子層讀不到，改用元件屬性或 `resetOverrides`。
- 文字改成 FILL 寬度後要重設 `textAlignHorizontal`。
- `swapComponent` 可能把絕對定位的子層改成自動排列（彈窗掉到 Footer 下方）。換元件前記下 `layoutPositioning`、座標、尺寸，換完還原。
- 換本地母元件裡的巢狀元件時，保留原本的 `layoutGrow`、`minWidth`／`maxWidth`，不要清掉；Hub 儲存格本身帶有最小寬度，清掉或改錯會讓整排欄寬跑掉。
- `resize()` 會把 `layoutGrow` 改回 0；要「先 resize、再設 layoutGrow」。
- 實例裡 FRAME 型子層的寬度無法用覆寫修改（resize 會被忽略），只能改母元件，或改對應的表頭實例。
- `justify: between` 的列不要綁定 itemSpacing 變數，否則重新排版時會變回固定間距。
- 子層改 FILL 前，父層若是 HUG 會塌陷（例：畫面縮成 500 高）；先量自然高度，把畫面設為固定高度（不低於 900）再改。

## 規格未定時的預設做法（v1.0.6）

規格書沒寫、或寫了但要等產品確認的項目，不停下來等答案：先照下表做，並在 userstory「待確認事項」寫成「待產品確認：目前假設＿＿」。產品回覆後只改受影響的畫面。

原則：
- 選最保守的做法，不新增規格沒提到的操作、按鈕或功能。
- 沿用同類報表與既有 Hub／Core 元件的做法，不為假設另做新元件。
- 假設要能用元件屬性或 variant 切換，答案確定後改起來成本低。
- 規格原文可以照字面做的就照字面做，不自己推論另一種解讀。

| 情況 | 預設做法 |
|---|---|
| 資料延遲的判斷 | 超過更新週期 2 倍沒有更新就算延遲（例：每 5 分鐘更新 → 超過 10 分鐘）。在資料更新時間的位置顯示琥珀色（warning）提示「資料延遲，最後更新 hh:mm」，數字照常顯示 |
| 自動或手動重新整理 | 依更新週期自動更新，不加手動重新整理按鈕；畫面一定顯示資料更新時間 |
| 載入中 | 保留版面結構，數值與圖表用 Core Loader 或骨架；不顯示資料更新時間 |
| 部分區塊更新失敗 | 只有失敗的區塊標示失敗並保留上次成功的數字，其他區塊照常 |
| 列表筆數多 | 10 筆以內全部顯示；超過時用 Core 分頁，每頁 10 筆，和同類報表一致 |
| 排序同值 | 依名稱升冪（A→Z、0→9） |
| 趨勢圖數值 | 每個點是該時段（小時／日）的當期值，不是累計 |
| 趨勢圖互動 | 滑過顯示 tooltip（時間＋數值＋單位），在畫面內容組件展示一份；Y 軸從 0 開始，4～5 條整數刻度 |
| 數字格式 | 金額兩位小數加千分位、筆數與人數整數加千分位；空值依 Daigu 規範顯示「-」 |
| 無權限 | 不畫無權限畫面，寫進 User Flow 與 userstory，引用帳號權限規格 |
| 規格未畫 Tablet／Mobile | 照同後台排版基準檔的裝置規則（側欄移除、篩選上移、Mobile 縱向堆疊、表格橫向捲動） |

## 生成完成後的回報格式

### 已重用 Core

- `canonicalId`
- Key
- 使用位置
- 選用的 Variant／Properties

### 已重用 Foundation

- 元件名稱
- Key
- 使用位置

### 新元件候選

- 名稱
- 用途
- 無法重用既有元件的原因
- 建議歸屬

### 問題與阻擋

- Library 未啟用
- Key 無法匯入
- 找不到必要 Variant
- 索引與 Figma 實際內容不一致

## 禁止事項

- 禁止只依名稱猜測元件。
- 禁止把不同 Key 的同名元件視為同一元件。
- 禁止自動新增 Variant 到正式 Library。
- 禁止為了完成畫面而隱藏重用失敗。
- 禁止在沒有說明原因的情況下建立新元件。
- 禁止將 `reference-only` 或 `blocked` 資產當成正式可用元件。

## 通用層(Constructor X - Core)治理

適用範圍：「Constructor X - Core」Library 提供的共用畫面框架元件，例如 Header、側欄導覽、側欄具名項目、Breadcrumb、Pagination 與 Footer。

這些 Figma 原生元件目前尚未具備 Backoffice Core 使用的 `canonicalId` 與 `status` metadata；但已透過 `registry/v1.0/shell-component-registry.json` 建立外部治理資料，提供穩定的 `assetId`、`aiUsage`、角色、Component Key、Component Set Key、Variant Options 與可覆寫 Properties。

AI／MCP 必須以 Shell Registry 為調用依據。這些元件仍不屬於 Core Hub 的 shared-pattern，因此不直接套用 shared-pattern 的 canonicalId 升降級流程。

### 識別方式

- 沒有 canonicalId 時，一律依 Figma 原生 `key`（Component／Component Set Key）
  建立真正的 Instance，比照 Foundation 層的作法；不得只憑名稱相似辨認元件。
- 每次生成前，先在 hub-manifest.json／pattern-index 檢查有沒有同語意的
  Core／shared-pattern 元件；只有確認完全沒有時，才落到 Constructor X - Core
  這一層。

### 具名 Variant 缺口的處理原則

- 若目標畫面在對應的版面樣板（header 類型、nav-item 項目等）沒有專屬具名
  Variant，允許先用最接近的泛用樣板覆寫文字內容頂替生成，不視為違規、不阻塞
  生成流程。這個容忍度高於 shared-pattern／feature 層元件。
- 覆寫文字頂替時，必須在生成報告中明確標記「共用層代用」：註明使用的泛用
  Variant 名稱、被頂替的具名需求、以及對應畫面。
### Instance 內部 Override 的安全邊界

當 Shell 元件的 Published root Variant 無法單獨完成指定畫面狀態時，AI 可以對既有 Instance 進行受控的內部 Override，但必須遵守本節規則。

#### 巢狀 Instance Variant Override

只有同時符合以下條件時，才允許對巢狀 Instance 執行 Variant Override：

1. Shell 根節點與目標巢狀節點均為 `INSTANCE`。
2. Registry 已提供目標 Asset、Owner Component Set Key、Property 名稱及合法值；或已透過 MCP 對目前 Published Component Set 完成唯讀確認。
3. 產品需求明確指定應選取或展開的項目。
4. Override 直接作用於既有巢狀 Instance，並使用其公開的 Component Property。
5. Override 後，根節點與巢狀節點仍能解析有效的 Main Component 與 Owner Component Set。
6. 不得 Detach、重畫、疊加替代項目、刪除原始 Instance、修改 Library Master，或自行發明不存在的 Variant 值。

對既有巢狀 Instance 執行合法的 `setProperties()` 不視為 Detach，也不視為建立新元件。

如果無法識別目標巢狀 Instance、Property 名稱或合法 Variant 值，必須停止該項寫入，並將缺口記錄至 `registry/v1.0/shell-review-queue.md`；不得以視覺重畫或額外疊加節點代替。

目前已驗證的 Sidebar Recipe：

- 根 Asset：`shell-sidebar-navigation`
- 根 Owner Component Set Key：`cf9cb28932a52a9220a359c1981455f7644708bc`
- 根 Variant：`Property 1=Select`
- 目標巢狀 Asset：`shell-sidebar-navigation-item`
- 目標巢狀 Owner Component Set Key：`80e98814e055a0d9249ae1a7a736e9d93d19b94f`
- 原始值：`Property 1=資料庫管理`
- Override 值：`Property 1=資料庫管理 - Select`
- 預期 Main Component Key：`81b6470c9edf1b43690ac0a505508d5cfdf8b5ca`
- Registry Recipe：`select-database-management`

根 Sidebar 的 `Property 1=Select` 僅表示使用展開式 Sidebar；它不保證內部的「資料庫管理」項目已切換為選取狀態。需要資料庫管理選取／展開視覺時，必須套用上述巢狀 Override Recipe。

#### Instance 內部文字 Override

當 Library Instance 沒有公開所需的 TEXT Property，但產品需求已明確提供文字內容時，可以覆寫 Instance 內既有文字節點，但必須符合以下條件：

1. 根節點保持為 `INSTANCE`。
2. 不得 Detach 或修改 Library Master。
3. 只能覆寫需求中明確指定的文字，不得自行補寫產品文案。
4. Override 後 Main Component Key、Owner Component Set Key 與 Instance 關係必須保持有效。
5. 生成報告必須列出被覆寫的文字節點及實際文字。

Breadcrumb 可依此規則覆寫各段路徑文字；若沒有公開文字 Property，不應因此 Detach、重畫 Breadcrumb，或將需求誤判為無法生成。

#### 生成後驗證

使用任何 Instance 內部 Override 後，生成報告至少必須確認：

- 根 Instance Node ID、Main Component Key、Owner Component Set Key 與實際 Variant。
- 被覆寫的巢狀 Instance 或文字節點 ID。
- 巢狀 Instance 的 Main Component Key、Owner Component Set Key 與實際 Variant。
- 根節點與目標節點仍為 Library Instance。
- Frame 內沒有新增本地 `COMPONENT` 或 `COMPONENT_SET`。
- Detach 數量為 `0`。
- Library Master 修改數量為 `0`。

### 具名 Variant 的正式申請流程

- 同一個具名需求（例如「事件主類別管理」需要自己的 header 類型）在
  `registry/v1.0/shell-review-queue.md` 累積達 2 次以上頂替紀錄時，視為正式申請候選，記錄：
  - 需要新增的具名 Variant 名稱與所屬元件
  - 目前用什麼泛用 Variant 頂替、頂替過幾次、涉及哪些畫面
  - 為什麼現有泛用樣板不足以承載（例如語意混淆、之後需要不同互動邏輯）
- 是否真的新增 Variant、由誰在 Constructor X - Core 裡建立，一律人工審核，
  AI 不得自行在這個 library 新增或修改 Variant。
- 申請通過後，才回頭在本文件或 naming-standard.md 補上這個 Variant 的
  functionSummary，讓未來查找時有紀錄可循。

### 與 shared-pattern 層的邊界

- 若某個 Constructor X - Core 元件開始被賦予產品語意（不再是純版面容器），
  應評估是否該遷入 Core Hub、走「共用層（shared-pattern）canonicalId 治理」
  的新增流程，而不是繼續留在無治理的 Constructor X - Core 裡累加特例。
