# Backoffice Design Hub Manager

這是一套可離線運作的 Figma Plugin，用來把歷史後台設計稿整理成可追蹤、可審核、可供 AI / MCP / 工程讀取的產品 UI 索引。

插件不呼叫 GPT API。它會把 Figma 資訊化為 AI Review Package，讓你手動交給 GPT Plus；再把 GPT 回傳的 JSON 貼回插件，建立可複製到 Backoffice Design Hub 的 Migration Pack。

## 安裝

1. 解壓縮 ZIP。
2. 開啟 Figma Desktop。
3. 進入 `Plugins → Development → Import plugin from manifest…`。
4. 選擇資料夾內的 `manifest.json`。
5. 之後可從 `Plugins → Development → Backoffice Design Hub Manager v1.4.12` 啟動。

插件視窗標題、Development Plugin 名稱與每份 `ai-review-package.json` 的 `generator.version` 都會顯示目前版本。若仍看到沒有版本號的舊名稱，請到 Manage plugins in development 移除舊項目、重新匯入這一版 manifest，並重啟 Figma。

## v1.4.0：從模板生成、交付稿整套 Section、排版整理、對照基底稿

**從模板生成**（「生成畫面」分頁）
1. 把模板畫面複製到目前檔案（插件不能跨檔讀取），在畫布選取模板（PC／Tablet／Mobile 可一起選）。
2. 貼上 `"mode": "from-template"` 的 JSON（格式見 `asset-studio-screen-spec.md` v0.9）→「建立畫面」。
3. 插件為每個狀態、每個裝置複製模板、套用 ops，排成 HM（Light／Dark）。報告列出未產生的狀態與原因、QA 結果；有基底指紋時另列對照結果。

**交付稿整套 Section**
1. 選取要交付的畫面，或直接選取從模板生成的 HM Section。
2. 貼上 `"mode": "deliverable"` 的 JSON →「建立畫面」。
3. 產出 HM、User Flows/Story、元件、畫面內容組件、userstory、快捷導覽，舊版移入 `_封存--`。

**對照基底稿**（「生成畫面」分頁下方）：在基底檔選取基底畫面 →「匯出基底指紋」；回到目標檔選取畫面或 HM →「比對」。

**排版整理**（「設計 QA」分頁第 4 張卡）：勾選 Page →「產生計畫」看預計調整的項目 →「執行計畫」→ 看幾何驗證。

## v1.4.0-beta.1：生成畫面整組交付、寫入前比較、指紋索引進度

**生成畫面分頁**
1. 貼上畫面 JSON（單一畫面或同一功能的狀態陣列，格式見 `asset-studio-screen-spec.md` v0.9）。
2. 需要 Dark 就保留「同時產生 Dark」（JSON 根層有 `themes` 時以 JSON 為準）。
3. 按「建立畫面」。插件會在目前頁面最右側（現有內容右邊 256）建立 `HM_<後台>-<頁名>--<日期> 修正`，裡面依排版指南排好 Light／Dark × PC／Tablet／Mobile，每張畫面上方有說明標籤。
4. 完成後報告顯示：錯誤、自我檢查結果（應為 0）、警告（例如「共用層代用」）與 Instance 統計；「複製報告 JSON」可直接貼給 Claude。
5. 手動調整後，選取 HM Section 按「對選取的 Section 重跑自我檢查」。
- 表格預設用 Hub `report-column-header`／`report-identifier-and-value`（12px）。`component.ref` 的候選元件若已收錄進 Hub，會自動改用 Hub，前提是 Hub 那一頁已加入指紋索引。

**寫入前比較**：Hub 的「套用整理」「套用 aiUsage」「正式核准」都只寫有變更的節點，完成時顯示「實際寫入 N 個節點／跳過 M 個未變更」。同一份 Review 再套一次應為寫入 0，Publish 清單不會多出假的變更。

**Hub 指紋索引**：第 1 張卡顯示每個 Page 的元件數與建立時間；建立時有逐筆進度與「取消」；結構沒變會先詢問是否重建；60 秒沒有進度會警告。

## v1.1.34：設計 QA、Page 複選

**設計 QA 分頁**
1. 勾選要檢查的 Page（或在畫布選取 Section 後按「只檢查目前選取」）。
2. 按「檢查勾選的 Page」。結果依規則分組，每筆都可以「定位」。
3. 按「複製報告 JSON」貼給 Claude 判讀；排版是否合理等視覺判斷，由 Claude 針對報告標出的地方截圖確認。

規則與智庫 `policies/screen-qa-rules.json` 同一份；智庫更新時把檔案內容貼到「規則」欄儲存。

**換成 Hub 的 Page 勾選**：在「2 · 產生替換計畫」勾選要處理的 Page，插件自動產生有效 Page 規則。

## v1.1.31：換成 Hub 改為只載入有效 Page、分批執行

v1.1.30 的作法會把全部 Page 一次載入，加上一次替換上百個實例，在 報表紀錄 這類大型交付稿會讓瀏覽器記憶體不足。v1.1.31 改成：

- 只載入有效 Page，歷史／Sketch Page 不會被載入。
- 「執行替換（一批）」每次處理一批（預設 120 個），畫面顯示剩餘數量，再按就繼續。
- 比對不一致、保留本地的實例不會被重試；要重新嘗試，就重新產生計畫。
- 本地元件不再自動加 `_封存/`；完成後改為列出有效 Page 上已不再使用的本地元件，由人工確認。

如果執行中曾經當掉，請先用版本紀錄還原到「BDHM 換成 Hub 前 …」，**重新產生計畫**之後再執行。

## v1.1.30：本地元件換成 Hub

交付稿裡常留著「從 Hub 收錄前的本地 Component 複本」。這些複本的實例不會跟著 Hub 修正一起更新。新分頁「換成 Hub」可以把它們改指到已發布的 Hub 元件：

