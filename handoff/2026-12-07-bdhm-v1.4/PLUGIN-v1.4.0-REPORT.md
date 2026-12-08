# 插件 v1.4.0 實作報告（最新 v1.4.11）

- 依據：工作包 2026-12-03 17:43（repo main 9a2372d）`tools/bdhm/SPEC-v1.4.0.md`
- 交付方式：只附新增或改過的檔案，照 repo 路徑放。覆蓋到工作包同路徑即可，由原帳號提交 repo。
- RQ：-05 生成畫面跟上規則、-07 假待發布、-08 指紋索引進度（編號照 repo）

---

## 第一批：SPEC §8、§9、§10（v1.4.0-beta.1，2026-12-07）

### 改過的檔案

| repo 路徑 | 內容 |
|---|---|
| `tools/bdhm/code.js` | §9 寫入前比較；§10 索引進度、取消、摘要、最新提示；§8 生成改用 `SB.buildBatch`；新增 `qaSelfcheck`；版本號 |
| `tools/bdhm/screen-builder/builder.js` | §8 原始碼：Hub 表格、Light／Dark、HM Section 排版、ref→Hub、儀表板樣式、`empty` |
| `tools/bdhm/screen-builder/sync.js` | 匯出 `buildBatch` |
| `tools/bdhm/ui.html` | 「同時產生 Dark」、自我檢查結果、報告 JSON、重跑自我檢查；批次寫入的確認與統計；索引進度卡；營運總覽範例；版本號 |
| `tools/bdhm/manifest.json`、`package.json`、`CHANGELOG.md`、`README.md` | 版本 1.4.0-beta.1 與說明（第二批升為 1.4.0） |
| `tools/bdhm/tests/builder-logic.test.js`（新增） | 生成畫面的行為測試，包含用驗收 JSON 跑完整份 |
| `tools/bdhm/tests/fixtures/overview-mini.screens.json`（新增） | 測試用的 2 個狀態 |
| `tools/bdhm/tests/hub-logic.test.js` | 新增「同一份 Review 套兩次，第二次寫入 0」；更新版本號 |
| `tools/bdhm/tests/swap-logic.test.js` | 新增索引進度、已是最新、強制重建的測試 |

`npm run check`：全部通過（520 項 ✓，exit 0）。

### §9 寫入前先比較（RQ-07）

| SPEC | 做法 |
|---|---|
| 9-1 先比較再寫 | 新增 `setPluginDataIfChanged`、`setDescriptionIfChanged`、`setNameIfChanged`、`moveIfChanged`、`resizeSectionIfChanged`。套用整理、標記 Section、排版、aiUsage、核准、功能說明、改 canonicalId 都改用這些 helper。`undefined` 視同空值：原本「寫入 undefined 又讀回空字串」每次都被當成有變更，這是第二次套用仍有寫入的原因。 |
| 9-2 篩選為空時再確認 | 「套用到篩選 Family」「正式核准」沒有篩選時多一次確認，而且只送出 status／aiUsage 真的會改變的 Family。 |
| 9-3 增量排版只動本批 | 已在目標 Section 或其子 Section 內的節點不再 appendChild。只有本批移入的節點會觸發該 Section 的重排。 |
| 9-4 回報 | 「實際寫入 N 個節點／跳過 M 個未變更」，顯示在通知和面板底部。 |
| 9-5 測試 | `testApplyOrganizationTwiceWritesNothing` 監看 setPluginData、name、description、x、y、resize、appendChild。第二次套用：搬移 0、寫入 0、寫入呼叫 0。 |

### §10 指紋索引進度（RQ-08）

- **根因**：面板呼叫了沒有定義的 `hubSwapIndexHtml()`，收到「完成」或「摘要」訊息時就出錯。所以按鈕一直停在「建立中…」，卡片也是空白，看不出到底有沒有在跑。已補上這個函式。
- 10-1 逐筆進度：「已處理 x／y、目前元件、已花時間」。可以「取消」，已完成的部分會保留，該 Page 標「未完成」。
- 10-2 第 1 張卡顯示摘要：總數，以及每個 Page 的元件數與最後建立時間。沒有索引時顯示「尚未建立」。
- 10-3 判斷是否需要重建：用 Page 結構雜湊（元件 Set 的 id、名稱、variant 數）。沒變就先問「此 Page 索引已是最新（建立於 …），仍要重建嗎？」。
- 10-4 超過 60 秒沒有進度時跳出警告，建議改小批次或先關掉其他檔案。
- 10-5 完成時顯示「本次加入 N 個、更新 M 個、耗時 T 秒」。

