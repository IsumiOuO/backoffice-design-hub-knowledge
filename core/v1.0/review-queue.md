# Review Queue

> 只列出需要人工確認或 metadata 不完整的資產；結構性衝突同時列於 hub-manifest.json 的 audit。

- Errors: 0
- Warnings: 0
- 待人工確認資產: 0

## Library 調用檢查

- 匯出模式: 安全 Key 索引（不呼叫 Figma 發布狀態檢查，不會要求重複發布）
- fileKey: 可用
- Hub 標記為 component: 543
- 實際為 Figma Component / Component Set: 543
- 已取得 Library Key: 543
- 非原生元件容器: 0
- 缺少 Library Key: 0
- 發布狀態: 本次不檢查；請以 Figma「Review unpublished changes」面板為唯一真相

## 結構問題

- 無

## 待人工確認資產

### RQ-2026-09-22-01：patterns-bundle Evidence Key 過期

- 嚴重度：High
- 狀態：待修正匯出器
- 影響檔案：`core/v1.0/patterns-bundle.md`
- 影響範圍：目前含有 `Figma key=` 的 71 筆 Evidence 全部與同一資產的正式 Library Key 不一致。
- 正式 Key 來源優先順序：
  1. `hub-manifest.json`
  2. 各資產區塊的 `Library Key`
  3. Live Figma Main Component／Component Set Key
  4. Evidence 文字不得作為調用 Key
- 暫時處理：AI／MCP 遇到 Evidence Key 與正式 Key 不一致時，必須忽略 Evidence Key，並以 Manifest、Library Key 與 Live Figma 驗證結果為準。
- 修正方式：更新 Backoffice Design Hub Manager 匯出器，移除 Evidence 自由文字中的舊 `Figma key=`，避免同一資產存在第二份可過期的 Key。
- 驗收條件：
  - 重新匯出後，`patterns-bundle.md` 的 Evidence 不再包含自由文字形式的 `Figma key=`。
  - `hub-manifest.json` 與正式 `Library Key` 欄位維持不變。
  - AI／MCP 仍可透過 canonicalId 與正式 Library Key 正確調用元件。

### RQ-2026-11-17-01：帳號群組收錄後續整理

- 嚴重度：Medium
- 狀態：已完成（2026-11-18）
- 影響範圍：Hub `07_候選 / Candidate` 分區 297:2（帳號管理／角色管理／個人設定 Key Screens 收錄，共 98 個元件）
- 已完成：
  - 82 個元件正式命名為 `[canonicalId] 中文 / English`，status: candidate；其中 38 個取代舊版。
  - 38 個舊版（系統帳號 8/21 版）移到 `99_淘汰 / Deprecated`，manifest canonicalId 改為 `<id>--legacy-20260821`，aiUsage: blocked。
  - 屬性名稱統一：`Property 1`→狀態、`status`→狀態、`device`→裝置、`type`→分頁／類型。
- 處理進度：
  1. ✅ 16 個 `_重複/` 複本：逐組比對結構完全一致；36 個引用改指向正本（保留文字覆寫，例如「刪除角色」），複本已刪除，manifest 移除對應 `--dup-*` 紀錄。
  2. ✅ `role-details`（298:46673）：`device3`→`PC&Tablet`、`device4`→`Mobile`（依寬度 344／320 判定，皆為已停用狀態）。
  3. ✅ `類型17`：為 `類型=Down` 的完全複本且未被使用，已隨複本 298:45826 一起移除。
  4. ✅ 裝置值統一為半形 `PC&Tablet`（298:41960、298:42067、298:43316、298:45764）。
  5. ✅ 82 個元件升級為 approved（2026-11-18，Daigu 確認）：8 個共用模式移到 `03_共用模式`，74 個功能元件移到 `04_功能元件 · 分頁 6`，依 Hub 版型放在各自的 `[canonicalId]` 分區內；`07_候選` 原分區 297:2 已移除。
- 詳細對照表：Claude 專案文件 `claude/hub-intake-account-2026-11-17.md`。

### RQ-2026-12-10-05：插件 BDHM v1.6.0

- 嚴重度：Medium
- 狀態：已完成（新帳號實作，`npm run check` 625 項全過）；換成 Hub 照名稱還原待在系統帳號檔實測
- 換成 Hub 照圖層名稱還原覆寫（RQ-2026-12-10-01 待辦）：
  - 結構相同時照位置還原，保留改過名的圖層。
  - 結構不同時照「名稱＋同名第幾個」的路徑找；名稱在兩邊都唯一才允許跨層對應，找不到就跳過。
  - 結果報告新增「N 個圖層在 Hub 找不到同名圖層」。
- 新增 `columns`（換欄位）op：
  - 以模板表頭／資料列的母元件為底，整組 variant 複製成本頁候選元件（Section「候選元件--換欄位」），再重排、複製或刪除欄位。
  - `field` 讓後續 rows 用新欄位鍵；`width` 讓表頭、資料列同寬。
  - 已在 Figma 用帳號管理表頭／資料列實測：6 欄對齊，白灰交錯保留。
- 離線匯出捨棄過時記錄修正（v1.5.16 沒生效）：
  - 原因：舊快取把全檔掃描的每一頁都存成「掃過」，沒有時間，新舊兩頁都算新的。
  - 修正：每頁記錄掃描時間；同一個 ID 跨頁時，留最近掃描的那頁；捨棄清單逐筆列出。
  - 用 12-10 的 manifest 加舊快取重跑：755 → 740，沒有重複。
- 下次匯出：逐筆看「捨棄」清單；舊 Page（分頁 2～5）上的元件如果還在 Hub，代表 Hub 真的有重複，要移到 99_淘汰。

### RQ-2026-12-10-01：插件 BDHM v1.5.17

- 嚴重度：Medium
- 狀態：已完成（新帳號實作，`npm run check` 615 項全過）
- 從模板生成：每個狀態可指定 template；details 彈窗；swap 支援 `to.hub`，並預設沿用原本的 variant；remove 支援 `find.text`（目標在實例內時改為隱藏，外框變空就一起拿掉）；texts 只略過含 navigate 的 Sidebar。
- 模板索引：匯出畫面原文與資料列圖層（`tools/asset-studio/templates.json`）。
- Dark Section 改用切換變數模式。
- 換成 Hub：內層狀態比值；掃描 Intake 加速。
- 離線匯出：合併「資產總覽 → 掃描目前 Page」的結果，捨棄別頁的過時記錄（v1.5.15～16）；沒有 pluginData 的元件從名稱與 Description 補出記錄（v1.5.17）。
- 已知問題：換成 Hub 時依圖層位置還原覆寫，內部結構不同的元件（例如固定操作欄）會套錯圖層，目前改用 MCP 直接替換。**排入插件 v1.6**（Daigu 2026-12-10 決定）：改成依圖層名稱還原，與新增「換欄位」op（以模板資料列為底直接換欄）一起做。
- 新增 `tools/asset-studio/`：「規格轉畫面 JSON」網頁，優先從模板生成。

### RQ-2026-12-10-02：Hub 收錄（已核准、已發布）