1. **Hub 檔**：切到放元件的 Page（01 內部正式元件、03 共用模式、04 功能元件各分頁），各按一次「把目前 Page 加入 Hub 指紋索引」。索引會逐頁累加，存在插件的 clientStorage，換檔後不用複製貼上。預設不載入其他 Page（見 v1.1.28 的待發布變更問題）。
2. **交付稿**：先在 Assets → Libraries 啟用 Core Components Hub，再按「產生替換計畫」。插件用 variant 指紋（尺寸＋圖層型別統計＋文字）與 Hub metadata 的 `sourceRef` 配對本地元件，產生可編輯的 JSON：
   - `sets`：所有 variant 都吻合的組合，會執行。重複收錄的 Hub 元件會列在 `alsoMatches`。
   - `review`：部分吻合，不會執行；確認後可手動搬進 `sets`。
   - `unmatched`：Hub 裡找不到，不會執行。
   - 要排除某一組，刪掉或加上 `"skip": true`。
3. **試算**：列出每組會處理幾個實例與 variant 對應，不改動檔案。
4. **執行替換**：
   - 先自動存一個版本紀錄（`BDHM 換成 Hub 前 …`）。
   - 逐一替換並還原覆寫：文字、顯示狀態、內層替換、圖層名稱、內距、尺寸與 min/max。
   - 比對文字、子層寬度（容許 2px）與內層 variant 狀態；不一致就自動換回本地元件，列在「保留本地」並可定位。
   - 每組元件做一次 undo checkpoint。
   - （v1.1.31 起）本地元件不自動封存，完成後列出有效 Page 上已不再使用的本地元件。

只處理符合「有效 Page 規則」（預設 `Key Screens|Handoff`）的頁面。在另一個實例內或本地母元件定義內的實例不直接替換，以免連帶改動歷史 Page。替換計畫綁定 fileKey，拿到別的檔案執行會被擋下。

## v1.1.29：只輸出機器索引，保護人工治理文件

- 離線 ZIP 只包含 `component-source-map.md`、`page-index.md`、`pattern-index.md`、`patterns-bundle.md` 與 `hub-manifest.json`。
- `hub-structure.md`、`naming-standard.md`、`legacy-naming-map.md`、`migration-history.md`、`review-queue.md` 不放入 ZIP，避免 GitHub 上經人工補強的規則被插件範本覆蓋。
- ZIP 改名為 `backoffice-design-hub-generated-indexes.zip`，明確表示它是可覆蓋的機器索引，而不是完整智庫快照。
- 完整保留 v1.1.28 的零畫布讀取與 Evidence Key 清理。

## v1.1.28：零畫布讀取的離線智庫重建

- Figma 在 Library 檔案中由插件載入全部 Page，即使程式沒有執行 setter，也可能重新解析巢狀 Library 依賴並把大量母元件標為待發布變更。
- 因此 v1.1.28 停用「直接掃描全檔後匯出」；智庫輸出改為選擇既有 `hub-manifest.json`，完全離線重建 9 份 Markdown 與新版 manifest。
- 離線流程不呼叫 `page.loadAsync()`、`getNodeByIdAsync()`、Library Key getter 或 Component Property Schema，不讀取任何 Figma 畫布節點。
- 原 manifest 的 `fileKey`、`componentKey`、`componentSetKey`、功能說明與治理欄位都會保留。
- Evidence 內歷史 `Figma key=` 會同時從 Markdown、modules 與 `assets` 清除；正式結構化 Key 不受影響。

## v1.1.27：嚴格唯讀智庫匯出

- 「匯出 Hub 智庫」不再讀取 Figma 原生 `componentPropertyDefinitions`，避免舊版或大型 Library 在只讀掃描時被 Figma 正規化，進而出現大量待發布變更。
- Component／Component Set Key 與 Figma URL 照常匯出。
- Variant Property 與合法值改由 Component Set 子元件名稱（例如 `Type=Default, Size=Small`）推導。
- TEXT／BOOLEAN／INSTANCE_SWAP 等公開 Property 不在離線智庫中假裝為完整資料；AI／MCP 使用元件前應即時讀取實際 Component Schema。
- v1.1.26 的 Evidence Key 清理規則完整保留。

## v1.1.26：Evidence Key 安全清理

- 匯出 `patterns-bundle.md` 時，會自動移除歷史 AI Review Evidence 內嵌的舊 `Figma key=`。
- 匯出 `hub-manifest.json` 時使用同一清理規則，避免 Evidence 與正式 `componentKey` / `componentSetKey` 互相衝突。
- 只清理匯出結果，不改寫 Figma 節點中原有的 Review metadata，也不影響其他 Evidence 內容。
- AI／MCP 調用應以 `hub-manifest.json` 的結構化 Key 與 Markdown 的 `Library Key` 欄位為準。

本插件是免建置版本，不需安裝 Node.js、不需執行 npm，也沒有第三方 runtime 相依。

## v1.1.25：不觸發重新發布的安全智庫匯出

- 本版以 Development／私人插件方式讀取目前檔案的 `fileKey`；若從舊版升級，請先在 Manage plugins in development 移除舊項目，再重新匯入本版 `manifest.json`。
- Core 發布為 Team Library 後，直接按「匯出 Hub 智庫」即可。插件會補上 Component／Component Set Key、Figma URL、Component Properties 與 Variant Options，不必逐筆人工維護。
- 安全匯出不呼叫 Figma 的發布狀態 API；`publishStatus` 固定輸出 `NOT_CHECKED`、`published` 為 `null`，避免大型 Library 在匯出後又出現重新發布流程。
- `hub-manifest.json` 的 `libraryReadiness.keyedComponents` 會統計已取得 Key 的原生元件；是否發布完成以 Figma Library 面板為唯一真相。
- 原有逐 Page／記憶體快取流程不變；匯出完成後進度列會自動收起。

## 大型 Hub、自由視窗與分檔