### §8 生成畫面跟上規則（RQ-05）

| SPEC | 做法 |
|---|---|
| 8-1 Light／Dark | 建立後自動排成 `HM_<平台後台｜系統後台>-<頁名>--<YYYY/MM/DD> 修正`。Light--PC／Tablet／Mobile 一列、Dark 一列；裝置 Section 內距 100、裝置間距 36、Light 與 Dark 之間 128。裝置框橫向換行，欄數 PC 2、Tablet 4、Mobile 7。每張畫面上方是 92 高的說明標籤（Semi Bold 18、base-800），文字取 `label` → `labelShort[裝置]` → 名稱最後一段。Dark 是 Light 的複本：Color Mode 設在畫面框上（說明標籤不設），名稱加「 — Dark」，遮罩改 `black-alpha-60`；Light 畫面也明確設 Light。HM 放在現有內容右邊 256、頂端對齊。是否產生 Dark：JSON `themes` 優先，否則看面板勾選（預設勾）。 |
| 8-2 Hub 表格 | 表頭用 `report-column-header`，類別＝欄名；沒有對應 variant 時，數值欄用「投分」、文字欄用「商戶」覆寫文字，並列「共用層代用」。內容用 `report-identifier-and-value`：金額「58,188.00」→ 數值 58,188＋數值2 00；筆數不顯示小數；空值「無數值」／「無名稱」；`profit` 用盈虧-正／負；`datetime` 用「時間」。表格區開 clip，表頭高 40。PC／平板欄寬平分；手機依內容量固定欄寬，補滿可視寬度，放不下就裁切並警告。也支援 `pageSize`（預設 10，超過只畫第一頁並加分頁）、`loading`（骨架）、`emptyRow`（保留表頭顯示「-」）。含狀態／標籤欄、勾選或操作欄，或 `source: "datatable"` 時，仍用 DataTable 並列警告。 |
| 8-3 其他規則 | 1600×900 與撐滿既有；新增 `empty` 節點（撐滿剩餘高度、置中）；有圓角的框原本就開 clip；Mobile 彈窗按鈕滿版、佔位字換範例資料既有；禁用詞由自我檢查抓。載入中、資料延遲、部分失敗：營運總覽 JSON 用候選元件的 variant 表達，`table.loading` 也可以直接畫骨架。 |
| 8-4 component | `variant`、`variantByDevice`、`texts` 既有。`ref` 改為先查 Hub 指紋索引：候選已收錄（例 `overview-kpi-card（候選）` → `platform-overview-kpi-card`）就直接用 Hub。新增 `hub: "<canonicalId>"` 可直接指定。找不到才用同頁本地元件，再找不到就用 `_封存/` 的同名元件並警告。 |
| 8-5 自我檢查 | 把 `tools/figma-qa/qa-selfcheck.js` 的 A、B 段移植成 `qaSelfcheck()`，生成後自動對新 HM 跑一次，結果附在報告裡。可選取 Section 按鈕重跑。這是唯讀檢查，不會改節點。 |
| 8-6 儀表板 | block 開頭的「區塊標題（600/14）＋說明（500/10、base-500）」合成一組，間距 2；儀表板卡片內距／間距 20（手機 16）；統計日期下拉在 PC 橫列固定 240；直向堆疊列預設間距 16。面板範例新增「營運總覽（儀表板，Light／Dark）」。 |

**MCP 版的排版數字和插件設定對照**：HM 16017:2161 的 Light--Tablet 在 x 3572，等於 100＋(2×1600＋36＋200)＋36，和插件算法相同；Dark 列在 Light 下方 128；說明標籤 92；表頭 40。

### 驗收狀況