- 2026-12-09：`login-device-table-row`、`login-device-table-header`。
- 2026-12-10：
  - `account-table-sticky-action-column`（帳號管理列表固定操作欄）
  - `account-list-toolbar-desktop`（帳號列表工具列－PC，高度 64）
  - `account-password-change-button`（修改密碼按鈕）
- Review JSON：`handoff/2026-12-10-hub-intake/`。

### RQ-2026-12-10-03：Hub 修改（已發布）

- `account-management-table-header`：角色欄最小寬度 120；帳號啟用狀態、雙重驗證啟用兩欄寬 104（資料列同步）。
- `cross-site-compensation` 表頭：商戶欄最小寬度 60。
- `login-device-table-row`／`header`：欄寬照 account-management 設定。
- `create-account-information`：新增屬性「後台」。
  - 系統後台（預設）：顯示「是否啟用帳號」開關。
  - 平台後台：顯示帳號建立來源提示。
  - 系統後台「已輸入」狀態的初始密碼顯示 12345678。
- `update-user-password`：內層改用 Hub 的 `account-status-item`、`account-password-change-button`，原本引用交付稿的本地元件。

### RQ-2026-12-10-04：系統帳號交付稿換成 Hub（Key Screens 0821）

- 已換：修改帳號資訊、建立帳號資訊、修改密碼按鈕、工具列、固定操作欄；範例文字統一為「使用者01」「12345678」。
- 未換：row／header-帳號管理列表、詳細資訊、帳號資訊總覽、篩選器-帳號狀態，因為只在封存區或 User Flow 使用。
- 替換計畫：`handoff/2026-12-10-hub-intake/swap-plan-0821-2026-12-10.json`。
- hub-manifest 已用插件 v1.5.17 重新產生（740 筆）：新增營運總覽 5 個、帳號 5 個元件；捨棄 15 筆指向 99_淘汰 的 `--legacy-*` 過時記錄；先前補的系統角色 nodeId 都保留。

### RQ-2026-12-08-02：hub-manifest 補 5 個系統角色元件的來源節點（sourceRef.nodeId）

- 嚴重度：Low
- 狀態：已完成（2026-12-08）
- 依據：`handoff/2026-12-08-hub-manifest-nodeid/RQ-2026-12-08-02.md`；系統帳號 `Jr9k7HAjqWyydr5UQTzO10`，由新帳號以 Figma MCP 唯讀查得。
- 修改：`sourceRef.nodeId` 填入 10688:33739、10691:90285、10696:196352、10696:216602、10699:314347（`assets` 與 `modules` 各 5 筆）。這些母元件 2026-12-03 換成 Hub 後已移到「_封存--本地候選元件」Section，節點 ID 不變。
- 備註：`sourceRef.pageName` 仍是收錄時的「Handoff--角色管理列表 Key Screens」，實際所在 Page 為 Key Screens 🔖v0.1.0-20260822／20260821；下次離線匯出時會更新，這次不動。

### RQ-2026-12-08-01：hub-manifest 補 5 個系統角色元件的 nodeId

- 嚴重度：Low
- 狀態：已完成（2026-12-08）
- 依據：`handoff/2026-12-08-hub-manifest-nodeid/RQ-2026-12-08-01.md`；Hub `UX9EY190SGnpNiowHlwiUB` 04_功能元件，由新帳號以 Figma MCP 唯讀查得。
- 修改：`system-role-permission-settings` 462:12474、`role-permission-change-confirm` 462:13530、`role-delete-confirm` 462:13599、`system-role-permission-overview` 462:13628、`system-personal-permission-overview` 451:14337；`assets` 與 `modules` 兩處各 5 筆，`sourceRef.nodeId`（來源交付稿節點）維持空白。

### RQ-2026-12-03-08：「建立 Hub 指紋索引」看不出進度與結果

- 嚴重度：Medium
- 狀態：已在插件 v1.4.4 修正（2026-12-07，`handoff/2026-12-07-bdhm-v1.4/PLUGIN-v1.4.0-REPORT.md`）；Daigu 已實測營運總覽生成（錯誤 0、QA 0）
- 現象（v1.3.4，Hub 的 04_功能元件頁）：
  1. 按下建立後，畫面只顯示「建立中…」，停在 1/1 好幾分鐘都沒有進度，看不出是還在跑還是卡住；也沒有取消鈕。
  2. 重開插件後，看不出索引到底有沒有建好、涵蓋哪些 Page、什麼時候建的。
  3. 只能回交付稿跑「產生替換計畫」，才能反推索引有效（這次 15:12 的索引其實已經建好）。

### RQ-2026-12-03-07：插件寫入沒有變化的值，造成 Hub 出現大量假「待發布」

- 嚴重度：Medium
- 狀態：已在插件 v1.4.4 修正（2026-12-07，`handoff/2026-12-07-bdhm-v1.4/PLUGIN-v1.4.0-REPORT.md`）；Daigu 已實測營運總覽生成（錯誤 0、QA 0）
- 現象：Hub 發布視窗累積 236 筆 Modified，大多不是本次修改。抽樣 8 筆比對已發布版本：7 筆完全相同，`review-dialog-data-cell` 只有寬度 255→256。
- 根因：`code.js` 在套用整理、補功能說明、套用 AI 使用資格、核准 Family 時，沒有先和現值比較，就直接重寫 `node.description` 和 pluginData（已確認，例如 3745 行、5160～5205 行）；增量排版也可能對沒有變動的 Component Set 做 resize 或 layout。Figma 只要寫入就會把元件標成已修改。
- 暫時處理：Daigu 先只發布本批 5 個元件；其餘約 228 筆經抽樣確認沒有實質差異，可以一次發布清空。插件修好之前，做批次核准或套用 AI 使用資格前，一律先搜尋縮小範圍。

### RQ-2026-12-03-05：插件「生成畫面」未依最新規則（Dark、表格 12px、規格未定預設）

- 嚴重度：High
- 狀態：已在插件 v1.4.4 修正（2026-12-07，`handoff/2026-12-07-bdhm-v1.4/PLUGIN-v1.4.0-REPORT.md`）；Daigu 已實測營運總覽生成（錯誤 0、QA 0）
- 影響範圍：BDHM v1.3.4「生成畫面」與 `asset-studio-screen-spec.md` v0.8。營運總覽這次因此改用 MCP 直接補畫面，插件 JSON 只留紀錄。
- 問題與要改的事：
  1. **不支援 Dark**：只產 Light。要能一次產 Light／Dark（Dark 用 Color Mode 變數模式 Dark，設在畫面框上，不設在說明標籤上），排法照 canvas-layout-guidelines（裝置 Section 內距 100、裝置間距 36、Light／Dark 128）。遮罩 Light `Black/black-alpha-30`、Dark `Black/black-alpha-60`。
  2. **表格仍用 DataTable（10px）**：改用 Hub `report-column-header`（表頭 700/12）＋ `report-identifier-and-value`（600/12）；金額用「數值」＋兩位小數，筆數用「數值」＋ `Show 小數後四位=false`，空值用「無數值」（-）。表頭沒有具名值時支援 `title` 覆寫並在報告列為「共用層代用」。表格區 clip；Mobile 欄寬可依裝置給值。
  3. **表格以外的 v1.0.4～v1.0.6 規則**：
     - PC 最小 1600×900，內容不足時撐滿、空狀態置中。
     - 有框線＋圓角的頁首卡片開 Clip content。
     - Mobile 彈窗按鈕滿版。
     - 佔位字（name／mail／帳號類別／YYYY）一律換範例資料。
     - 平台後台禁用詞：審核、待審、商戶、未計入。
     - 「規格未定時的預設做法」能用參數產生：載入中骨架、資料延遲（琥珀）、部分區塊失敗，以及 10 筆以上用 Core 分頁。
  4. **候選元件與狀態變體**：`component` 節點支援 `variant`／`variantByDevice`／`texts`（營運總覽 JSON 已照這個寫法），以及同頁候選元件 `ref`。
  5. **生成後自動跑 qa-selfcheck**（A／B 段）並把結果附在回報裡。
  6. **儀表板類型**：`block`＋指標卡＋趨勢圖＋表格這種版型（營運總覽）列入 design-types 第 7 類的支援範圍。