- 插件視窗右下角可拖曳縮放，連按兩下恢復預設尺寸；設定頁也提供精簡、舒適、寬版三種快速尺寸。最後尺寸會保留到下次開啟。
- UI 在窄視窗會把設定欄位、資產列與 variant 操作改為單欄或換行，頁籤可水平捲動，長 canonicalId 不會撐破版面。
- 記憶體偏高時，資產總覽請先用「掃描目前 Page」；「掃描全部資產」與「重新排版所有 Hub Page」會載入多個 Page，應在記憶體安全時才使用。
- 若單一 Page 已有數百個頂層功能區，先到 Design Hub 將「每個 Page 最多功能區」設為 100，再反覆按「分出下一個 Page」，直到原 Page 低於上限。插件每次只搬一頁份量、留在原 Page，並建立同名的「分頁 2、3…」。
- 功能地圖只會增量掃描目前 Page；Guide 畫布僅列 Page／模組摘要。完整 Family 明細留在資產總覽與下載的 Markdown，避免 Core 的目錄文字再次長到超出可用畫布。
- Design Hub 的「Hub 分檔規劃（低負載）」只讀取 `05_代表畫面 / Reference Screens`，可分成 2–8 個檔案。計畫以 `canonicalFamilyId` 為不可拆分單位，避免 Desktop／Tablet／Mobile 或 Light／Dark 被拆到不同檔案；每一列的「選取此檔內容」會一次選取應複製的功能 Section。
- Figma 一般插件不能替使用者建立另一個獨立 Figma 檔案並安全搬完整節點樹，因此插件只產生 JSON／Markdown 計畫與分檔後核對。正確流程是：先複製到新檔 → 在新檔核對通過 → 最後才移除原檔的相同 family。

## 五檔索引治理與 AI 使用資格

### 五檔各自放什麼（v1.1.25）

在任一檔匯入五份最新版 `hub-manifest.json` 後，「五檔職責表」會自動依目前正式資產與唯一主責規則產生。它不是用關鍵字猜測，而是以 Family 主檔與模組歸屬統計 core、ref-01～ref-04 的主要模組、Family 數與功能範例。切回各檔時，可按「套用為本檔收錄範圍」保存到檔案身份；日後只要更新 manifest，再產生一次即可反映實際內容。

### 免逐筆對照的遷移工作區（v1.1.21）

1. 在五個檔案各自匯出 `hub-manifest.json`，於「資產總覽」匯入／更新五檔清單；也可以直接讀取先前下載的 `five-file-rebalance-plan.json`。
2. 開啟要整理的來源檔，確認「本檔索引身份」是 `core` 或 `ref-01`～`ref-04`。
3. 在「遷移工作區」按「分析目前檔案並建立批次」。插件會依計畫自動找出要搬的 Family，並按「目標檔案 × Page」分組。
4. 按「選取本批」後複製，切換到卡片顯示的目標檔案與 Page 貼上；完成後按「我已貼入，標記完成」。預設每批 20 個最外層節點，可調整為 1～80。
5. 插件只選取整個安全外框；若同一外框混有不同目標或未列入本批的 Family，會列為阻擋項目，不會連帶搬錯內容。
6. 全部貼入後，重新匯出目標檔 manifest、更新五檔總索引，再產生一次計畫做最終核對。跨檔副本仍遵守「先複製 → 核對 → 最後移除」；插件不會跨檔自動刪除。

### 驗證後安全清理（v1.1.22）

1. 五個目標檔都完成貼入後，使用 v1.1.29 讀取各檔既有的 `hub-manifest.json`，離線重建機器索引後再更新五檔清單。
2. 插件會以 canonicalId 或 `viewport|theme|state` variantKey 核對目標覆蓋；通過才顯示「移到 99_淘汰」。
3. 清理不直接刪除，來源外框會留在 `99_淘汰 / Deprecated` 供回復與追蹤；該 Page 不再計入跨檔活躍重複。
4. 本地 Component Master 若仍有 Instance 依賴，會保留 Master 並提示依賴數量；請勿手動刪除這些封存元件。
5. 五檔都清理後，再各自匯出 manifest 並更新清單；跨檔活躍重複與重整建議應歸零。


1. 在 Core、Reference Screens 01–04 各自開啟「資產總覽」，填寫「本檔索引身份」：建議使用 `core`、`ref-01`、`ref-02`、`ref-03`、`ref-04`，並寫清楚本檔收錄範圍。
2. 掃描資產後，可在每個 Family 直接設定 `allowed`（AI 可正式採用）、`reference-only`（只供理解／比對）、`blocked`（禁止採用）；也能先搜尋或篩選，再一次套用到目前結果中的全部 Family。
3. 五個檔案各自「匯出 Hub 智庫」，取得新版 `hub-manifest.json`。
4. 在任一索引檔的「五檔跨檔總索引」一次選入五份 manifest。之後搜尋功能時會直接顯示檔案代號、收錄範圍與開啟代表畫面的按鈕。
5. 下載「五檔重整計畫」可查看跨檔重複與建議唯一主檔。插件不會跨檔自動刪除；請依「先複製 → 重新掃描核對 → 最後移除副本」處理。

## 核心流程

### 一、來源專案設計稿

1. 在插件首頁選擇「專案設計稿」。
2. 按「掃描目前 Page」或先選取範圍後按「掃描目前選取」。
3. 下載 AI Review Package ZIP，內含三個核心檔案、可選縮圖與大型掃描的分批資料包：
   - `ai-review-package.md`
   - `ai-review-package.json`
   - `gpt-review-prompt.md`
   - `previews/*.png`（預設最多 36 張，可在設定調整或關閉）
   - `review-batches/*`（每批自己的 JSON、MD、Prompt 與相關縮圖）