| 驗收項目 | 結果 |
|---|---|
| 同一份 Review 連續套用兩次，第二次寫入 0 | ✅ 測試通過 |
| `platform-overview.screens.json` 整份生成（假 Figma） | ✅ 沒有錯誤。6 個裝置 Section；PC 10 張、Tablet／Mobile 各 7 張（依 JSON 的 devices）；沒有 DataTable；沒有本地候選 Instance；站點／交易總額／交易筆數三個表頭都用專屬 variant |
| 在 Figma 真實生成，和 MCP 版逐項比對、自我檢查 0 | ✅ 2026-12-07 Daigu 用 v1.4.4 實測（HM `16096:186290`），錯誤 0、QA 0，656 個 Instance 全部來自 Library（Hub 169、本地 0）。用 MCP 和 MCP 版 `16017:2161` 比對結果如下 |

**與 MCP 版的比對結果（v1.4.4）**

| 項目 | 結果 |
|---|---|
| 48 張畫面尺寸（Light／Dark × PC 10、Tablet 7、Mobile 7） | 全部一致 |
| 裝置 Section 位置與寬度、說明標籤 92、裝置框間距 36 | 一致 |
| PC 表格（376／388／388、表頭 Bold 12、內文 Semi Bold 12、高 40、clip） | 一致 |
| KPI 280（手機 252）、統計日期下拉 240（手機 286）、區塊標題 Semi Bold 14 | 一致 |
| Light／Dark 變數模式（Color Mode 3876:0／3876:1、Gray Theme 6736:0） | 一致 |
| 裝置 Section 高度 | 插件依排版指南的內距 100，下緣較高。MCP 版下緣只有 64／60，不符指南，以插件為準 |
| 手機表格欄寬 | 都放得下 252。插件依每個狀態的內容分配（例 72／96／84）；MCP 版固定 72／104／76。視覺差異小，不再修 |

過程中修了 4 版：
- v1.4.1：指紋索引改從名稱讀 canonicalId
- v1.4.2：載入中的表格改成表頭＋骨架；JSON 補標籤與狀態列
- v1.4.3：手機文字超出時改換行
- v1.4.4：手機欄寬依 auto layout 結構計算

### 已知限制

- `ref` 要改用 Hub，Hub 收錄頁必須先加入指紋索引。沒有索引就會退回同頁或已封存的本地元件，報告會警告。
- 營運總覽 JSON 的表格沒有 `name`，生成後名稱是「表格」（MCP 版是「站點表格」）。視覺沒有差別；要一致的話，JSON 加上 `"name": "站點表格"`。
- 假 Figma 不計算 auto layout 尺寸，所以溢出、重疊這類實際尺寸問題要靠 Figma 裡的自我檢查確認。

### Daigu 測試清單（第一批）

先把 zip 內檔案覆蓋到工作包的 `tools/bdhm/`，然後 Figma 桌面版 → Plugins → Development → Import plugin from manifest，選 `tools/bdhm/manifest.json`。插件名稱應顯示 **v1.4.0-beta.1**。

**A. 指紋索引（在 Hub 檔 `UX9EY190SGnpNiowHlwiUB`）**
1. 開插件，看「換成 Hub」第 1 張卡。預期：有每個 Page 的元件數與建立時間，沒建過的顯示「尚未建立」，不是空白。
2. 到 04_功能元件（營運總覽元件所在的頁）按「把目前 Page 加入 Hub 指紋索引」。預期：逐筆顯示「已處理 x／y、元件名稱、秒數」，結束時顯示「本次加入 N 個、更新 M 個、耗時 T 秒」。
3. 再按一次。預期：先問「此 Page 索引已是最新（建立於 …），仍要重建嗎？」，按取消就不會重建。
4. 選「仍要重建」，跑到一半按「取消」。預期：顯示已取消並保留已完成部分，卡片上該 Page 標「未完成」。之後再完整建一次。

**B. 生成營運總覽（在營運總覽檔 `JwNQ775zxGVF3ZKD1xG8Fo`，建議新開一個空白 Page，例如「_v1.4.0 驗收」）**
5. 「生成畫面」分頁 → 範例選「營運總覽（儀表板，Light／Dark）」→「載入範例」→「建立畫面」。預期：建出 `HM_平台後台-營運總覽--2026/12/07 修正`，Light 一列、Dark 一列，每張畫面上方有說明標籤；報告顯示「自我檢查：0 個問題」。
6. 把 `handoff/2026-12-03-platform-overview/platform-overview.screens.json` 整份貼上 → 建立畫面。預期：PC 10 張、Tablet／Mobile 各 7 張，Light 和 Dark 各一組；報告沒有錯誤，「Hub」計數大於 0（候選元件已改用 Hub）。
7. 和 MCP 版（Key Screens 頁的 HM，16017:2161）並排比對：
   - 表格表頭粗 12、內文 600/12
   - 金額有 .00，筆數沒有小數
   - Dark 版深色、遮罩較深
   - 區塊標題與副標字級顏色
   - KPI 卡 PC 寬 280
   - 統計日期下拉 PC 寬 240
   - 「站點表格」手機版沒有超出