- 參考：營運總覽 `JwNQ775zxGVF3ZKD1xG8Fo` Key Screens 🔖v0.1.0-20260714、`platform-overview.screens.json`、rules v1.0.6。

### RQ-2026-12-03-06：Hub `report-column-header` 新增站點／交易總額／交易筆數

- 嚴重度：Low
- 狀態：已完成（2026-12-03）：已發布；營運總覽交付稿 144 個表頭實例已改用新值，移除文字覆寫
- 修改：`report-column-header`（03_共用模式，308:26602，shared-pattern）新增 3 個 variant 值，沿用既有樣式不改舊值：`類別=站點`（485:3447，複製「商戶」，靠左 60 寬）、`類別=交易總額`（485:3451）與 `類別=交易筆數`（485:3455，複製「投分」，靠右 170 寬）。set 描述補記。
- 理由：平台後台營運總覽「站點表現」原本用「商戶」「投分」覆寫文字代用。依 shared-pattern 治理，以新增 variant 值處理，不改既有定義；Daigu 2026-12-03 確認。
- 後續：發布後 hub-manifest 的 variantOptions 由插件離線匯出更新；營運總覽交付稿接受更新後改用新值（Claude 處理）；`type-values.md` 重新產生。

### RQ-2026-12-03-04：平台後台營運總覽第二步（候選元件、Hub 表頭 variant、插件缺口）

- 嚴重度：Medium
- 狀態：交付稿已完成；5 個候選元件已收錄進 Hub（approved、allowed、已發布、已加入指紋索引，見 `handoff/2026-12-03-platform-overview/hub-intake-platform-overview-2026-12-03.md`）；交付稿「換成 Hub」已完成（437 個實例，保留本地 0）；待 hub-manifest 離線匯出、封存 5 個已無人使用的本地候選元件
- 依據：`handoff/2026-12-03-platform-overview/`（SPEC、報告第六～十節、畫面 JSON、截圖）。
- 交付稿：`JwNQ775zxGVF3ZKD1xG8Fo`，PC 10 張、Tablet／Mobile 各 7 張，Light／Dark 共 48 張；平台後台這頁例外做 Dark（Daigu 決定）。
- 候選元件（已收錄，canonicalId 加 `platform-` 前綴）：`overview-kpi-card`、`overview-update-status`、`overview-trend-chart`、`overview-table-skeleton`、`overview-trend-tooltip`。`overview-section-header` 不收（用插件 block＋text）。
- Hub 表頭新增 variant：見 RQ-2026-12-03-06。
- 插件缺口：見 RQ-2026-12-03-05（併入 v1.4.0）。
- 待產品確認：D-3、D-5、D-7、D-13、S-6-5、S-8-2（依 rules v1.0.6 預設做法，userstory 已寫假設）。
- 自查腳本：`qa-selfcheck.js` B 段新增「平台後台禁用詞」。

### RQ-2026-12-03-03：系統帳號交付稿第二輪審核修正

- 嚴重度：Medium
- 狀態：已完成（2026-12-03）；Hub `create-role-information`、`edit-role-information` 已發布
- 依據：`handoff/2026-12-02-system-role/AUDIT-REPORT-system-role-2026-12-02.md` 第八節。
- 修正：
  1. ~~角色列表 PC（有左側篩選欄）表格區補 `Base/base-0` 底色~~ → **已撤回**（Daigu 2026-12-03 17:09 更正）：列表表格區不加白底，資料列以下露出灰底，以系統帳號「角色管理列表－預設畫面」10678:35468 為準。系統帳號 13 處、客服服務 4 處白底已拿掉，見 `handoff/2026-12-03-layout-check/` 第三輪。
  2. 新增／編輯角色 Mobile 提示句「最多 20 個字元…」超出卡片右內距：文字改填滿寬度並自動換行，交付稿 54 處；Hub 兩個元件同步修改。
  3. 新增／編輯角色 Mobile 彈窗遮罩往下偏 10px，26 個改為 0,0 並與畫面同大。
- 自查腳本：`tools/figma-qa/qa-selfcheck.js` B 段新增「文字超出卡片內距」「表格區不可有白底」（原為「表格區沒有底色」，已更正）兩項。
- Daigu 決定（D-4）：個人設定頁首三種裝置統一為「取消＋確認編輯」（基底稿 PC／Tablet 原本只有「確認編輯」），PC／Tablet Light／Dark 36 個畫面已改。

### RQ-2026-12-03-02：系統帳號交付稿 FIX 四項與基底稿全面比對

- 嚴重度：Medium
- 狀態：已完成（2026-12-03）；Hub `role-details` Mobile 按鈕滿版已發布
- 依據：`FIX-role-page-2026-12-02.md`、`AUDIT-system-role-vs-base-2026-12-02.md`；完整報告見 `handoff/2026-12-02-system-role/AUDIT-REPORT-system-role-2026-12-02.md`（第一節 FIX、第二～三節比對結果與決定、第六節確認後的修正與自我檢查）。
- FIX：
  1. 新增／修改角色頁首：PC／Tablet「取消」關左側圖示 80 個；Mobile 頁首改 `裝置=Mobile`、關審核時間，按鈕列滿版平分 54 組；Tablet／Mobile 頁首卡片開 Clip content 94 個。
  2. 角色列表：18 個表格白底／黑底交錯；Mobile「操作」浮動欄補陰影。
  3. 補「操作 → 顯示詳細資訊」6 張＋User Flow＋畫面內容組件（Hub `role-details`）。
  4. PC 畫面 1600×900：28 張；內容撐滿、空狀態置中。