4. 小型掃描可把完整 ZIP 提供給 GPT Plus；大型掃描建議在插件裡按「下載批次 1/N」，一次只提供一個批次 ZIP。也可按「複製 GPT 分析指令」。
5. GPT 必須依固定 schema，只回傳一個 JSON Object，而且 Screen/Component 即使判定 `skip` 也不可省略。
6. 將 GPT 完整回覆貼回插件，不需先刪前言或 code fence。使用分批資料包時可依任意順序逐批貼回；插件會顯示已完成與剩餘批次，全部到齊才進入整理預覽。
7. 插件會自動擷取 JSON、驗證 schema，並用非同步 Figma API 驗證每個 nodeId。
   - `scanId`／`inventoryDigest` 會阻止不同掃描範圍互相混貼；相同內容重新掃描仍會得到相同識別，可繼續使用已完成的回傳。
   - 插件會精確檢查回傳是否覆蓋本包全部 Screens/Components。回傳不完整時先要求補齊，不會把被 GPT 省略的 Dark 畫面誤報成來源設計稿缺漏。
   - 若 AI 把多裝置展示稿寫成 `multi-device`，插件會安全正規化為 `unknown`；AI 自創的 `state-showcase`、`screen-fragment` 等 role 會歸為 `supporting-artifact`，不會被默默升級成正式產品畫面。
   - v1.1.0 Prompt 遺漏的 component evidence 可由既有分類 reason 相容補齊，不需要重新發送整份 Review。
8. 在「整理預覽」覆寫勾選：
   - Screen：`keep`、`variant` 預設勾選。
   - Screen：`skip`、`duplicate`、`legacy` 預設不勾。
   - Component：`migrate` 預設勾選。
   - Component：`candidate`、`skip` 預設不勾。
9. 按「建立 Migration Pack」。
10. 插件會選取新建的 `📦 中文功能名 / English Name` Section。使用原生 Copy，打開 Hub，貼到 `06_待整理 / Intake`。

Migration Pack 只複製確認節點，不刪除或改寫來源。插件會先為完整 Review 建立全域 identity plan，再依需要分批；分批大小不會改變 canonicalId 或 family。Screens 依功能家族分組，家族內再依 Desktop、Tablet、Mobile 與 State 排列，Components 獨立分組。

### 二、Backoffice Design Hub

1. 在 Hub 檔案開啟插件，切到「Design Hub」。
2. 按「初始化 Hub Pages」。已有同名 Page 不會重複建立。
3. 把來源檔的 Migration Pack 貼入 `06_待整理 / Intake`。
4. 按「掃描 Intake」。
   - 清單可直接搜尋名稱、canonicalId、family、State 或 node ID；每一筆都能一鍵定位，不必再到 Layers 逐項找。
   - GPT 原本標記為 `duplicate`／`skip` 的項目會保留 action 並預設取消勾選。
   - 若同 family 的裝置／Theme／State 組合重複，驗證結果會顯示成可操作卡片，可逐筆「定位／排除」，或用「衝突組保留第一筆」批次排除。
   - `[DUP]` 或原始 Review 明確為 `duplicate` 的 Intake 副本可在確認後批次刪除；其他節點即使知道 node ID 也會被安全規則拒絕。
5. 在整理預覽確認或修改：
   - 中文名 / English Name
   - canonicalId / canonicalFamilyId
   - 裝置 / Theme / State
   - **功能說明**（這個畫面/元件實際在做什麼、給誰用——寫給日後維護者與 AI/MCP 看的白話文說明，非技術同事也能直接在這裡填寫或修改）
   - sourceLayer
   - status
   - AI 使用資格（allowed / reference-only / blocked）
   - Page Type
   - 目的 Page
6. 按「套用整理」。插件只搬移資產容器與調整頂層排版，不修改容器內部 UI 或 Auto Layout；預設同步更新本檔功能樹狀目錄。
7. 按「匯出 Hub 智庫」，瀏覽器會下載 9 份 Markdown 與 1 份 `hub-manifest.json`。

### 三、資產總覽（在 Hub 檔案裡搜尋、定位任何已整理資產）

當 Hub 裡的資產多到用圖層面板肉眼找不到時，切到「資產總覽」分頁：

1. 按「掃描全部資產」，插件會掃描目前這個檔案裡每一個已標記 canonicalId 的畫面/元件（包含還在 `06_待整理 / Intake` 裡、尚未套用整理的），列出總數與各 Page 的分布。
2. 用搜尋框（比對 canonicalId、中英文名稱、功能說明與 node ID）或下拉篩選（Page／kind／sourceLayer／status）縮小範圍；若已知 node ID，也可直接貼到「依 node ID 定位」。
3. 預設的「功能地圖」採 **模組 → canonical family → variants** 三層呈現。每個 family 先顯示功能名稱、白話用途、裝置／Theme／State 覆蓋、所在 Page 與治理狀態；展開後才列出每個 variant，避免一次看到一長串 `-desktop`、`-desktop-dark-pc` 技術項目。
4. 切換「待處理佇列」會只顯示缺功能說明、裝置／Theme unknown、candidate、仍在 Intake、重複 canonicalId／Variant、已標記副本等需要處理的資產；問題會直接以中文標籤顯示在 family 與 variant 上。
5. 可額外依 Device、Theme 篩選。每個 family 都有「定位代表畫面」，每個 variant 也保留「定位」與「複製 ID」；定位會切換到資產所在 Page、選取節點並縮放，不用在圖層面板裡找。

單檔「功能地圖」仍只定位目前開啟的 Figma 檔案；「五檔跨檔總索引」則可把五份 manifest 合併成總查詢入口，結果會顯示資產實際所在檔案並開啟對應 Figma 連結。跨檔資料來自匯入 manifest，因此某一檔有異動後需重新匯出並再次匯入該檔清單。