8. 把「複製報告 JSON」的內容貼給我，我會對照 MCP 版逐項確認。看完可刪掉驗收用的 Page。

**C. 寫入前比較（在 Hub 檔）**
9. 拿任一份已經套用過的 Review 或 Migration Pack，再按一次「掃描 Intake」→「套用整理」。預期：通知顯示「實際寫入 0 個節點／跳過 M 個未變更」，Publish 清單沒有新增變更。
10. 「資產總覽」不加任何篩選，按「套用到篩選 Family」或「正式核准」。預期：會多問一次「目前沒有任何篩選條件，等於對全部 N 個 Family 動作…」；確認後只處理真的會變的 Family，底部顯示寫入／跳過數。

---

## 第二批：SPEC §2～5-1（v1.4.0，2026-12-07）

這批也包含第一批全部的改動：zip 裡是相對工作包的所有新增與修改檔案，直接覆蓋即可。版本號 v1.4.0：manifest name、package.json、CHANGELOG、README、ui 標題、`PLUGIN_VERSION` 都已更新。

### 改過的檔案（相對第一批新增或再修改）

| repo 路徑 | 內容 |
|---|---|
| `tools/bdhm/screen-builder/builder.js` | `buildFromTemplate`（§2）、`buildDeliverable`（§3）、`dialog.node`、彈窗擺法依 §4、Dark 複本與 HM 排版抽成共用函式 |
| `tools/bdhm/code.js` | `qaReport`（§5）、`exportBaseFingerprint`／`compareFingerprint`（§5-1）、`planLayout`／`executeLayout`（§4-1）；訊息處理；移動與尺寸也計入寫入統計 |
| `tools/bdhm/ui.html` | 模式說明、「對照基底稿」卡、設計 QA 分頁的「排版整理」卡、QA 分級顯示 |
| `tools/bdhm/tests/modes-logic.test.js`（新增） | from-template、deliverable、QA 報告、對照基底稿、排版整理的測試 |
| `asset-studio-screen-spec.md`（v0.9） | 新增三種模式、from-template／deliverable 格式、Hub 表格、`hub`、`label`／`themes`、`empty`、`dialog.node`、QA 與對照基底稿。智庫 Project 的同名文件已更新，repo 路徑請照原本放的位置 |

`npm run check`：全部通過（566 項 ✓，exit 0）。

### SPEC 逐節對照