- 比對後修正（Daigu 確認）：權限概況單一功能頁、Mobile 選擇功能頁；個人設定已輸入／欄位警示／其他提示 18 張；頁首正名「編輯角色」；HM 改多欄、群組間距 256；Dark 遮罩 black-alpha-60；40 個遮罩尺寸修正；佔位字清除（系統帳號、平台帳號、帳號管理三檔）。
- Daigu 決定：Tablet 頁首保留「取消」；「審核時間：YYYY / MM / DD」佔位字一律關掉。
- 預期差異（不改）：角色列表 Tablet 表格放得下全部欄位，不用浮動操作欄。
- repo 影響：無規則或 registry 檔案需要修改（相關規則已在 v1.0.4／v1.0.5）；本筆只需加進 review-queue。

### RQ-2026-12-03-01：交付稿本地候選元件換成 Hub；插件「換成 Hub」漏換的原因

- 嚴重度：Medium
- 狀態：已完成（2026-12-03）
- 現象：Daigu 在系統帳號兩頁跑插件「換成 Hub」，5 個已收錄的候選元件全部沒換（248 個實例仍是本地「（候選）」）。
- 原因：「換成 Hub」用 Hub 指紋索引配對；5 個元件收錄到 Hub `04_功能元件 / Feature Components` 後，該 Page 沒有重新「把目前 Page 加入 Hub 指紋索引」，所以全部落在 unmatched，畫面摘要看不出原因。
- 處理：用 MCP 直接換：角色頁 192 個（權限設定 134、權限變更確認 24、權限概況 22、刪除角色確認 12）、帳號頁 56 個（系統個人權限概況）。換之前記錄可見文字與 variant 序列，換完逐一比對；swapComponent 會重設「已改變 variant 的巢狀實例」的文字覆寫（權限功能頁項目被設成已選取後名稱變回「功能頁面」），共 190 處已還原。元件區改放 Hub 實例，5 個本地母元件改名 `_封存/` 移到「_封存--本地候選元件（2026-12-03 改用 Hub）」；畫面內容組件的「（候選：…）」標籤改為「（Hub：canonicalId）」。
- 插件 v1.3.4：unmatched 裡的本地「（候選）」元件會註明「可能已收錄但 Hub 指紋索引沒更新」，計畫摘要也會提示。
- 規則：收錄 SOP 在「套用整理／核准／發布」之後加一步「在 Hub 收錄後的 Page 按『把目前 Page 加入 Hub 指紋索引』」（見 rules-addendum）。
- 另：基底稿佔位字修正 —— 平台帳號檔兩頁 55 個、帳號管理檔三頁 55 個 `user-information--system-backend` 的 name／mail／帳號類別改成範例資料。
- 規則：ai-generation-rules v1.0.5、backoffice-hub-maintenance 技能已補「收錄後更新 Hub 指紋索引」與「換成 Hub 後必查」。

### RQ-2026-12-02-06：生成後自我檢查、Dark 遮罩、卡片外框裁切

- 嚴重度：Medium
- 狀態：已完成（規則 ai-generation-rules v1.0.4，2026-12-03 提交）
- 起因：系統帳號交付稿漏檢「頁首卡片未裁切」「加畫面後沒重排導致重疊」「遮罩不符畫面」「Dark 遮罩顏色」。
- Daigu 確認：遮罩 Light `Black/black-alpha-30`、Dark `Black/black-alpha-60`，綁變數。
- 規則新增：有框線＋圓角的卡片外框一律 Clip content；「生成後自我檢查」七項（排版不重疊、跨裝置一致、遮罩與彈窗、佔位字、按鈕、PC 尺寸、對照基底稿）。
- 腳本：`tools/figma-qa/qa-selfcheck.js`（A 段整頁排版、B 段畫面細節）。之後併入插件 v1.4.0 QA 報告。

### RQ-2026-12-02-04：個人設定操作結果補 Mobile 編輯；系統帳號交付稿小修

- 嚴重度：Low
- 狀態：Hub 待發布（2026-12-02）；交付稿已直接修改
- Hub `personal-operation-result`（298:47293）新增 `類型=編輯, 狀態=成功／失敗, 裝置=Mobile` 兩個 variant（471:25879、471:25901）：寬 320，「完成」按鈕滿版（Daigu 規範：Mobile 彈窗按鈕一律滿版）。
- 系統帳號交付稿：
  - 個人設定 HM（10699:305612）12 個 PC 側欄的「系統帳號」群組改回收合（個人設定不在選單內，群組都維持收合；見 sidebar-navigation.md）。
  - 角色管理列表 HM 18 個只有 1 頁的分頁元件：「1」改為選取樣式（Core 分頁的選取樣式是藍色外框，與帳號管理列表的目前頁一致）。
- 待辦：Hub 發布後，個人設定 Mobile 的編輯結果改用新的 Mobile variant（目前是 PC&Tablet 版縮成 320）。

### RQ-2026-12-02-05：Futures 匯率紀錄歸在「其他設定」；角色管理列表依帳號數量排序

- 嚴重度：Low
- 狀態：Core 待發布（2026-12-02）；交付稿已直接修改
- Daigu 確認（2026-12-02）：
  - Futures 匯率紀錄放在「其他設定」母選單下。
  - 角色管理列表依帳號數量由多到少排列（帳號數量最多的角色在最上方）；帳號數量不提供點擊下鑽。
- Core（Constructor X - Core）：「其他設定」子頁清單（8169:5876，key 8d326b1f…）每個 variant 加一列「Futures 匯率紀錄」，並新增 variant `Property 1=Futures 匯率紀錄`。「其他設定 - Select」展開高度 104→140。
- registry：`shell-component-registry.json`、`sidebar-navigation.md` 的其他設定子頁加入「Futures 匯率紀錄」。
- 插件 v1.3.3：生成畫面新增 page `settings.futures-rate`。
- 系統帳號交付稿：角色管理列表 18 個表格（Light／Dark × PC／Tablet／Mobile × 預設／操作選單／顯示權限概況）資料列改為 客服 5 → 客服主管 3 → 營運 3 → 財務 2 → 營運主管 1 → 財務主管 1（同數量維持建立順序）；userstory 補排序規則，三個待確認項改為已確認。

### RQ-2026-12-02-03：系統角色權限 5 個候選元件收錄進 Hub

- 嚴重度：Low
- 狀態：已完成（2026-12-02，Hub 已發布）
- 來源：系統帳號交付稿（Jr9k7HAjqWyydr5UQTzO10）角色管理頁、個人設定頁；以 BDHM v1.3.2 專案設計稿 → Migration Pack → 07_候選 → 掃描 Intake → 套用整理收錄，落在 `04_功能元件 / Feature Components` 主頁。
- 收錄後逐 variant 比對尺寸、圖層類型數、文字內容，與來源完全一致；內層實例都連到 Hub 既有權限元件（permission-item、permission-menu-item、permission-save-status 等），沒有複本。
- Daigu 在資產總覽核准：status=approved、aiUsage=allowed。