若列表顯示「尚未填寫功能說明」，可直接點該筆的「補功能說明」：可只儲存此筆，也可一次套用到相同 canonicalFamilyId 的全部 Desktop／Tablet／Mobile、Light／Dark variants。儲存後會更新插件 metadata，Component/Component Set 也會同步標準格式的 Figma 原生 Description；下一次匯出 Hub 智庫時，MD、hub-manifest.json 與 review-queue.md 會自動反映新內容。若元件原本是完全手寫、非本插件格式的 Description，插件會保留原文並在後面追加獨立的 Backoffice Design Hub 區塊；再次編輯只更新該區塊，不會反覆追加。

「本檔人工閱覽功能地圖」會在 `00_說明 / Guide` 維護一個輕量單一文字摘要，只列檔案 → Page → 模組與數量，不再把數百個 Family、variants 與 node ID 攤在畫布。完整可搜尋明細留在插件、JSON 與下載的 Markdown。它不複製任何畫面，重複更新只覆寫同一份文字；一般按鈕沿用逐 Page 快取，外部修改後切到該 Page 按「增量更新目前 Page」，不會再偷偷掃描全檔。

### 四、重用稽核（驗證 AI／Figma MCP 生成的新畫面是否真的重用了索引元件與共用元件庫）

當你請 AI（透過 Figma MCP）依照這份索引 + 規格生成新功能畫面後，用這個分頁驗證它是否真的重用了既有元件，而不是畫了一個外觀相似但實際上獨立的圖層。判斷依據是 Figma 檔案本身的結構事實（一個真正的元件重用一定是 `INSTANCE`，且 `getMainComponentAsync()` 一定能解析回一個真實主元件），而不是 AI 自己的文字聲稱——這一點無法被造假，AI 說「我用了 Badge 元件」不能算數，實際是不是 instance、連到哪個主元件，才算數。

分兩步驟：

1. **匯出共用元件庫索引**（在共用元件庫檔案內操作，不是 Hub 檔案）：開啟共用元件庫檔案、開插件、切到「重用稽核」，按「匯出目前檔案元件清單」。插件會掃描該檔案每個 Page 頂層的 Component／Component Set，記錄原生、跨檔案穩定的 Figma `key`、名稱與 Description，並且**同時下載兩份檔案**：
   - `library-components.json`——供本插件「重用稽核」比對用，會自動複製到剪貼簿。
   - `shared-library-index.md`——給人看、也給 AI/Figma MCP 讀的說明文件，建議放進 GitHub repo（可與 Hub 智庫放在一起，兩者識別系統不同——這份用 Figma `key`、Hub 索引用 `canonicalId`——檔名不會撞名）。文件內附有 AI/Figma MCP 的建議查找順序。
   
   **這一步要求共用元件庫是已 Publish 成 Team Library 的檔案**——key 才具有跨檔案比對意義；純複製貼上、未發佈的元件在每個檔案會產生不同的 key，無法可靠比對，也會在 `shared-library-index.md` 開頭被列為警告。
2. **稽核選取範圍**（回到 Hub 檔案操作）：把上一步的匯出結果貼進「重用稽核」分頁並按「載入」（會存進插件本機儲存，之後不用每次重貼）。選取 AI 剛生成好的畫面（或整頁），按「稽核選取範圍」。報告會把範圍內每一個 INSTANCE 分成五類：
   - **hub-reuse**　主元件是本地、已標記 canonicalId 的 Hub 資產 → 真的重用了索引元件，並帶出對應的功能說明可比對是否符合規格。
   - **library-reuse-confirmed**　主元件是遠端元件，且 key 出現在剛載入的共用元件庫索引裡 → 真的重用了共用元件庫。
   - **remote-unmatched**　主元件是遠端元件，但 key 不在目前索引裡 → 可能用了別的檔案／別的元件庫，或索引還沒更新，需要人工確認。
   - **local-untracked**　主元件是本地元件，但沒有 canonicalId 標記 → AI 可能自己畫了一個獨立元件，而不是重用既有的。
   - **unresolved**　完全解析不到主元件 → 節點可能已失效，需要人工檢查。
   同時列出範圍內所有「本地、未標記 canonicalId 的 Component/Component Set」，當作「AI 疑似為此新功能建立的全新元件」候選清單——如果確實是合理的新元件，再走一次既有的 Migration Pack → Intake 流程正式收錄進索引，並在功能說明裡註明是為哪個新功能建立的。
   - 每筆結果旁都有「定位」按鈕（沿用資產總覽的同一套定位機制），可以直接跳到畫布上該節點確認。

**這個稽核能證明什麼、不能證明什麼**：能證明「這是不是一個真正重用的元件 instance，以及它連到哪個主元件」；不能證明 AI 是否依規格正確設定了該 instance 的 variant/property（例如該用 Badge 的 `error` 變體卻設成了 `default`）——這部分仍需要人工或額外的視覺比對。`library-reuse-confirmed` 的可靠性也仰賴共用元件庫確實維持已發佈狀態，且稽核前有先重新匯出最新索引（元件庫新增/更動後記得重新匯出、重新載入）。

**共用元件庫裡「母元件＋改過來的版本」並存也支援**：這種情況常見的實作方式是同一個 Component Set 底下有多個 Variant（例如 `Header` 這個 set 底下有 `Variant=Default`／`Variant=Modified`），「匯出目前檔案元件清單」會展開每個 Variant 各自記錄自己的 key，因為 Figma 裡一個 instance 一定連到某個具體的 Variant、而不是連到 Set 本身，各自有獨立的 key 才能在稽核時被正確比對到。如果母元件與改過的版本不是用 Variant 建模、而是兩個各自獨立、但名稱剛好相同的元件，稽核依 key 比對仍然正確，只是 `shared-library-index.md` 裡會出現「名稱重複」的提醒，建議幫其中一個補上更好分辨的名稱或 Description，方便人與 AI 一眼分辨。

### 五、來源與 Hub 自動對帳

完成一次 AI Review 並把 Migration Pack 整理進 Hub 後，到「重用稽核」按「比對最近一次 Review 與 Hub」。插件會用來源 nodeId 的穩定映射逐筆比較：