| SPEC | 做法 |
|---|---|
| §1 三個模式 | JSON 根層 `mode`：不寫＝從零、`from-template`、`deliverable`；排版整理在設計 QA 分頁用按鈕操作，不需 JSON。從零生成的格式不變 |
| §2 template | `selection: true`（依寬度判斷裝置，選到包裝框也可）或 `nodeId`／`nodeIds`。每個裝置各自 clone；`base` 用前面產生的狀態 |
| §2 find | `componentSetKey`／`componentKey`／`canonicalId`（經指紋索引換 key）→ `name`＋`index`／`within`；預設排除實例內節點，`nested: true` 開啟；找不到或和 `expect` 不符時，整個狀態（所有裝置）不產生並報錯 |
| §2 ops | 10 種 op 全部實作。swap 換前記錄並還原 layoutPositioning、x／y、尺寸、layoutGrow、min／max、約束；rows 依原本列的最短重複週期複製（白灰交錯不會亂）；empty 保留表頭、放 Core Alert、隱藏分頁與黏欄 |
| §2 注意事項 | swap 會還原 ABSOLUTE（等同 resetOverrides 的坑）。另外兩點：表格列 FILL、下拉 `itemReverseZIndex`，沒有做成自動處理，見已知限制 |
| §3 deliverable | 7 項產出全做：HM（Dark 依既有 Dark Section 的 explicitVariableModes）、User Flows（複製同檔既有 step）、元件 Light／Dark、畫面內容組件（虛線框 10/5、圓角 5、內距 20、間距 36，各裝置 variant 同框）、userstory（H／P）、快捷導覽（NODE 連結，放上方 256）、封存。選取已排好的 HM 時只取 Light 重組，舊 HM 自動封存 |
| §4 排版數值 | HM 內距 100、裝置 36／128、展示容器 Wrap 36、獨立群組 256；彈窗水平置中、垂直置中於 min(畫面高, 1000)（Mobile 800），彈窗比畫面高時畫面改為彈窗高＋80 |
| §4-1 排版整理 | 計畫 → 確認 → 執行 → 驗證 → 報告。跳過封存／歷史／Sketch／Wireframe Page 與隱藏、鎖定圖層。只動 Section 位置尺寸、展示框位置、展示容器間距、§13 操作欄；原本 80 內距維持。驗證列出重疊，無法辨識的排列列在「需截圖確認」 |
| §5 QA 報告 | 自我檢查（A／B）加上：文字超出按鈕／儲存格、未套 Core 文字樣式、佔位字與舊用語（名單可由參數換）、非 Library 實例（候選元件除外）、Mobile 按鈕不滿版、三裝置頁首外框不一致、結果彈窗成功／失敗成對、列表空狀態、快捷導覽失效或指向封存。分「錯誤」「提醒」兩級 |
| §5-1 對照基底稿 | 指紋內容：元件組＋variant＋key、VARIANT／BOOLEAN／INSTANCE_SWAP、layoutMode／間距／內距、layoutSizing、Positioning、寬度與比例、effects、填色綁變數、Clip、重複序列。依「狀態＋裝置（＋Dark）」配對，配不到時用同裝置第一張；ops 的 texts、rows 自動當預期差異。from-template 完成後自動比對 |

### 已知限制（第二批）

- `nav` 只認名稱為「Sidebar」的側欄框。插件產生的畫面和多數手做稿符合；不符時報告會警告。
- Core 搜尋不到「快捷導覽」元件，所以快捷導覽改為沿用同檔既有快捷導覽的文字樣式，沒有就用一般文字連結。之後 Core 發布了，告訴我 key 就換。
- 空狀態用 Core「Alert」（c14d68ab…）的預設 variant，title／desc 依序填進前兩個文字圖層。這個 variant 要請你在實測時確認對不對。
- §2 注意事項的「表格寬度不足時 row 設 FILL」「下拉父層 itemReverseZIndex」沒有做成自動處理。遇到時 QA 會抓到溢出，再用 `props` 或手動處理。
- 排版整理的「不同操作分類 128」「畫布過長增加欄數」需要判斷分類，目前列為「需截圖確認」，不自動處理。
- 對照基底稿用圖層路徑配對。手做稿改過圖層名稱的地方會出現成對的「基底有、目標沒有／目標多出」（預期差異），不會誤報成錯誤。

### Daigu 測試清單（第二批）

用 zip 覆蓋後重新匯入 manifest，插件名稱應顯示 **v1.4.0**。第一批的測試清單仍然適用。

**D. 從模板生成（系統帳號檔，照平台角色管理做系統角色管理）**
1. 把平台後台「角色管理列表」PC／Tablet／Mobile 畫面複製到系統帳號檔的空白頁，三張一起選取。
2. 「生成畫面」分頁貼上 from-template JSON。可以用 `asset-studio-screen-spec.md` v0.9 的範例，把 `<舊 key>`、`<新 key>` 換成實際 key；不確定可以先給我，我來寫。按「建立畫面」。
   - 預期：建出 `HM_系統後台-…--2026/12/07 修正`，Light／Dark 各一列，每張上方有說明標籤。
   - 預期：表格列換成新元件，白灰交錯；權限概況狀態有遮罩與彈窗。
   - 預期：模板沒被改。
3. 故意把某個 op 的 `find.name` 寫錯再建一次。預期：該狀態沒有產生，報告寫出是哪個狀態、哪個 op 找不到。

**E. 對照基底稿**
4. 在基底稿選取基底畫面（或整個 HM）→「匯出基底指紋」。預期：顯示已匯出 N 張，可下載 `base-fingerprint.json`。
5. 回到目標檔，貼上指紋 JSON，選取剛產生的 HM →「比對」。
   - 預期：錯誤只列真的不一致的地方，例如少了陰影、Mobile 按鈕不滿版、列沒有交錯。
   - 預期：文字與列數差異歸在「預期差異」。