| canonicalId | kind | key | 名稱 | 層級 | variants | 功能說明 |
|---|---|---|---|---|---|---|
| system-personal-permission-overview | set | 9a11a086b9bc37ef691c7a8e6644566015eb5315 | 系統個人權限概況 | feature | 裝置=PC／Tablet／Mobile-選擇功能頁／Mobile-權限概況 | 系統後台個人設定頁唯讀顯示目前帳號所屬角色的權限：16 個功能頁、58 項權限，可篩選全部／已全部啟用／部分啟用／尚未啟用。 |
| system-role-permission-settings | set | ca680619eaada658786f21bece33ceac4f6751d2 | 系統角色權限設定 | feature | 裝置=PC／Tablet／Mobile-選擇功能頁／Mobile-設定權限 | 系統後台新增／修改角色時勾選功能權限：左側 7 個母選單 16 個功能頁，右側權限卡片逐項勾選（勾選操作連動「查看」），上方顯示總數與儲存狀態。 |
| role-permission-change-confirm | set | ba7a14fa4e692cd18de1ce8d614bdea67ca4954e | 權限變更確認 | feature | 裝置=PC&Tablet／Mobile × 影響=有／沒有管理者失去能力 | 修改共用角色儲存前的確認彈窗：受影響帳號數與會失去編輯或指派能力的管理者；按鈕返回編輯／確認儲存。 |
| role-delete-confirm | set | fefdf9019a43af0044b3f7def29f5467f5e91e5a | 刪除角色確認 | feature | 裝置=PC&Tablet／Mobile | 刪除沒有帳號使用的角色前的再次確認：「確定要刪除角色「<名稱>」？」「刪除後無法復原，角色名稱可再次使用。」；按鈕取消／確認刪除。 |
| system-role-permission-overview | set | 42912f8ce40439ba013acafa86e41f383b9f7046 | 系統角色權限概況 | feature | 裝置=PC／Tablet／Mobile-選擇功能頁／Mobile-權限概況 | 系統後台角色管理列表「顯示權限概況」時唯讀顯示該角色權限：16 個功能頁、58 項權限，可依啟用狀態篩選。 |

- 與既有元件的區分：`role-permission-settings`、`permission-overview-content`、`personal-permission-overview` 是平台後台版（功能清單不同）；`role-delete-result` 只有刪除後的成功／失敗結果。系統後台畫面一律用上表的 system-* 版本。
- 待處理：5 個 Section 目前在「Theme Unknown · Device Unknown」分區，實際為 Light、多裝置；之後整理分區時移到 Light 分區。
- repo：hub-manifest 已手動補入 5 筆（module `system-accounts`），nodeId 待下次「匯出 Hub 智庫」補上。

### RQ-2026-12-02-02：角色設置必填／唯讀 variant、本人角色唯讀畫面、Core 側欄子頁改名

- 嚴重度：Medium
- 狀態：已完成（Hub、Core 已發布；hub-manifest 已補新 variant，2026-12-02）
- Hub：`account-role-selection-section`（298:42649）新增 6 個 variant：`輸入狀態=必填不可為空／唯讀` × 裝置 PC／Tablet／Mobile。
- 交付稿（系統帳號 `Jr9k7HAjqWyydr5UQTzO10`，WF-6）：輸入欄位警示改用「必填不可為空」；新增「本人角色唯讀」畫面（Light／Dark × PC／Tablet／Mobile）。
- Core 側欄：系統帳號子頁「身份組列表」改名「角色管理列表」；平台服務子頁改名「平台事件顯示管理列表」。`registry/v1.0/shell-component-registry.json`、`sidebar-navigation.md` 已同步。
- 插件 v1.3.2：生成畫面新增 `system-account.roles`、`system.profile`，平台服務子頁改名（需 Core 發布後才能生效）。
- hub-manifest：`account-role-selection-section` 兩筆紀錄的 `輸入狀態` 合法值補上「必填不可為空」「唯讀」。（插件的離線匯出不讀 Figma 畫布，無法帶入新 variant，所以直接修改 manifest。）
- 插件 v1.3.2 原始碼收進 `tools/bdhm/`。

### RQ-2026-12-02-01：ai-generation-rules v1.0.2 生成位置照實際做法改寫

- 嚴重度：Low
- 狀態：已完成
- Daigu 確認：設計師指定交付稿與 Page 時，AI 直接寫入該交付稿（舊內容移到 `_封存--`，插件同時處理時不寫入）；未指定才寫 AI Sandbox。候選元件放交付稿「元件--<功能>」Section，未指定交付稿時放 AI Sandbox `90_新元件候選`。

### RQ-2026-12-01-02：事件表格 11→12、對帳報表改用 Hub、交付稿偏移修正

- 嚴重度：Medium
- 狀態：Hub 待發布（2026-12-01）；交付稿已直接修改
- Hub：表格類元件（表頭、欄位標題、資料列；名稱含 table／column／header／row 等，排除彈窗、篩選器、標籤）中 11 px 文字改為同字重的 12 px，共約 340 處（04、分頁 2–5、7、03）。「上架中」等上架狀態標籤維持 11。改後檢查沒有文字超出儲存格。
- 事件設置：本地表格元件同樣改 12（row title-netwin、row title-wager-options 等）。
- 報表紀錄：對帳報表 141 個本地 `row-對帳報表`／`header-對帳報表` 實例換成 Hub `reconciliation-report-table-row`／`-header`（結構相同，文字保留）；範例數值「09,000,000」改為「9,000,000」（50 處）。
- 偏移修正：
  - 帳號管理：權限摘要元件區超大 Section 縮回內容大小、重疊的封存元件移開、表格元素 Dark 移到 Light 下方；3 個「操作」浮動欄下移 40 已對齊表頭；散落的本地儲存格換成 Hub；權限概況文字 600/12。
  - 報表紀錄：投分歷史 PC 畫面加高後與下一張重疊（下移 87）；對帳報表 User Flow 註解列下移避免壓到畫面。
  - 事件設置：新增事件 Section 2、userstory、彈窗示意 Mobile、AI 建議議題內容 PC 的重疊已推開。
- 表頭單行（Daigu 2026-12-01）：Hub 34 個表頭文字框加寬到單行寬度（例：投分狀態 44→49）；交付稿的表頭文字改依內容寬度，事件設置 114 處、資料庫管理 114 處。發布後事件設置、資料庫管理的舊版副本已換成新版（事件設置 548、資料庫管理 835 個實例）。
- 標籤與詳細資訊面板改 12（Daigu 2026-12-01）：Hub 14 組標籤、詳細資訊內容、報表詳細資訊內容改 12，膠囊標籤高度維持 20。交付稿本地副本同步：帳號管理、系統帳號、平台帳號、報表紀錄、事件設置。改完檢查表格標籤欄，沒有標籤超出欄寬，欄寬不需加寬。
- 篩選器改 12（Daigu 2026-12-01）：Core「Input + Select」Small／Extra Small 168 處文字改 12；Extra Small 高度 80→84（底部提示行高 16）。Hub 另補 6 組詳細資訊元件（report-detail-order-type、order-detail-* 等）改 12。待 Core、Hub 發布後檢查篩選器文字截斷並加寬。
- 其餘照舊不處理（Daigu 確認無影響）：選項事件已過期 1px、事件設置重複疊放的事件卡片、帳號管理舊版頁面零散群組重疊。
- 未處理：事件設置「選項事件」列表「已過期」變體的事件名稱欄窄 1 px，來源不在 Hub（外部元件庫），需在來源檔修正。