- 預期保留的 screen／component 是否漏搬。
- 同一來源 nodeId 是否被整理成兩個 Hub 資產。
- canonicalId、canonicalFamilyId 是否與完整 Review 的 identity plan 一致。
- viewport、theme、state、pageType、kind 與功能說明是否一致。
- Hub 內部是否另有 canonicalId 或 variantKey 碰撞。

結果可下載成 `source-hub-reconciliation.md` 與 JSON；平常只需處理錯誤與警告，不必人工逐張排查。

## Hub Pages

- `00_說明 / Guide`
- `01_內部正式元件 / Internal Components`
- `02_頁面模板 / Page Templates`
- `03_共用模式 / Shared Patterns`
- `04_功能元件 / Feature Components`
- `05_代表畫面 / Reference Screens`
- `06_待整理 / Intake`
- `07_候選 / Candidate`
- `99_淘汰 / Deprecated`

正式整理時採有界索引結構：Hub Page → `[canonicalFamilyId]` 功能大 Section → `Light/Dark × Desktop/Tablet/Mobile` 小 Section → 實際 State 畫面／元件。模組分類仍保存在 metadata、MD 與 manifest，不以巨大模組外框包住整頁。Light/Dark 固定分列，Desktop/Tablet/Mobile 固定分欄；功能大 Section 再依實際尺寸排成平衡 Grid。頁面頂層依 `List → Create → Edit → Detail → Dashboard → Modal → Drawer → States → Flow → Other` 排序。

## 掃描內容

插件同時保留 lossless raw inventory 與去噪後的 AI-facing inventory，不要求你改變原始 Figma 編排。容器、User Flow／Story、規格、驗證說明與元件展示會保留在 raw／supportingArtifacts，但不會預設當成產品畫面；Component Set 的子 Variant 會折疊成一筆 Set 摘要。可讀取的內容包括：

- Page / Section / Frame / Component / ComponentSet / Instance
- Node ID、名稱、父層路徑、尺寸、座標
- Auto Layout 摘要
- children 類型統計與結構 fingerprint
- Text 摘要
- Component Properties、Variant definitions/options
- Instance 的 Main Component（使用 `getMainComponentAsync()`）
- local / remote 線索與本地 dependency 摘要
- bound Variables 與 Theme 線索
- Desktop / Tablet / Mobile、Page Type、State 推測
- Table 類的 columns/actions 文字摘要

初步分群會參考名稱正規化、空間尺寸、結構 fingerprint、component composition、viewport 與 state。差異類型包括：

- `exact-duplicate`
- `data-only`
- `schema-variant`
- `feature-variant`
- `extended-variant`
- `different-screen`

這些是機械式初判，最後仍交給 GPT 與人工整理預覽共同決定。

## Local Component Migration Score

- Local：+30
- ComponentSet：+20
- 多畫面使用：+20
- 跨 RWD：+20
- 有 Variant：+15
- remote/vendor：-100
- 只用一次：-15
- wrapper：-15

Inventory 會同時輸出分數、建議 action 與每一項加減分理由。

## Metadata

Migration Pack 與整理後資產會用 Figma `pluginData` 保存可用欄位：

- canonicalId（每個 Hub 節點保證唯一）
- canonicalFamilyId（保留原本共用的 id，供 AI/MCP 找出同一畫面/元件家族的其他 RWD/Theme/情境 variants）
- functionId / variantKey（`viewport|theme|state`）
- role（product-screen / supporting-artifact / container / component）
- displayNameZh / displayNameEn
- moduleZh / moduleEn
- pageType
- viewport
- theme（明確的 light / dark / both / variables / unknown）
- state
- differenceType
- reviewAction（保留 GPT 原始 keep／variant／duplicate／skip／migrate／candidate 判斷，供 Intake 自動排除已知副本）
- canonicalNodeId
- sourceLayerCandidate / sourceLayer
- status
- legacySource
- aliases
- **functionSummary**（這個畫面/元件實際的功能與用途，白話文；與 aiReviewReason 是兩個獨立欄位，不互相取代）
- aiReviewReason（當初判斷 action/分類的理由，不是功能說明）
- migrationScore
- themeStrategy / themeSupport
- confidence / evidence / needsHumanReview / reviewStatus
- sourceRef（來源 file / page / nodeId，供自動對帳）
- Variant property/value recommendations

命名顯示採 `[canonicalId] 中文 / English Name`；canonicalId 採 kebab-case、每個 Hub 節點各自唯一。aliases 保留舊名稱，不回頭批量更名歷史設計稿。

### canonicalId／功能說明在 Figma 端如何可見（不只存在 pluginData 裡）

`pluginData` 只有這個插件自己讀得到——包含官方 Figma MCP 在內，任何其他工具透過 Figma 的檔案結構讀取設計時都看不到 `pluginData`。因此除了 pluginData，這個插件還把最關鍵的兩個資訊寫進 Figma 原生、任何工具都讀得到的欄位：

1. **圖層名稱**：固定格式 `[canonicalId] 中文 / English Name`，套用整理後畫面與元件都會有。只讀取節點名稱的工具（例如透過 Figma MCP 查詢設計檔的 AI）可以直接拿到 canonicalId，回頭到匯出的 MD 智庫裡查完整資訊。
2. **元件 Description**：Component / Component Set（不含代表畫面，因為 FRAME/SECTION 沒有這個原生欄位）額外把 canonicalId、功能說明、sourceLayer/status/family 寫進 Figma 原生的 Description 欄位（Dev Mode、Assets 面板都看得到），讓 AI 或工程師檢視元件時不需要另外打開 MD 智庫就能知道這個元件是做什麼的。

想讓 AI 完整理解一筆資產的功能與定義，建議流程是：先在 `hub-manifest.json` 或 MD 智庫依關鍵字/canonicalId 找到資產與其功能說明，再用該筆記錄的 Figma page/node id 對應到實際節點。