6. 把結果的「完整報告 JSON」貼給我，我用 MCP 只對列出的差異截圖確認。

**F. 交付稿**
7. 選取 D 產生的 HM → 貼上 deliverable JSON（範例在 spec v0.9）→「建立畫面」。
   - 預期：頂層由左到右是 userstory、HM、User Flows、元件、畫面內容組件，間距 256；上方有快捷導覽，點連結會跳到對應 Section。
   - 預期：原本的 HM 被移到最右邊的 `_封存--…`。
8. 確認元件區有 Light／Dark 兩組；畫面內容組件每個彈窗一組虛線框。

**G. 排版整理（系統帳號檔，SPEC §4-1 驗收頁 `10663:89360`、`6020:32630`）**
9. 「設計 QA」分頁勾選角色頁 →「4 · 排版整理」→「產生計畫」。預期：顯示預計調整幾項、分類數量、需人工的項目；畫布完全沒有變動。
10. 按「執行計畫」。
    - 預期：裝置 Section 間距變 36、Light／Dark 間距 128、頂層間距 256。
    - 預期：通知「實際寫入 N 個節點／跳過 M 個」；幾何驗證「沒有重疊」。
11. 再按一次「產生計畫」。預期：0 項，或只剩「需人工」。帳號頁 `6020:32630` 也照做一次。
12. 兩頁整理完告訴我，我用 MCP 截圖檢查。

**H. QA 報告**
13. 選取任一 HM → 生成畫面分頁「對選取的 Section 重跑自我檢查」。預期：錯誤和提醒分開列；「QA 報告 JSON」可以複製給我。


---

## 第二批實測：系統角色管理從模板生成（SPEC §6，2026-12-07）

- 模板：平台帳號檔 `HM_系統後台-平台角色管理列表--2026/11/03` 的「預設畫面」PC／Tablet／Mobile，貼進系統帳號檔「_v1.4.5 驗收」頁。
- 對照組：`10678:35465`（MCP 版）。
- JSON：`handoff/2026-12-07-system-role-from-template/system-role.from-template.json`。共 5 個狀態，各有 Light／Dark × 三裝置，共 30 張畫面。

### 迭代紀錄

| 版本 | 實測結果 | 修正 |
|---|---|---|
| v1.4.5 | 預設畫面失敗：模板第 1 列日期欄被換成「-」，找不到日期文字 | `rows.reset` 先清除覆寫 |
| v1.4.6 | 匯出指紋超過 clientStorage 5 MB | 指紋縮小；太大就只留在記憶體 |
| v1.4.7 | 5 個狀態全部產生；對照錯誤 240、QA 78 | 新增 `layout` op、`path`／`root` 尋找、彈窗固定高、側欄保留尺寸；QA 拿掉「平台」誤報 |
| v1.4.8 | 對照錯誤 92、QA 40 | `fillHidden`；手機操作欄改用 `account-table-action-item`；手機空狀態不加內距 48 |
| v1.4.9 | 對照錯誤 62、QA 30（只剩搜尋框）；用截圖比對又找到 3 個比對抓不到的問題 | `rows` 只填看得見的文字圖層；彈窗只在比畫面高時加高；手機空狀態內容區固定高 240 |
| v1.4.10 | 數量與時間正確，畫面尺寸和對照組一致（手機空狀態 728 對 724，差 4px）；對照錯誤 66 都屬已知差異 | — |
| v1.4.11 | **錯誤 0、QA 0、對照錯誤 0／提醒 0**（84 項依 accept 列為已接受）；HM `10839:847213` | 新增 `accept`（已接受差異）；搜尋框改用 Hub `[account-search-filter]` |

### 已接受差異（寫在 JSON 的 accept）

| 差異 | 原因 |
|---|---|
| 分頁序列不同 | 對照組的分頁手動調成「1 / 1」；模板是「1–10 / 13」。兩者是同一個元件，設定上看不出差別 |
| 手機空狀態：資料列、操作欄、分頁的序列與尺寸 | 對照組是隱藏，插件是移除，畫面相同 |
| 手機空狀態內容區尺寸設定 | 插件把內容區固定為 240 高，和對照組畫面同高 |

### 通過條件對照（SPEC §6）