### RQ-2026-12-01-01：表格字級改為 600/12、700/12，兩行列高 48；交付稿跑版修正

- 嚴重度：Medium
- 狀態：已完成（2026-12-01，Hub 已發布；交付稿直接修改，不需發布）
- 規範：表格內文 600/10→600/12、表頭 700/10→700/12，兩行列高 48（表頭 40）。寫入 `policies/v1.0/ai-generation-rules.md`「表格字級與列高」「彈窗與浮動元素」。
- Hub：12 組儲存格、9 組表頭改字級；名稱類型改為兩行；事件損益、投分歷史、會員訂單的列與表頭改用 Hub 欄位元件並依內容加寬。
- Core：DataTable Body／Status／Header 改 12；`CardTable--System backend` 檢查無錯誤，`CardTable/Header Cell` 為 500/11，不在本次範圍。
- 交付稿：
  - 報表紀錄、報表查詢、客服服務：舊版副本換新、欄寬對齊表頭、空狀態置中、說明區紅框與 Tooltip 重新對位、表格超出卡片改為裁切。
  - 帳號管理、系統帳號、平台帳號：本地表格母元件內的儲存格換成 Hub 的 `identifier-and-value`、`date-time-value`、`account-table-column-header`／`role-table-column-header`；角色欄加最小寬度 120。
  - 事件設置、資料庫管理、平台服務：表格沒有 10 px 文字；修正掉進排版流的彈窗與遮罩尺寸。
- 未處理（待 Daigu 決定）：狀態標籤與詳細資訊面板的 10／11 px、事件設置表格的 11 px、事件設置「選項事件」表頭 4 處 1 格寬度差。
- 插件待修：換成 Hub 時避免表頭元件與儲存格元件互相比對替換。

### RQ-2026-11-30-01：換成 Hub 後「操作」浮動欄掉到表格下方

- 嚴重度：Medium
- 狀態：已完成（2026-11-30）
- 影響範圍：客服服務 - 會員訂單紀錄（4mH7BU6WSR6zmdKZASobX5）兩個 Key Screens 頁，25 個 `order-action-trigger` 實例（PC／Tablet／Mobile）。
- 原因：換成 Hub 時，原本絕對定位（ABSOLUTE）浮在表格右側的「操作」欄被改成自動排列，排到表格下方（畫面高度 824→1264）。即 2026-11-19 結果中的「reflowed 15」。
- 處理：25 個改回絕對定位，靠右、與表頭對齊；截圖確認 PC 與 Mobile 正常。報表查詢、系統帳號、平台帳號、帳號管理檢查過，沒有可見的同樣問題（報表查詢的 17 個是隱藏圖層）。
- 插件：Hub Manager v1.1.42 換成 Hub 時保留絕對定位與座標；若仍被改掉，判定為結果不同並保留本地。
- 報表紀錄（9QMonbrtSwrBmQSxh3odUS）同樣問題 92 處（事件損益頁 80、多幣別頁 12），已改回絕對定位。

### RQ-2026-11-30-04：sell-price-data 變體錯字

- 嚴重度：Low
- 狀態：已完成（2026-11-30，Hub 待發布）
- `sell-price-data-desktop`（144:6019）8 個、`sell-price-data-mobile`（144:6116）8 個變體的類型值「編輯原有掛掛賣」改為「編輯原有掛賣」；已確認改名後無重複變體名稱。manifest 與索引同步修正。

### RQ-2026-11-30-03：跨站賠付報表定版後的候選元件收錄

- 嚴重度：Low
- 狀態：已完成（2026-11-30，Hub 已發布；hub-manifest、component-source-map、pattern-index、patterns-bundle 已手動補入）
- 定版：報表紀錄 Key Screens 🔖v0.1.1-20261116。
- 收錄：`cross-site-compensation-unsettled-notice-mobile`（Hub 390:23，04_功能元件；key 908e1edf…）＝ Core Alert（Type=Warning）外包手機內距（上 8、左右 16）。套用整理後與來源比對，下內距 8→0 修正為與來源一致（320×76）。報表紀錄 21 個實例改用 Hub（文字、尺寸一致），元件展示區改放 Hub 實例，本地母元件改名 `_封存/` 移入封存區。
- 不收錄：
  - Mobile 審核按鈕 `botton`：與 Hub `reconciliation-action-button`（308:27100）完全相同，50 個實例改用 Hub，本地母元件封存。
  - `提示--資料有誤`：Core Alert＋Core 按鈕組成的框，不是元件。
- 插件：Hub Manager v1.1.44 修正在 07_候選 以「掃描目前選取」整理時，最後清理 06 頁空外框出錯（06 頁未載入）。

### RQ-2026-11-30-02：報表紀錄元件內的中文字不顯示

- 嚴重度：High
- 狀態：已完成（2026-11-30）
- 現象：報表紀錄 4 個 Key Screens 頁，元件（實例）內的中文字不顯示；文字內容與字型設定都正常，畫面複製一份後就正常。判斷是檔案存下的文字排版快取缺少中文字形（可能是斷線或記憶體不足時存檔），其他交付稿未發現。
- 處理：把含中文字的最外層實例換成它自己的複本（同位置、同排序、同尺寸設定，覆寫一併保留），讓 Figma 重新排版：跨站賠付 741、對帳 291、多幣別 405、事件損益 2,331 個。畫面框與 Section 的節點 ID 不變，最外層實例的節點 ID 改變。複本以 sharedPluginData `bdhm/textfix=1` 標記。

### RQ-2026-11-20-01：帳號操作確認彈窗顯示帳號；帳號管理元件搬回原區

- 嚴重度：Low
- 狀態：已完成（2026-11-20，Hub 已發布）
- Hub `account-operation-result`（298:42115）：停用、刪除、重置雙重驗證的「再次確認」6 個變體（PC&Tablet、Mobile），在問句下方新增「帳號：<帳號>」一列（`account--dialog`，標籤 Semi Bold 600/11、帳號 Bold 700/11，顏色同問句），新增文字屬性 `帳號`（預設 account01）。高度各增加 24。
- 交付稿：帳號管理（FYHr8WnvbDSeUhvI3cQsiK）、平台帳號（FnuZ1PKedbDbMEVK3L02X6）的本地「新增&編輯&刪除狀態」（Light 與 Dark 複本）同樣修改；畫面內容組件與下方 Section 往下移，保持間距、無重疊。平台帳號另修正既有的 HM Section 重疊（修改密碼列下移 896）。系統帳號（Jr9k7HAjqWyydr5UQTzO10）同樣修改；另修正既有重疊：「元件」與下一列（下一列下移 380）、啟用雙重驗證 RM 與修改密碼 HM（修改密碼列下移 1,108）。個人設定的重置雙重驗證是本人操作，不加帳號。
- 帳號管理：2026-11-17 Hub 收錄時搬到「98_Hub 收錄｜帳號」頁的 98 個 Light 母元件，依各 Dark 區塊的相對位置搬回原本的元件／畫面內容組件 Light Section，暫存頁已刪除。無對照的 14 個：
  - 角色管理 8 個（權限已啟用數量、權限總覽、功能頁面、選單 各兩份）→ 表格元素--新增角色／編輯角色--Light（推定）
  - 彈窗-操作 → 平台角色管理列表--操作--Light
  - 標題項目 → 選擇角色--Light
  - 個人設定用的 帳號、Badge--platform/game provider type、雙重驗證狀態、重置雙重驗證-按鈕 → 個人設定頁新建「元件 > 表格元素--個人設定--Light」