## 兩層索引

插件主要建立 Backoffice Product UI Index：內部正式元件、共用 Pattern、功能元件、頁面模板與代表畫面。

Vendor/Core Design System Index 只作來源引用：

- `vendor-core`：外購或原始母元件，不遷移 Master。
- `internal-core`：Hub 內正式後台元件。
- `shared-pattern`：跨功能 Pattern。
- `feature`：特定功能元件。
- `candidate` / `local` / `deprecated`：待審、來源本地或淘汰資產。

AI 使用順序為 internal-core → vendor-core → shared-pattern/feature → new custom UI。

## Theme 與 Variant

`themeStrategy` 支援 `variables | variant | manual`；每個畫面另保存明確 `theme: light | dark | both | variables | unknown`。最近一層的明確祖先標籤優先，沒有證據就保留 unknown。只有 family 已明確同 Light/Dark 分流後才檢查缺少的 Dark 裝置。插件不會為 Light/Dark 自動複製兩套 Component。

推薦 Variant Properties：State、Size、Type、Layout、Theme、Density、Orientation、Emphasis。

推薦 Values：default、hover、focus、active、selected、disabled、loading、error、empty、expanded、collapsed、light、dark、sm、md、lg。

Legacy Variant 對應透過 aliases、canonicalId、canonicalNodeId、state 與 `legacy-naming-map.md` 保存，不會破壞舊稿。

## MD 智庫輸出

- `hub-structure.md`
- `naming-standard.md`
- `legacy-naming-map.md`
- `component-source-map.md`
- `page-index.md`
- `pattern-index.md`
- `patterns-bundle.md`
- `migration-history.md`
- `review-queue.md`
- `hub-manifest.json`（唯一機器真相來源；MD 由相同 records 產生）

每筆索引會盡量包含雙語名稱、canonicalId、canonicalFamilyId、variantKey、kind、role、sourceLayer、status、aliases、Figma Page/Section/Node ID、功能說明、遷移備註、Page Type、Responsive、States、Theme、Evidence、Review Status、Legacy mapping、Migration Score/Source 與 AI 使用規則。`review-queue.md` 只列需要處理的問題，`hub-manifest.json` 保存完整階層與稽核結果。

## 安全界線

- 無外部網路需求與外部 API。
- 不刪除來源設計稿；只有使用者確認後，才可刪除仍在 Intake 且名稱以 `[DUP]` 開頭或原始 Review 明確標為 `duplicate` 的副本。
- Migration Pack 在目前來源檔建立 copy。
- Apply Organization 只作用在目前開啟的 Hub 檔。
- 不跨檔直接寫入，跨檔使用 Figma 原生 Copy/Paste。
- manifest 使用 `documentAccess: "dynamic-page"`。
- Node lookup 全部使用 `figma.getNodeByIdAsync()`，Instance 主元件使用 `getMainComponentAsync()`。

## 已知限制