| 條件 | 結果 |
|---|---|
| 對照基底稿 0 個錯誤 | ✅ 0 個錯誤、0 個提醒（84 項為已接受差異） |
| 結構、命名、元件 key、文字與對照組一致 | ✅ 表頭／資料列／彈窗／操作欄都是同一個 Hub 元件；側欄、麵包屑、資料一致 |
| 排版符合畫布排版指南 | ✅ HM 依指南排列（裝置間距 36、Light 與 Dark 之間 128） |
| QA 報告 0 錯誤 | ✅ 0 |
| Dark 截圖正確 | ✅ 用 MCP 截圖確認 Dark 權限概況、Light 查無結果、Dark 手機操作選單 |

### 結論

SPEC §6 驗收通過。第二批（§2～5-1）與第一批（§8～10）全部完成；F、G 驗收後的修正版為 v1.4.12。

剩下一項只是視覺差異，不影響驗收：分頁的頁碼。模板是「1–10 / 13」，對照組是「1 / 1」。之後如果要讓分頁跟著資料筆數變，可以考慮在 Core 的 pagination 元件加上「單頁」variant。

## F、G 驗收（2026-12-07）

**F 交付稿整套 Section：✅ 通過**
- 使用 `handoff/2026-12-07-system-role-deliverable/system-role.deliverable.json`，在系統帳號檔「_v1.4.5 驗收」頁選取從模板生成的 HM 執行。
- QA：錯誤 0、提醒 0。
- 頂層 userstory → HM → User Flows/Story → 元件 → 畫面內容組件，間距 256、頂部對齊；快捷導覽 5 個連結正確；舊 HM 移入 `_封存--`。
- 元件區 Light／Dark 各 24 個；畫面內容組件 2 組 × Light／Dark。
- v1.4.12 修正：交付稿跑完自動 QA；畫面內容組件子 Section 改用中文名。

**G 排版整理**
- Key Screens 🔖v0.1.0-20260822（角色管理，單一功能頁）：✅ 已執行。27 項、幾何驗證無重疊；頂層排成一列 userstory → 列表／新增／編輯 HM → User Flows → 元件 → 畫面內容組件（間距 128）。隱藏的 `_封存--本地候選元件` 由 MCP 移到最右側 256。
- Key Screens 🔖v0.1.0-20260821（帳號管理，多功能頁）：✅ 已執行。76 項、幾何驗證無重疊；四個功能（帳號管理列表／新增帳號／修改密碼與安全性／個人設定）各自一列，元件區與畫面內容組件保留 Light 區塊在上、Dark 區塊在下。（更早一版的 85 項計畫會把四個功能混成一列，未執行。）
- MCP 複查兩頁：頂層（含隱藏封存區）與所有 Section 內部皆無重疊。
- v1.4.11 原計畫的問題：userstory 被推到整頁最下方、編輯角色 HM 壓到 `_封存--`、畫面內容組件 Light／Dark 被改成上下而互相重疊。原因是同列判斷以「目前列的最底端」計算、重疊檢查排除 `_封存--`、成對子 Section 一律改成上下。
- 測試：`npm run check` 全數通過。

### v1.4 驗收結論（2026-12-07）

A～G 全部通過（v1.4.12）。

### v1.4.13（2026-12-07，Daigu 指示）

- 交付稿頂層間距 256 → 128（和排版整理、標準頁一致）；256 只用在不同功能之間、`_封存--`、快捷導覽。
- 畫面內容組件改為 Light 一列、Dark 區塊在下方 128。
- SPEC-v1.4.0 §3、asset-studio-screen-spec v0.9 交付稿段落同步修訂。
- 新增測試：交付稿產出後立刻跑排版整理為 0 項（`npm run check` 585 項全過）。
- 交付稿產出後如果壓到既有的 `_封存--`，Figma 會把重疊的 Section 擠開；已修正：計算位置時把既有封存算進去，本次要收進封存的節點則不計入。
- ✅ Figma 驗收（2026-12-08）：在「_v1.4.5 驗收」重跑 F 的 JSON（`system-role.deliverable.rerun.json`），錯誤 0、QA 0；頂層排成一列，間距 128，沒有重疊。接著跑排版整理，交付稿的 Section 調整 0 項。計畫只剩 3 項，都是模板畫面（PC／Table／Mobile 頂層 Frame）的「操作」欄約束，不屬於交付稿。