### RQ-2026-11-19-02：Hub 事件列內層仍用舊版 event pic

- 嚴重度：Medium
- 狀態：已完成（2026-11-19，Hub 已發布並重跑）
- 影響範圍：事件設置 Key Screens 🔖v0.1.5-20260717 的「event list--已上架事件」8 個實例（保留本地）；Hub `event-table-thumbnail`（121:293686）及使用它的事件列元件。
- 說明：
  - 交付稿的事件圖片已是新版（`類型／收合狀態／時間狀態`，即 Hub `event-image-cell` 308:32748）；Hub 事件列內層仍是舊版 event pic（只有 `Property 1=topic/sport`，來源為外部 Library）。換成 Hub 後內層狀態對不上，插件保留本地。
  - 新版 `event-image-cell` 是 76×70 的整格，不是 60×60 的內層圖片，不能直接替換 `event-table-thumbnail` 的內層（2026-11-19 試過已還原）。要調整 Hub 事件列結構，改用新版事件圖片，再重跑事件設置 v0.1.5 頁。
- 同批另 1 個保留本地（「2.選擇事件結果」內層「結果比分輸入 狀態=尚未輸入」）由 Hub Manager v1.1.39 修正（還原內層時改用同組同名 variant），重跑事件結算頁即可。
- 事件設置 9 個有效頁上未被使用的本地母元件 53 個已加上 `_封存/` 前綴（不刪除、不搬移）。
- 處理（2026-11-19，Daigu 確認要換）：
  - 原因：Hub 事件列內層的 event pic 引用外部 Library（事件設置），不是 Hub 元件；換成 Hub 時插件把交付稿的本地 event pic 配對到舊版 `event-table-thumbnail`（只有 `Property 1=topic/sport`），內層狀態對不上。
  - Hub 5 個事件列元件內層共 26 個 event pic 改用 Hub `event-image-cell`（308:32748，同名 variant、圖層名維持 `event pic`、尺寸不變）：`desktop-published-event-row` 8、`desktop-unpublished-event-row` 10、`event-list-desktop` 4、`event-review-table-row` 3、`force-refund-event-display` 1。
  - 舊版 `event-table-thumbnail`（121:293686，Hub 內沒有元件使用）移到 `99_淘汰`，canonicalId 改為 `event-table-thumbnail--legacy-20261119`、aiUsage=blocked。
  - 結果：Hub 發布後以 Hub Manager v1.1.39 重跑，「event list--已上架事件」8 個、「2.選擇事件結果」1 個都已換成 Hub，保留本地 0 個。

### RQ-2026-11-19-01：跨站賠付報表元件同步回 Hub，交付稿改用 Hub

- 嚴重度：Medium
- 狀態：已完成（2026-11-19，Hub 已發布）
- 影響範圍：`cross-site-compensation-table-row`（308:26679）、`cross-site-compensation-review-confirm-dialog`（308:27347）、`cross-site-compensation-review-notice-dialog`（308:27363）；報表紀錄、報表查詢 Key Screens 🔖v0.1.1-20261116。
- Hub 修改：
  - 表格資料列：`背景=合計` 底色加深（base-alpha-5 覆蓋層不透明度 0.05→0.12），與資料列明顯區分；報表畫面不再使用 `背景=黑底` 交錯底色（變體保留以免影響其他檔案）。
  - 審核確認彈窗：新增 `裝置=Mobile`（320 寬，文字換行、帳期值換行）；`裝置=PC&Tablet` 高度改為內容自適應（352→312，移除按鈕下方空白）。
  - 審核提示彈窗：icon 改為對帳報表審核失敗用的紅色 ✕（Core `Navigation/close`，Error/error-600）；文字改套 Core 文字樣式（標題 Bold 700/11、說明 Medium 500/10）；新增兩個 `裝置=Mobile` 變體。
- 交付稿：
  - 報表紀錄：表頭 42、資料列 208、審核確認 11、審核提示 22，共 283 個實例由本地複本換成 Hub（逐一比對文字與尺寸）；4 組本地複本加上 `_封存/` 移入封存區。
  - 數據總覽（Tablet/Mobile）改用 Hub 元件內建第 3 列（`Show 總系統營收`）與 `device=Mobile` 變體，不再在實例外加框補列。
- 新候選元件：2026-11-30 跨站賠付報表定版後處理完成，見 RQ-2026-11-30-03。原 `跨站賠付報表審核資訊--Mobile` 已改用 Core header 內建列，候選元件移到封存區（見下方追加修改）。
- 平台後台（報表查詢）：跨站賠付報表平台版已建立，userstory 註記與系統後台差異（列表範圍見下方「規格對齊」）。
- 追加修正（2026-11-19，Daigu 指正）：
  - 系統後台：待審核時頁首不顯示審核人（36 處，含 User Flow 與元件展示），已審核才顯示審核人與審核時間。
  - 系統後台：「審核通過後」畫面與 User Flow「審核後」原為 8 月報表，與審核前（9 月）合計不一致；改為同一份 9 月報表（已審核，審核時間 2026/10/02 11:03:47 UTC+0），數據總覽、合計列與審核確認彈窗一致。
  - 平台後台：頁首只顯示報表名稱與月份（關閉審核資訊）；Mobile 頁首改 `裝置=Mobile` 並顯示返回鍵；Tablet／Mobile 表格底部橫向捲軸移回可視範圍；User Flow 下拉清單改為滿版、移除灰色圓點。
- 追加修改（2026-11-19，Hub 已發布）：
  - 審核確認、審核提示的 `裝置=Mobile` 變體按鈕改為滿版（`layoutSizingHorizontal=FILL`，兩顆按鈕平分），手機版按鈕比 PC／平板寬，屬 Daigu 規範。報表紀錄 39 個彈窗實例已更新並重新置中。
  - 「審核通過前，平台後台看不到這份報表」是規格書提示，不放進畫面：報表紀錄頁首 25 處隱藏（含孤立的「｜」6 處），`跨站賠付報表審核資訊--Mobile` 候選元件刪除該行並收緊間距（上 4／下 16，頁首 Head 下內距 0）。
  - Core `header 類型=通用, 裝置=Mobile` 在標題下方新增「審核人」列（新布林屬性 `Show 審核人--Mobile`，預設關閉，不影響既有手機畫面；值沿用 `審核人` 文字屬性），Daigu 確認並發布。跨站賠付手機版頁首改與對帳報表同排版：待審核＝標題／審核人（高 64），已審核＝標題／審核人／審核時間（高 84）；12 個畫面與 2 個元件展示已更新，候選 `跨站賠付報表審核資訊--Mobile` 移到封存區。