- 插件無法判斷所有產品語意；機械分群、Table 欄位與 Theme 都是提示，應由 GPT 與人工預覽確認。
- Figma Library API 對遠端元件細節的可見度取決於檔案權限與元件是否已載入。
- AI Review Package 預設匯出最多 36 張 480px 寬縮圖；超過上限的畫面仍完整存在 MD/JSON。縮圖會依父層功能語意、composition/state、裝置與 Theme 分散抽樣，不再直接取前 36 張；掃描摘要與 MD 會列出語意群組與結構狀態覆蓋率。可在設定把上限調到 0–80。
- 本地元件使用量優先透過 Figma `INSTANCE → mainComponent → COMPONENT_SET` 結構計算，並把父元件的畫面使用情境傳遞給巢狀依賴元件；只有目前 Figma runtime 不支援時才退回名稱比對。JSON/MD 會明確標示 `usageCountMethod` 與 `usageEvidence`。
- 畫面名稱只有 `PC`、`Tablet`、`Mobile` 時，插件會以最近的有意義父層路徑建立 `semanticGroupKey`，避免大型功能被拆成近乎一張一個 review batch。
- 「AI Review Package」與「匯出 MD 智庫」的批次下載已改成單一 zip（不再逐一觸發多次瀏覽器下載），一般情況下不會再被瀏覽器的多檔下載限制擋掉；若瀏覽器仍跳出下載確認視窗，允許即可，或改按檔名旁的「下載」逐一取得單一檔案。
- Local Component Migration Score 會正規化 Instance／元件名稱後估算使用次數；大量掃描不逐一解析所有 Instance 的 Main Component ID，因此大幅改名的 Instance 仍可能低估。最終可用「重用稽核」的實際 INSTANCE → mainComponent 關係確認。
- 若資產是直接手動貼入 Hub 分類 Page、而非透過「掃描 Intake → 套用整理」流程整理進來，該資產不會有 canonicalId 等 pluginData，因此不會出現在「匯出 MD 智庫」的結果中；請一律先經過 Intake 流程再手動微調。
- 「套用整理」本身不會偵測跨模組的 canonicalId 重複；「掃描 Intake」與「匯出 MD 智庫」都會做重複檢查（前者提前預警、後者最終把關）。建立 Migration Pack 時，canonicalId 會保證每個節點各自唯一——同一個代表畫面的 RWD/Theme/情境 variants 不會共用同一個 canonicalId，而是各自帶有獨立的 canonicalId，並透過 `canonicalFamilyId` 保留「這些節點屬於同一個家族」的關係，AI/MCP 可用 canonicalFamilyId 找出彼此。因此若「掃描 Intake」或「匯出 MD 智庫」真的顯示重複 canonicalId 警告，代表兩個不同節點確實被指派了同一個 canonicalId（例如同一個 Migration Pack 被貼進 Hub 兩次、手動複製貼上繞過 Migration Pack、或資產是舊版本插件建立的 pack），需回到整理預覽或 Migration Pack 來源修正其中一筆。
- **舊資產若缺少功能說明**：直接在「資產總覽」點「補功能說明」即可，不必搬回 Intake。只有完全沒有 canonicalId、尚未被插件標記的節點，才需要先走 Intake 整理流程。
- **舊版索引排得過長、Theme/裝置混排或 v1.1.8 外框過大**：安裝 v1.1.13 後，把 Grid 的兩個進階欄位清空為 Auto，再按「重新排版所有 Hub Page」。插件會攤平舊模組外框，並把每個 family 轉成 `功能大 Section → Theme × Device 小 Section → State 畫面`。代表畫面的 Light/Dark 固定分列、Desktop/Tablet/Mobile 固定分欄；元件 family 只保留實際存在的列與欄，外框依元件內容縮放，不會在左側預留不存在的裝置空間。不需要重新掃描來源或重跑 GPT，也不會改資產 canonicalId。大型 Page 可用「上一個／下一個／最後一個功能」定位。
- **大量掃描的 GPT 回傳只剩有縮圖的項目，或貼回後誤報缺少 Dark**：v1.1.13 會先核對精確筆數與 nodeId 集合；資料不完整時只顯示缺少項目，不會執行 missing-dark。請重新用 v1.1.13 掃描一次，改下載畫面上的分批 ZIP，逐批交給 GPT 並貼回。插件會保存已通過的批次，不必一次等待整份大型分析。
- **出現整排「不在最近一次掃描的 inventory」**：代表 GPT 回傳與插件目前記住的掃描範圍不同。v1.1.13 會以 `scanId`／`inventoryDigest` 改成一筆批次不符提示；回到該回傳所屬的原始範圍重新掃描，或改貼目前資料包的回傳即可，不要手動改 nodeId。
- **貼回 GPT 結果後，按「套用整理」才出現大量 `...|default` 重複**：v1.1.11 的整理預覽只提供少數固定 State 選項，會讓 `add-success-modal-open`、`empty-search`、`price-range-filtered` 等有效自訂 State 在畫面上退回 `default`。v1.1.12 已改為完整保留 State 的可編輯欄位，並在按套用前即時驗證；遇到真正重複時，也只會顯示一筆包含節點名稱與 nodeId 的問題。升級後重新「掃描 Intake」即可，不必重跑 GPT 或重建 Migration Pack。
- **Ignore Auto Layout 的畫面超出 Section**：v1.1.10 會使用 Figma 的 rendered bounds 把 absolute/Ignore Auto Layout 可見溢出算進小 Section 尺寸與 padding，不會關閉或修改原畫面內部的 Auto Layout。若父 Frame 本身開啟 `Clip content`，被裁掉的內容本來就不屬於可見範圍，插件不會擅自解除裁切。
- 跨頁重複偵測（掃描時的 `existingMatch` 提示）是啟發式比對，不是保證正確：以 Figma 元件 key 相同信心最高；名稱＋內部結構（節點型別統計）皆相符次之；只有名稱相似則信心最低，只是提醒、不會自動排除。改版面配色、拆合圖層或大幅調整內容，都可能讓同一個畫面/元件比對不出來，最終仍需 GPT 與人工在整理預覽階段確認，不能單靠這個提示自動判斷。
- 「重用稽核」只驗證「用的是不是一個真正的元件 instance、以及它連到哪個主元件」這個結構事實，無法判斷 AI 是否依規格正確設定了該 instance 的 variant/property（例如該用 Badge 的 `error` 變體卻用了 `default`），這部分仍需人工或視覺比對；`library-reuse-confirmed` 只在共用元件庫確實是已發佈的 Team Library、且稽核前有重新匯出並載入最新的元件庫索引時才可靠——元件庫更動後忘記重新匯出，會讓原本該相符的元件被誤判成 `remote-unmatched`。
- 「套用整理」與「建立 Migration Pack」在搬移／複製節點前，現在會自動預先載入該節點底下 TEXT 用到的字型（避免 Figma 的 `unloaded font` 擋下 `appendChild`）；但如果某個字型這台電腦根本沒安裝（例如原始設計者的付費／試用字型，像 Fontspring 的 Demo 字重，只裝在他自己的電腦上），還是會載入失敗。預設情況下該項目會被列在「未搬移／略過」清單裡並附上原因（提示可開啟下方的自動代換設定，或先在這台電腦安裝該字型）；若在「設定」分頁開啟「找不到字型時自動代換」，插件會改把那段文字換成系統一定找得到的字型（依序嘗試 PingFang TC / Noto Sans TC / Microsoft JhengHei / Inter），讓項目照樣能搬移成功，並在結果裡列出哪些項目、哪些字型被代換過——不會悄悄處理。這個代換只發生在已經搬進 Hub／Migration Pack 的**副本**上，絕對不會回頭修改來源設計稿的原始節點；來源檔案裡的文字圖層完全不受影響。

## 開發驗證

如需重新驗證，請在插件資料夾執行：

```bash
npm run check
```

檢查包含：

- `code.js` 語法
- `ui.html` inline script 語法
- JSON extractor smoke tests
- 基本流程與 manifest smoke test
- 禁止同步 `figma.getNodeById()` 搜尋
- `getNodeByIdAsync()` 與 `getMainComponentAsync()` 存在檢查
- Hub 組織邏輯（collectOrganizable / ensureBilingualSection / migrationScore / findDuplicateCanonicalIds / resolveUniqueCanonicalIds）以模擬的 Figma 節點樹驗證行為
- 換成 Hub 流程（指紋索引、替換計畫、覆寫還原、不一致自動換回、有效 Page 限制、封存）以模擬的 Component／Instance 驗證行為

## 檔案結構

```text
backoffice-design-hub-manager/
├─ manifest.json
├─ code.js
├─ ui.html
├─ README.md
├─ GPT_REVIEW_FORMAT.md
├─ CHANGELOG.md
├─ package.json
└─ tests/
```