- 規格對齊（2026-11-19，依 Daigu 提供的規格書 wiki 與 WF-1～WF-4 逐項對照）：
  - 系統後台：
    - 待審核的報表不能匯出，42 個待審核畫面隱藏「匯出報表」；只有已審核能匯出（Excel 工作表「商戶彙總」，另帶帳期、審核人、審核時間）。
    - 已審核畫面也顯示未計入提示（6 處）。
    - 新增狀態：「空狀態 - 尚無報表」（月份選單無選項）、「空狀態 - 10月報表無交易」、「審核確認 - 審核成功」（Hub 審核提示彈窗新增 `階段=審核成功` 兩個變體 371:71／371:122）、「待審核 - 資料有誤不能審核」（Core Alert Type=Error，審核通過按鈕停用）。
    - userstory 改寫為版本 2：移除舊版幣別／匯率／淨輸贏內容，依規格寫月份選單、數據總覽、商戶彙總、審核與匯出。
    - 側欄帳號佔位字（name／mail／帳號類別）改為範例資料 admin01／Admin Group（24 處）。
  - 平台後台：
    - 列表與系統後台相同：列出這個平台所有站點（Alpha～Delta）並有合計列；不受站點限制。
    - 畫面不出現審核、未計入等字樣（平台不得知道報表由系統後台審核）；不做審核成功彈窗。
    - 空狀態與系統後台一致（尚無報表、所選月份無交易），月份選單無選項時的展示放在畫面內容組件。
    - 匯出工作表為「站點彙總」，不帶審核人、審核時間（Daigu 確認）。
    - userstory 補上角色權限（查看、匯出；最高管理員自動擁有）。
  - 無金額的欄位一律顯示「-」：Hub、規格書、設計稿一致（Daigu 確認，以 Daigu 規範為準）。

### RQ-2026-11-17-02：報表與事件設置收錄批次後續整理

- 嚴重度：Medium
- 狀態：已完成（2026-11-19）；換完後未使用的本地母元件尚未封存
- 影響範圍：Hub `07_候選 / Candidate` 三個收錄批次（報表查詢 平台後台、報表紀錄 系統後台、事件設置），原 108 個 candidate。
- 已完成：
  - 135 個貼入元件中，25 個與 Hub 現有元件或同批元件完全相同（含內部引用一致），268 處引用改指向正本後刪除複本。
  - 報表欄位標頭（平台 6 變體併入系統 11 變體）、報表編號與數值（兩份合成 21 變體）合併為單一版本。
  - 13 個交付稿較新版本取代 Hub 舊版（同樣的變體結構），舊版移到 `99_淘汰`，manifest canonicalId 為 `<id>--legacy-20261117`。
  - Core 選單：系統後台報表紀錄（事件損益查詢、投分歷史紀錄、對帳報表、跨站賠付報表）、資料庫管理加入圖片路徑管理、商戶服務更名為平台服務；平台後台報表查詢（事件報表、會員注單、對帳報表、跨站賠付報表）。平台選單元件更名為 `navigate--list-item--merchant-backend`。
- 處理進度（2026-11-18）：
  1. ✅ 未命名變體值已命名：
     - `event-report-l3-table-row`：屬性 `類型`→`背景`，`Default`／`類型2`→`白底`／`黑底`。
     - `report-identifier-and-value`：`類型18` 為未使用的空白變體，已刪除（剩 20 變體）。
     - `event-change-sport-type-filter`：`Property 1`→`運動類型`，值為籃球／棒球／足球／美式足球／冰上曲棍球。
     - `change-parameter-filter`：`Property 1`→`參數`，`Variant20–22`→`層級一／層級二／層級三`。
     - `event-change-data-cell`：`Variant4–6` 為重複變體，已刪除；`Property 1`→`異動動作`（更新／批次更新／新增）。
  2. ✅ 疑似重複比對：
     - 三份未上架事件其他操作彈窗合成一個 `unlisted-event-more-actions-dialog`（308:30829，名稱改為「事件其他操作彈窗」），變體為 `操作組合`（完整／結算／庫存／退款／上架／庫存／刪除）× `device`（PC&Tablet／Mobile）；308:30852、308:30875 已移除，manifest 以 aliases 保留舊 id。
     - `wager-setting-row-title` 與 `-b` 內容不同（Min／Max／Rate vs 選項名稱／初始價格），改名為 `netwin-setting-row-title`、`wager-options-row-title`，舊 id 留在 aliases。
     - `report-single-date-time` 與 `report-date-time`、`settlement-rate-table-label-cell` 與 `settlement-rate-table-cell`：內容相同但寬度不同（179／196、48／107），各自保留，差異寫在說明。
  3. ✅ `report-order-status-cell-desktop` 併入 `order-status-cell-desktop`（163:487291）：2 個引用改指向正本，保留中文標籤覆寫（已完成、失敗、錯誤、已取消）；308:25582 已刪除，aliases 保留舊 id。
  4. ✅ `create-event-wager-setting-step` 淘汰：移到 `99_淘汰`，canonicalId 改為 `create-event-wager-setting-step--legacy-20261118`，aiUsage: blocked，由 `rush-hour-wager-parameter-settings`（308:31101）取代。
  5. ✅ 交付稿改用 Hub 元件（Hub Manager v1.1.31–v1.1.39「換成 Hub」）：
     - 報表紀錄：已完成（2026-11-18，1,827 個實例；另跨站賠付報表 283 個實例於 2026-11-19 換成 Hub，見 RQ-2026-11-19-01）。
     - 報表查詢：已完成（2026-11-18 換 890 個；2026-11-19 再換 276 個，含表頭 8021:8470 的 15 個）。
     - 事件設置：已完成（2026-11-19 共 1,286 個；原保留本地 9 個已處理，見 RQ-2026-11-19-02；庫存管理頁沒有可換的實例）。
     - 資料庫管理（事件參數管理／參數類別／主類別／次類別）：已完成（2026-11-19，1,336 個）。
     - 系統帳號 - 帳號管理列表：已完成（24 個）。平台帳號 - 帳號管理列表：已完成（48 個）。
     - 平台服務 - 平台顯示/隱藏事件管理列表：已完成（42 個）。
     - 系統後台－登入、平台後台－登入、帳號管理 - 帳號管理列表：沒有待換的實例（0 個）。
     - 客服服務 - 會員訂單紀錄：已完成（347 個；其中 15 個尺寸不同，插件已重新排版）。
     - Hub 收錄來源的 9 份交付稿（另含兩份登入、平台帳號）都已執行，各檔保留本地 0 個。換完後沒有實例的本地母元件（emptiedOnActivePages）尚未加 `_封存/` 前綴。
  6. ✅ 104 個元件升級為 approved（Daigu 確認）：17 個共用模式移到 `03_共用模式`，87 個功能元件移到 `04_功能元件 · 分頁 6／分頁 7`；`07_候選` 已清空。`event-card-review`（308:30937）因字型「FONTSPRING DEMO - Sinter Black」無法由外掛載入，需在 Figma 手動拖進 `04_功能元件 · 分頁 7` 已備好的同名分區。
