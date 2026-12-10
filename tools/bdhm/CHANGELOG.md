# Changelog

## v1.6.0（2026-12-10）

- 換成 Hub：覆寫改照圖層名稱還原（路徑每段＝名稱＋同名第幾個）。本地和 Hub 結構一樣時仍照位置還原（保留改過名的圖層）；結構不同時照名稱找，名稱在兩邊都唯一才允許跨層對應，找不到就跳過，不再套到別的圖層。結果報告多一項「N 個圖層在 Hub 元件裡找不到同名圖層」。
- 從模板生成：新增 `columns`（換欄位）op。以模板表頭／資料列元件為底，複製整組 variant，重排、複製、刪除欄位後存成本頁候選元件（「候選元件--換欄位」Section），再換上畫面並沿用原本 variant；`field` 讓後續 rows 用新欄位名稱填資料，`width` 讓表頭和資料列同寬。生成報告列出新候選元件。
- 離線匯出合併修正：v1.5.16 的「捨棄別頁過時記錄」在實際檔案沒生效，原因是舊版快取把全檔掃描的每一頁都存成「掃過」，新舊兩頁都算新的，兩邊都留下。現在每頁記掃描時間：比 manifest 舊的掃描不合併；同一個 canonicalId／節點在不同頁時留最近掃描的那頁，時間相同（或舊快取沒有時間）時留節點較新的。捨棄的記錄逐筆列在匯出結果，方便確認 Hub 是否真的還留著舊元件。

## v1.5.17（2026-12-10）

- 資產掃描：元件沒有插件 metadata（例：用 MCP 搬移或重建）時，從名稱「[canonicalId] 中文 / English」與 Description 的功能說明、sourceLayer／status／aiUsage／family／module 補出記錄，不再被略過。

## v1.5.16（2026-12-10）

- 離線匯出合併：新掃描已有同一個 canonicalId 或節點時，捨棄舊 manifest 裡其他頁的過時記錄（元件搬頁、舊版移到 99_淘汰後殘留的重複 canonicalId）。

## v1.5.15（2026-12-10）

- 智庫索引離線匯出：合併「資產總覽 → 掃描目前 Page」存下的逐頁結果（同一個 Hub 檔），掃過的 Page 以新掃描取代舊記錄。新收錄或修改的元件先掃該頁再匯出就會進 hub-manifest；仍不讀畫布。

## v1.5.14（2026-12-09）

- remove：刪除後外框變空（例：手機版只裝「新增」按鈕的 Group Button）時，外框一起拿掉，不留空白。

## v1.5.13（2026-12-09）

- 從模板生成：find 可用 `text`（看得到的文字），目標是最近一層名稱含 button／按鈕 的祖先。
- texts／模板索引：只略過含 navigate 選單的 Sidebar。左側篩選區也叫 Sidebar，之前搜尋提示字（請輸入角色名稱）不會被替換，也沒匯出到模板原文。
- remove：目標在實例裡面（例：卡片標題列 header 實例裡的「新增角色」）時改成隱藏，不會失敗。

## v1.5.12（2026-12-09）

- 從模板生成 swap：預設沿用原本的 variant（資料列 背景=白底／黑底 交錯）。之前沒寫 keepVariant 就全部變成預設的白底。新元件沒有同名 variant 時改用預設，只有明確要求時才警告。

## v1.5.11（2026-12-09）

- 畫面生成（批次、從模板、交付稿整套）：「Dark--PC／Tablet／Mobile」Section 本身也切 Dark 變數模式。之前只設在畫面框上，QA「Light／Dark 命名與變數模式不符」會報 3 筆錯誤。

## v1.5.10（2026-12-09）

- 換成 Hub：內層狀態比對改成比「值」。Hub 收錄時屬性改名（帳號啟用狀態 → 帳號狀態）但值相同（停用＝停用）不再被判成不一致而換回本地。

## v1.5.9（2026-12-09）

- 從模板生成的 `swap` 可以寫 `to: { hub: "<canonicalId>" }`，由 Hub 指紋索引取 key（例：把角色資料列換成 login-device-table-row）。

## v1.5.8（2026-12-09）

- 「掃描 Intake」變快：核對 Hub 既有 canonicalId 時不再計算每個元件的組成指紋，也不往實例內部走（原本只收 2 個元件也要把整個 Hub 每個元件的圖層走一遍）。

## v1.5.7（2026-12-09）

- `rows` 填完文字後檢查有沒有被儲存格裁切，有的話列警告（文字寬、儲存格寬）。模板資料列的欄寬照原本資料設計，換成別種資料（例：IP 填進角色的「帳號數量」欄）會被切掉。

## v1.5.6（2026-12-09）

- QA「文字沒套 Core 文字樣式」不再檢查畫面上方的說明標籤（給團隊看的註記）。
- `details` 的時間值會拆進 YYYY／MM／DD／00 各圖層（修正 QA「佔位字 MM、DD」）；數值與盈虧拆成整數與小數，沒有小數時隱藏小數點。

## v1.5.5（2026-12-09）

- 彈窗新增內容類型 `details`：詳細資訊清單，用 Hub `detail-info-row`（位置＝上／中／下，有外框與分隔線，和「帳號詳細資訊」同樣式）。`items: [{ label, value, kind }]`，`kind`：text、number、datetime、profit+、profit-、yes、no、enabled、disabled。

## v1.5.4（2026-12-09）

- 模板索引的資料列文字圖層只算看得見的（祖先隱藏的不算），序號和 `rows` 的「名稱[序號]」一致。修正 Figma 實測「資料列沒有文字圖層 0[1]」。
- `rows` 要清空（值為空字串）的圖層不存在時改為警告並略過。
- base 狀態失敗時，後面依賴它的狀態改報「base 產生失敗，這個狀態跳過」。

## v1.5.3（2026-12-08）

- `texts` 沒指定 `find` 時不改側欄（Sidebar／navigate）：側欄已由 `nav` 重建，子字串替換會把「平台角色管理列表」這類選單項目一起改掉。需要改側欄時加 `includeNav: true`。

## v1.5.2（2026-12-08）

- 模板索引多匯出畫面文字：每個模板的預設畫面列出看得到的文字（略過側欄與 Footer），其他狀態列出和預設畫面不同的文字；資料列元件列出文字圖層名稱與範例文字。Asset Studio 用這些原文寫 `texts` 與 `rows`，不用再猜。

## v1.5.1（2026-12-08）

- 從模板生成：每個狀態可以有自己的 `template`（`nodeIds`），根層 `template` 可省略。Asset Studio 依模板索引為每個狀態挑最接近的模板畫面時使用。
- 狀態的模板缺少某個裝置時，該狀態不產生並報錯。

## v1.5.0（2026-12-08）

- 新增「設計 QA → 5 · 模板索引（給 Asset Studio）」：掃描勾選 Page 的 `HM_` Section，下載 `template-index-<檔名>-<日期>.json`。
  - 每個模板：後台、功能名稱、日期、Page、裝置、是否有 Dark、各狀態（說明標籤＋各裝置畫面 node id、是否有彈窗）。
  - 第一張 PC 畫面（基底）的版型特徵：側欄、麵包屑、篩選、分頁籤、統計、表格、分頁、彈窗、空狀態、圖表、表單；表頭文字、用到的 Hub 元件 canonicalId、出現最多的元件。
  - 可附基底畫面縮圖（寬 480 PNG）。
  - 只讀取，不寫入節點。
- 「規格轉畫面 JSON」網頁會用這份索引挑相近模板，產生「從模板生成」JSON（網頁端另行更新）。
- 排版整理卡片說明改為新規則（頂層照標準頁、同一功能 128）。

## v1.4.13（2026-12-07）

- 交付稿：頂層 Section（userstory → HM → User Flows → 元件 → 畫面內容組件）間距由 256 改為 **128**，和排版整理、標準頁「跨站賠付報表」一致。256 只用在整組與頁面既有內容（不同功能）之間、`_封存--`、快捷導覽。
- 交付稿：畫面內容組件改為 Light 子 Section 一列、Dark 子 Section 在 Light 區塊下方 128（每組對齊自己的 Light），和排版整理的「上下整塊」判斷一致；也修正 `dark: false` 時 Light 子 Section 會被兩兩疊成上下的問題。
- 交付稿：計算「頁面既有內容右界」時也算進既有的 `_封存--`（含隱藏），新 Section 不再壓在舊封存上（v1.4.12 在已有封存的頁面重跑時會重疊，Figma 會把重疊的 Section 擠開、甚至把封存裡的 HM 擠出來）。本次 `archive` 要收走的節點不再影響新 Section 的位置。
- 新增測試：交付稿產出後立刻跑排版整理應為 0 項；新 Section 不和既有 `_封存--` 重疊。
- SPEC-v1.4.0 §3、asset-studio-screen-spec v0.9 交付稿段落同步修訂。

## v1.4.12（2026-12-07）

- 排版整理：功能頁（含 `HM_` 的 Page）的頂層改照 Daigu 標準頁（報表查詢檔「跨站賠付報表」）排：
  - 順序 📌 userstory → HM_（依原本左到右）→ User Flows/Story → 其他狀態呈現 → 元件 → 畫面內容組件；間距 128、頂部對齊。認不出類型的頂層排在該列最後並列入人工確認。
  - 單一功能頁排成一列；多功能頁（頂部相差 > 400 分成多列、且每列都有 HM_，例：帳號管理／新增帳號／修改密碼／個人設定）每個功能各自一列，不動列的垂直位置，不把不同功能混在一起。
  - 舊版的錯誤：以「目前列的最底端」判斷同列，把 userstory 推到整頁最下方，且排完會壓到 `_封存--`。
  - `_封存--`（含隱藏的）和新排列重疊時移到最右側（間距 256），只改位置不改內容；快捷導覽放在最上方一列的上方 256。
  - 排完仍有重疊（含 `_封存--`）列入「無法辨識」，執行後的重疊檢查也納入 `_封存--`。
- 排版整理：`--Light`／`--Dark` 成對的子 Section 依現況判斷排法，不再一律改成「每組 Dark 在正下方」（舊版會讓子 Section 疊在一起）：
  - Light 區塊在上、Dark 區塊在下 → Dark 區塊＝Light 區塊底部＋128，每個 Dark 對齊自己 Light 的位置。
  - 否則逐組：Dark 在 Light 右側同列 → 右側 128、頂部對齊；其他 → 正下方 128。同一個 Section 可混用。
- 交付稿：跑完自動做 QA。
- 交付稿：畫面內容組件的子 Section 改用元件中文名，例如 `角色列操作彈窗--Light`。

## v1.4.11（2026-12-07）

- 新增「已接受差異」：JSON 根層 `accept: [{ what?, rule?, path?, detail?, device?, state?, note? }]`。
  - 欄位都是包含比對，path／detail 也可以寫 `/正規表示式/`。
  - 符合的比對差異和 QA 項目，改列「預期差異（已接受）」，不再算錯誤；報告會註明已接受幾項。
  - 手動重跑 QA 或比對時，沿用最近一次 JSON 的 accept。
- 驗收 JSON `system-role.from-template.json`：
  - 搜尋框改用 Hub 已核准的 `[account-search-filter] 帳號搜尋篩選`（a3c1128…，狀態 Default／Filled），不再用系統帳號檔的本地元件，QA 的 30 個「非 Library 實例」因此消除。
  - 「搜尋查無結果」改用 Filled 並填「客服經理」。
  - 加上 accept，列出對照組手做造成的 4 類已知差異：分頁 /1、空狀態隱藏資料列與分頁、內容區固定高。

## v1.4.10（2026-12-07）

v1.4.9 實測：QA 只剩搜尋框是本地元件（30 個，對照組也一樣）。用 MCP 截圖和對照組並排比對後，修正以下 3 項：
- `rows` 填資料只算看得見的文字圖層。Hub 資料列裡有隱藏的同名圖層「0」「00」，原本帳號數量全部顯示 0，時間也錯位（10:05 變成 00:09:12）。
- 彈窗加高畫面的條件改成「彈窗比畫面高」。原本是「彈窗＋80 比畫面高」，權限概況把平板畫面撐成 732、手機撐成 800；對照組分別是 700、768，彈窗上下各留 24。
- 驗收 JSON：手機空狀態的內容區固定高 240（和對照組一樣）。原本內容區跟著內容縮短，Alert 被裁掉一半。

## v1.4.9（2026-12-07）

v1.4.8 實測結果：對照錯誤從 240 降到 92，QA 從 78 降到 40。
- `layout` 的 `set` 新增 `fillHidden: true`：填色綁變數但先隱藏。依據是對照組 PC 列表的 Group 白底是「綁變數、隱藏」，而 QA 規則「表格區不可有白底」要求隱藏；v1.4.8 只綁了變數沒有隱藏，被 QA 抓到 10 個。
- 驗收 JSON：
  - 手機操作項目改用同檔的 `[account-table-action-item]`（`nodeId` 10680:6767，類型＝編號）。v1.4.8 換用的 `account-table-actions` 裡面包著整張表格，不適合。
  - 手機操作欄改成 HUG 並開 clip。
  - 空狀態上下內距 48 只套在 PC／平板，對照組手機版沒有。

## v1.4.8（2026-12-07）

系統角色管理「從模板生成」第一次實測：5 個狀態都產生了，對照基底稿 240 個錯誤，QA 78 個。逐項分析後的修正如下。

- 從模板生成：
  - 新增 `layout` op，可設定框的排版屬性：layoutSizing、padding、itemSpacing、clip、ABSOLUTE 位置、約束、名稱、填色變數；`effectsFrom` 可複製另一個節點的陰影。用來補齊模板和對照組的排版差異。
  - find 新增 `path`（從畫面根往下的圖層名稱，用 / 分隔）與 `root: true`。
  - `dialog.node.height` 可依裝置固定彈窗高度。例：權限概況 PC 664、Tablet 652、Mobile 720，和對照組一致；原本會依內容長高、把畫面撐高。
  - `nav` 重建側欄時，保留原本選單項目的尺寸設定。原本是 FILL，對照組是 HUG。
- QA 報告：舊用語拿掉「平台」。系統後台本來就有「平台帳號」「平台帳號管理列表」「平台角色管理列表」選單，權限概況彈窗裡出現屬於正常，被誤報了 42 次。
- 驗收 JSON `system-role.from-template.json` 依對照組補上：
  - Show Back 關閉
  - PC 左側搜尋欄 HUG、搜尋框 248
  - 平板／手機篩選列內距 12／16、間距 12、白底
  - 表格區填色綁變數、高度撐滿
  - 平板／手機畫面高度跟著內容
  - 手機表格 clip、分頁滿版
  - 手機操作欄改成「操作」表頭加 6 個操作項目，ABSOLUTE、靠右上
  - 空狀態內容區上下內距 48

## v1.4.7（2026-12-07）

- 從模板生成 `rows` 新增 `reset: true`：先清掉每列的覆寫（保留尺寸設定），再填資料。
  - 原因：平台角色管理模板第 1 列「最高管理員」的日期欄被換成「-」，換成 Hub 元件後這個覆寫仍在，找不到 YYYY／MM／DD 文字圖層，第 1、5 列（第 5 列是第 1 列的複本）報錯，整個狀態沒有產生。
- 驗收 JSON `system-role.from-template.json` 的 rows 加上 `reset: true`。

## v1.4.6（2026-12-07）

- 修正：匯出基底指紋時，對照組 HM（44 張畫面）超過插件 clientStorage 的 5 MB 上限，整個匯出失敗。
  - 指紋縮小：實例內部只記巢狀實例的 variant／BOOLEAN，不再記元件內部的框。
  - 超過 1.5 MB 時不寫 clientStorage，只留在這次開啟的插件記憶體裡，可以下載；寫入失敗也不再中斷匯出。
  - 從模板生成的自動比對、手動「比對」都會先讀記憶體裡的指紋。

## v1.4.5（2026-12-07）

為第二批驗收補的功能：照平台角色管理，在系統帳號檔重做角色管理列表。驗收 JSON 在 `handoff/2026-12-07-system-role-from-template/system-role.from-template.json`。
- 從模板生成：
  - 每個 op 可加 `devices`，只套用在指定裝置。
  - `rows` 的資料鍵可寫「名稱[序號]」，改第幾個同名文字圖層（例：日期欄的 `YYYY[1]`、`00[3]`）。
  - `empty` 可指定 Alert 的 `variant`；空狀態改為在列容器內水平垂直置中，不再撐滿。
- 畫面節點：
  - `component.nodeId` 可引用同檔案任何 Page 的本地元件。
  - `row`／`column` 新增 `fill`、`border`、`radius`、`height: "fill"`。
- 包裝框判斷放寬：手做稿第一層是 TEXT 或任意名稱、高 92 的框，也當成「說明標籤＋畫面」。適用於對照基底稿、QA 報告、模板選取、交付稿。
- Dark 判斷改看所在的 `Dark--` Section，不只看名稱的「 — Dark」後綴。

## v1.4.4（2026-12-07）

- 手機表格欄寬改成依 auto layout 結構遞迴計算：橫向＝內距＋子層合計＋間距，直向＝內距＋最寬子層，文字＝實際字寬。
  - 原因：金額儲存格的「整數．小數」三段文字放在同一個內層框裡，v1.4.3 把外層間距 8 算了兩次，「近 30 日」算成 264 > 252。
  - v1.4.3 實測結果：QA 0；「更新失敗」Mobile 1950，和 MCP 版一致。

## v1.4.3（2026-12-07）

v1.4.2 重跑營運總覽：「更新失敗」PC 1580、「載入中」1492／1790 已和 MCP 版一致。以下修正剩下的兩處差異：
- 手機表格欄寬改成量「可見文字的實際字寬」。儲存格的名稱文字圖層是固定寬 73，原本用儲存格 HUG 寬會偏大，導致「近 30 日」262 > 252 被裁切。放得下時，多出的寬度只分給數值欄，目標是對齊 MCP 版的 72／104／76。
- 直向容器裡的元件比可用寬度寬時（例：手機玩家概況的「更新失敗，目前顯示…」），改成滿版並讓文字換行。原本會超出卡片內距，被 QA 抓到 2 個錯誤；MCP 版是 252×32 兩行。

## v1.4.2（2026-12-07）

營運總覽實測（v1.4.1 生成：錯誤 0、QA 0、Hub 實例 166 個）和 MCP 版逐項比對後的修正。比對結果：裝置 Section 位置、PC／Tablet 畫面尺寸、表格欄寬、表頭 Bold 12、內文 Semi Bold 12、KPI 280、下拉 240、Light／Dark 變數模式都一致。

- 手機表格欄寬：表頭改成只算文字寬加左右內距，不再用表頭元件的 HUG 寬，避免「近 30 日」手機表格超出（262 > 252）而被裁切。
- `table.loading` 加 `skeleton`（元件節點）：表頭照常，資料列換成指定的骨架元件，和 MCP 版「載入中」一致。
- 驗收 JSON `handoff/2026-12-03-platform-overview/platform-overview.screens.json` 更新：
  - 說明標籤改用 MCP 版文字（無交易（上線初期，總玩家數 0）、未取得資料、部分區塊更新失敗（玩家概況））
  - 表格命名「站點表格」
  - 「更新失敗」的玩家概況區塊補上更新失敗狀態列
  - 「載入中」改為表頭＋骨架

## v1.4.1（2026-12-07）

- Hub 指紋索引修正：用 MCP 收錄、沒經過「套用整理」的元件沒有 pluginData，原本整頁都會被略過，例如 04_功能元件 · 分頁 6／7 建立後「加入 0 個」，Page 也沒出現在清單上。
  - 現在沒有 pluginData 時，canonicalId 改從元件名稱開頭的「[canonicalId]」讀取。
  - 兩者都沒有的元件列為「沒有 canonicalId」，並列出名稱。
- 第 1 張卡改成顯示「已索引／元件數」，0 個元件的 Page 也會列出。

## v1.4.0（2026-12-07，第二批：SPEC §2～5-1）

- 生成畫面：新增 `mode: "from-template"`（從模板生成）。
  - 選取模板畫面（PC／Tablet／Mobile 依寬度判斷），每個狀態、每個裝置各 clone 一份，照 ops 換內容。
  - ops：texts、nav、swap、props、rows、remove、insert、empty、dialog、label。
  - find 依 componentSetKey／componentKey／canonicalId／name 尋找，預設排除實例內的節點；找不到或數量不符時，整個狀態不產生並報錯。
  - swap 會還原 layoutPositioning、位置、尺寸與約束；rows 依原本列的重複週期（白灰交錯）增減。
  - ops 自動記成預期差異；產出後排成 HM（Light／Dark），有基底指紋時自動對照。
- 生成畫面：新增 `mode: "deliverable"`（交付稿整套 Section）。
  - 產出：HM、User Flows/Story、元件--Light／Dark、畫面內容組件（虛線框 10/5、圓角 5、內距 20、間距 36）、📌 userstory、快捷導覽（NODE 連結），舊版移入 `_封存--`。
  - 選取已排好的 HM 時只取 Light 重組，舊 HM 封存；Dark 依檔案既有 Dark Section 的變數模式。
  - 頂層 userstory → HM → User Flows → 元件 → 畫面內容組件，間距 256。
- 生成畫面：`dialog.node`（現成彈窗元件）；彈窗垂直置中改為 min(畫面高, 1000)（Mobile 800），彈窗比畫面高時畫面改固定高。
- QA 報告：在自我檢查之外加上下列項目，分錯誤／提醒兩級；生成後自動產生，可複製 JSON。
  - 文字超出按鈕／儲存格、未套 Core 文字樣式、佔位字與舊用語
  - 非 Library 實例、Mobile 按鈕不滿版、三裝置頁首外框不一致
  - 結果彈窗成對、列表空狀態、快捷導覽連結失效或指向封存
- 對照基底稿：「匯出基底指紋」與「比對」。
  - 比對項目：元件組＋variant、BOOLEAN、layoutSizing／Positioning、Auto layout、陰影、Clip、填色綁變數、寬度、重複序列。
  - 依「狀態名稱＋裝置」配對；差異分錯誤／提醒／預期差異。
- 設計 QA 分頁新增「排版整理」：依畫布排版指南對勾選的 Page 先產生計畫，確認後才執行，執行後驗證重疊。
  - 調整項目：裝置 Section 36／128、內距 100（原 80 維持）、Section 尺寸貼齊內容、頂層 256、展示容器 36、操作欄 §13、快捷導覽在上方。
  - 只動 Section 與展示框位置尺寸，不改畫面內部。
- 寫入統計也計入位置與尺寸的變更。

## v1.4.0-beta.1（2026-12-07，第一批：SPEC §8、§9、§10）

**生成畫面跟上 rules v1.0.8（RQ-2026-12-03-05）**
- 一次排成整組 HM Section：`HM_<平台後台|系統後台>-<頁名>--<YYYY/MM/DD> 修正`，Light--PC／Tablet／Mobile 一列、Dark 一列；裝置 Section 內距 100、裝置間距 36、Light 與 Dark 之間 128；每張畫面上方有 92 高的說明標籤（Semi Bold 18、base-800），超過欄數（PC 2、Tablet 4、Mobile 7）自動換行。HM 放在頁面現有內容右邊 256。
- Light／Dark 成對：Dark 是 Light 的複本，Color Mode＝Dark 設在畫面框上（說明標籤不設）、名稱加「 — Dark」、遮罩換 `Black/black-alpha-60`。JSON 根層 `themes` 指定；沒指定時看面板「同時產生 Dark」（預設勾選）。
- 表格改用 Hub `report-column-header`（700/12）＋`report-identifier-and-value`（600/12）。金額拆成 數值＋數值2（兩位小數）；筆數不顯示小數；空值「無數值」；盈虧欄用 盈虧-正／負；日期時間用「時間」。表頭沒有對應 variant 時用同對齊的 variant 覆寫文字，報告列「共用層代用」。表格區開 clip；PC／平板欄寬平分，手機依內容量固定欄寬並補滿可視寬度，放不下就裁切。超過 `pageSize`（預設 10）筆只畫第一頁並加分頁；`loading: true` 畫骨架；`emptyRow: true` 保留表頭顯示「-」。含狀態／標籤欄、勾選或操作欄的表格仍用 DataTable，並列警告。
- `component` 的 `ref`（候選）先查 Hub 指紋索引：候選已收錄進 Hub（例 `overview-kpi-card（候選）` → `platform-overview-kpi-card`）就直接用 Hub；新增 `hub: "<canonicalId>"` 直接指定。找不到才用同頁本地元件，再找不到用 `_封存/` 並列警告。
- 儀表板版型：block 開頭的區塊標題（Semi Bold 600/14）＋說明（Medium 500/10、base-500）合成一組（間距 2）；儀表板卡片內距／間距 20（手機 16）；`select` 在 PC 橫列中固定 240；新增 `empty`（空狀態撐滿、置中）。
- 生成後自動跑自我檢查（移植 qa-selfcheck A／B 段：重疊、超出 Section、裝置框溢出、頁首外框裁切、遮罩顏色與尺寸、彈窗在排版流、佔位字、平台後台禁用詞、PC 低於 900、Mobile 按鈕不等寬、文字超出卡片內距、浮動操作欄、表格區白底），結果顯示在報告；可對選取的 Section 手動重跑。報告可複製 JSON。

**寫入前先比較（RQ-2026-12-03-07）**
- description、pluginData、名稱、位置、尺寸、移入 Section 前先比對現值，相同就跳過；已在目標 Section（含其子 Section）內的節點不再搬動。
- 「套用到篩選 Family」「正式核准」只送出 status／aiUsage 真的會改變的 Family；沒有篩選（等於全部）時再確認一次。
- 執行完回報「實際寫入 N 個節點／跳過 M 個未變更」。同一份 Review 連續套用兩次，第二次寫入 0。

**Hub 指紋索引進度（RQ-2026-12-03-08）**
- 修正：面板呼叫未定義的函式，導致「建立中…」不會結束、索引摘要卡片空白。
- 建立時逐筆顯示「已處理 x／y、目前元件、已花時間」，可取消，取消時保留已完成部分（標「未完成」）。
- 第 1 張卡顯示索引摘要：總數、每個 Page 的元件數與最後建立時間；沒有索引時顯示「尚未建立」。
- Page 結構沒變時先問「此 Page 索引已是最新（建立於 …），仍要重建嗎？」。
- 超過 60 秒沒有進度時警告；完成時顯示「本次加入 N 個、更新 M 個、耗時 T 秒」。

## v1.3.4（2026-12-03）

- 換成 Hub：本地「（候選）」元件在 Hub 指紋索引找不到時，計畫摘要直接提示「可能已收錄但索引沒更新」，並在 unmatched 列出原因與索引建立時間。起因：系統帳號 5 個候選元件已收錄、發布，但 Hub 收錄後的 Page 沒有重新加入指紋索引，換成 Hub 全部落在 unmatched，畫面上看不出來。

## v1.3.3（2026-12-02）

- 生成畫面：系統後台「其他設定」新增子頁 `settings.futures-rate`（Futures 匯率紀錄）。需要 Constructor X - Core 已發布 2026-12-02 的「其他設定」子頁清單新增 variant；未發布時會回報「沒有子頁」錯誤。

## v1.3.2（2026-12-02）

- 生成畫面：系統後台選單新增 `system-account.roles`（系統帳號 > 角色管理列表）與 `system.profile`（個人設定，不在選單內，側欄群組全部收合，入口為使用者資訊卡）。
- 生成畫面：「平台服務」子頁名稱改為「平台事件顯示管理列表」（page 仍為 `merchant.event-visibility`）。
- 需要 Constructor X - Core 已發布 2026-12-02 的側欄修改（系統帳號子頁「身份組列表」改名「角色管理列表」、平台服務子頁改名「平台事件顯示管理列表」）；未發布時會回報「沒有子頁」錯誤。

## v1.3.1（2026-12-01）

- 換成 Hub：表頭元件與儲存格／列元件不再互相配對。過去本地「編號與數值」可能因指紋相同被配到 Hub「order-table-header」，換完後內文變成表頭樣式。現在依名稱判斷是否為表頭（header、表頭、標頭、title、標題），角色不同的候選排到最後；若只剩角色不同的候選，改列在「需確認（review）」並註明原因，不自動替換。

## v1.3.0（2026-11-30）

- 生成畫面：新增 `component` 節點，可用 `key` 引用 Hub／Core 元件，或用 `ref` 引用本頁的候選元件（含 variant、文字／布林屬性）。
- 生成畫面：新增 `block`（儀表板白底區塊）；`row` 支援 `stack`（手機改直向）、`wrap`、`justify: "between"`、`align: "center"`；`width`／`pad`／`gap` 可依裝置給值 `{ pc, tablet, mobile }`。
- 生成畫面：可貼上畫面陣列，一次建立同一功能的多個狀態。
- 平台後台：新增 `platform.overview`（營運總覽，側欄獨立項目，麵包屑「首頁 › 營運總覽」）。需要 Core 已發布 navigate--list-item--merchant-backend 的「營運總覽」variant。
- `pagination` 放在卡片內時提出警告；面板說明更新。

## 1.2.0 — 2026-11-30（新增「生成畫面」：併入 Screen Builder）

- 原「Backoffice Screen Builder」（畫面 JSON v0.6）併入 Hub Manager，新增「生成畫面」分頁：貼上畫面 JSON → 建立畫面；「檢查元件」確認 Library 元件都能匯入。範例 JSON 一併內建。
- 新增平台後台外框：`"shell": { "type": "platform-backend" }`。頁面 ID：`platform.report.event`、`platform.report.member-bets`、`platform.report.reconciliation`、`platform.report.cross-site`、`platform.account.list`、`platform.account.roles`、`platform.profile`。
- 側欄改用 Core 具名選單元件（與交付稿相同）：系統後台 `navigate--開關--system-backend`、平台後台 `navigate--開關--merchant-backend`＋`navigate--list-item--merchant-backend`，依 `page` 自動展開群組並選取子頁（做法見智庫 `registry/v1.0/sidebar-navigation.md`）。匯入失敗時才退回舊的組合方式。
- 系統後台選單補上：報表紀錄的投分歷史紀錄（`report.bet-history`）、跨站賠付報表（`report.cross-site`）；資料庫管理的圖片路徑管理（`database.image-paths`）；「商戶服務」改名「平台服務」。
- 側欄使用者資訊卡預設填範例資料（系統後台 admin01／Admin Group；平台後台 pa_finance／平台A｜財務），不再留 name／mail／帳號類別佔位字；`shell.user` 可覆寫。
- 原始碼在 `screen-builder/builder.js`，修改後執行 `node screen-builder/sync.js` 包回 code.js（SB 命名空間）。

## 1.1.44 — 2026-11-30（套用整理修正）

- 修正「套用整理」在 06_待整理 頁沒載入時（例如在 07_候選 用「掃描目前選取」）最後一步出錯：in get_children: Cannot access property children on a page that has not been explicitly loaded。元件其實已經搬好，只是最後清理空外框時出錯。
- 封存掃描完成後，底部進度文字改回「就緒」，不再停在最後一頁的進度。

## 1.1.43 — 2026-11-30（封存掃描：每 3 頁自動暫停）

- 封存未使用元件的「自動連續」每連續掃 3 頁會自動暫停，提示關閉檔案分頁再重新開啟後接著掃。Figma 載入過的 Page 會一直佔用記憶體，只關插件不會釋放；重新開啟檔案才會。進度照樣保存，接著按會從下一頁繼續。

## 1.1.42 — 2026-11-30（換成 Hub：保留絕對定位）

- 換成 Hub 時，原本絕對定位（ABSOLUTE）的實例與內層（例如浮在表格右側的「操作」欄）會維持原本的定位與座標，不再被改成自動排列、掉到表格下方。
- 若換完後絕對定位仍被改掉，判定為結果不同並換回本地，列在「保留本地」。

## 1.1.41 — 2026-11-19（封存未使用元件：避免記憶體不足）

- 每按一次只掃一個有效 Page；預設「自動連續」一頁掃完接下一頁，可暫停。記憶體不足時取消自動連續、每次按一頁，必要時關掉插件再開，進度會接續（每頁、以及頁內每 2000 個實例存一次）。
- 只讀最外層實例的母元件，不再逐一讀巢狀實例；全部有效 Page 掃完後，再從使用中的母元件定義推出內層用到的元件。
- 候選只從有效 Page 上的母元件定義找，不再載入檔案裡其他 Page（v1.1.40 會載入全部 Page，是大型檔案記憶體不足的主因）。其他 Page 上的元件不會被動到。
- 進度存放位置改名，v1.1.40 未完成的掃描不會沿用，請重新掃描。

## 1.1.40 — 2026-11-19（封存未使用的本地元件）

- 「換成 Hub」分頁新增「封存未使用的本地元件」：先走過所有有效 Page，記下實例（含巢狀）用到的本地元件；再逐頁找出整組都沒被用到的本地母元件，列成清單。
- 清單依所在 Page 分組，可以取消勾選要保留的；按「封存勾選的元件」只在名稱前加上 `_封存/`，不刪除、不搬移，可用 Ctrl/Cmd+Z 復原。
- 兩個階段都每頁保存進度，中斷後再按會接續；「重新掃描」可以捨棄進度從頭來。重開插件會還原上次的掃描結果。
- 母元件定義內的實例、遠端（Library）元件、已經是 `_封存/`／`_淘汰/` 的元件都不計入。
- 有效 Page 規則要涵蓋所有正式 Page，否則只在其他頁使用的元件會被列為未使用。

## 1.1.39 — 2026-11-19（還原內層：改用同組同名 variant）

- 換成 Hub 後還原內層時，若計畫裡沒有該內層元件的對應，但 Hub 元件內層所屬的那一組就有同名 variant（例如「結果比分輸入／狀態=尚未輸入」），改指到該 variant，不再停在預設值而被判定「內層狀態不同」保留本地。
- 修正 事件設置「2.選擇事件結果」保留本地的情況。屬性結構不同的（例如舊版 event pic 只有 `Property 1`）仍會保留本地，需要先更新 Hub。

## 1.1.38 — 2026-11-19（進度保存：中斷、關閉插件、換版本都能接續）

- 產生替換計畫（掃描）：逐頁掃描，每完成一頁、以及每 2000 個實例就把進度存進 clientStorage。中斷後再按「產生替換計畫」會跳過已完成的 Page，從中斷的位置繼續；「重新掃描（捨棄進度）」可以從頭來。勾選 Page 時會顯示這組 Page 有沒有未完成的進度。
- 試算：找到的實例清單存進 clientStorage，中斷後再按會接續；完成後執行時直接沿用，每批處理完就更新清單。
- 替換計畫自動保存：重開插件會自動還原上次的計畫，並顯示已執行幾批、換了多少、試算清單是否完成。
- 設計 QA：累加的報告自動保存，重開插件會還原，可以接著檢查下一頁。
- clientStorage 依插件 ID 區分，各版本共用同一個 ID，所以換新版插件也能接續。進度以檔案的 fileKey 區分，不同設計稿不會混在一起。
- 中途修改過設計稿（新增、刪除大量實例）時，建議按「重新掃描」，避免接續位置偏移。

## 1.1.37 — 2026-11-19（換成 Hub：自動連續執行）

- 新增「自動連續執行」選項：一批跑完自動接下一批，直到全部完成，不用每批手動按。
- 新增「暫停」：目前這一批跑完就停下；之後按「執行替換（一批）」從剩下的繼續（已換好的不會重做）。
- 發生錯誤會自動停止。

## 1.1.36 — 2026-11-19（換成 Hub：試算不再卡住）

- 試算完全不匯入 Hub 元件，只統計每組要處理幾個實例；variant 對應改顯示產生計畫時的吻合結果。組數多的檔案（例如 事件設置）試算不再卡住。
- 執行時只匯入「本批」用得到的 Hub 元件：本批實例所屬的組，加上這些實例內層引用到的其他本地組。
- 試算找到的實例清單留在插件記憶體裡，第一批起直接沿用，不必每批重新走一次整頁；換好或保留本地的會從清單移除。重新產生計畫或關閉插件後會重新找。
- 讀取 Page、找實例、替換時定期讓出主執行緒，Figma 不會看起來像當掉，進度條也會更新。

## 1.1.35 — 2026-11-19（一次一頁，避免記憶體不足）

- 「換成 Hub」與「設計 QA」的 Page 清單預設一次只能勾 1 頁；勾新的一頁會自動取消前一頁。真的要多頁時，要另外勾「允許一次勾選多個 Page」（大型檔案不建議）。
- 設計 QA 新增「累加到同一份報告」（預設開啟）：一頁一頁檢查，結果合併成一份，最後一次複製給 Claude；同一頁重檢會覆蓋該頁的舊結果。新增「清空報告」。

## 1.1.34 — 2026-11-19（設計 QA、Page 複選）

- 新增「設計 QA」分頁：在本機檢查交付稿的機械式設計問題，輸出報告 JSON，只讀不改。
  - 整頁規則：必要 Section（畫面區、User Flows/Story、元件、畫面內容組件、📌 userstory、快捷導覽）、快捷導覽連結要指到本頁 Section、Section 重疊、Light／Dark 名稱與變數模式一致。
  - 節點規則：文字沒套 Core 文字樣式、佔位字、文字超出容器、內容被固定尺寸裁掉、遮罩與彈窗置中、相鄰兩條分隔線、情境標籤過寬／過長、交付稿使用本地元件、手機彈窗按鈕沒滿版。
  - 封存（`封存|WF 原始|生成稿`）Section 與隱藏圖層不檢查；快捷導覽、userstory 的文字不檢查文字樣式。
  - 規則可貼上智庫 `policies/screen-qa-rules.json` 覆蓋，存在 clientStorage。
- 「換成 Hub」和「設計 QA」都可以勾選多個 Page。換成 Hub 勾選後會自動產生有效 Page 規則，棄用的 Wireframe、舊版 Key Screens 取消勾選即可。
- 測試新增 `tests/qa-logic.test.js`：問題頁每條規則都要抓到、正確頁不可誤報、QA 不得修改節點。

## 1.1.33 — 2026-11-18（保留 Hub 內層元件）

- 換成 Hub 時，若 Hub 元件的內層實例已經是同名 variant，就保留 Hub 的內層，不再改指到另一個 Hub 對應元件。修正 報表紀錄「自訂欄位顯示」換完後欄位名稱全部變回「項目」、並出現大量「字型無法載入」的問題。

## 1.1.32 — 2026-11-18（字型重排不再誤判）

- 比對只有「尺寸不同」時，插件會先換回本地元件再量一次。換回後的尺寸若也變成相同的新尺寸，代表差異來自字型重新排版（設計稿快取的舊排版），不是 Hub 元件不一致；這種情況改為照樣換成 Hub，並在結果中列出 `reflowed` 數量。
- 修正前在 報表紀錄 被誤判保留本地的 數據總覽--PC、Tooltip 屬於這種情況。

## 1.1.31 — 2026-11-18（換成 Hub：避免大型檔案記憶體不足）

- 修正 v1.1.30 在 報表紀錄 執行替換時，瀏覽器記憶體不足、檔案進入 recovery mode 的問題。
- 產生計畫、試算、執行都只載入符合「有效 Page 規則」的 Page：
  - 改從頂層實例往回找本地母元件，不再對每個元件呼叫 `getInstancesAsync()`。
  - 不再一次載入全部 Page，歷史／Sketch Page 完全不會被載入。
- 執行改為分批：
  - 每按一次處理 `batchSize` 個實例（預設 120，介面可調）。
  - 完成後顯示剩餘數量，再按繼續；已換好的不會重做。
  - 比對不一致、換回本地的實例記在 clientStorage，後續批次略過。
  - 版本紀錄只在同一份計畫的第一批前建立一次。
- 自動封存改為預設關閉：判斷「全檔已無實例」需要載入歷史 Page。完成後改為列出「有效 Page 上已不再使用的本地元件」。
- 測試新增：非有效 Page 一被載入就失敗、分批續跑、保留本地的實例不重試。

## 1.1.30 — 2026-11-18（本地元件換成 Hub）

- 新增「換成 Hub」分頁，可以把交付稿裡的本地 Component 複本實例改指到已發布的 Hub 元件。
- Hub 指紋索引：
  - 預設只讀目前 Page，並逐頁累加到 clientStorage。
  - 全檔讀取需要另外勾選，避免 v1.1.28 已知的待發布變更問題。
- 替換計畫：
  - 依 variant 指紋與 `sourceRef` 配對，分成 `sets`、`review`、`unmatched`，JSON 可以編輯。
  - 計畫綁定 fileKey，不能在別的檔案執行。
- 執行替換：
  - 先存版本紀錄。
  - 逐實例快照並還原文字、顯示狀態、內層替換、圖層名稱、內距與尺寸。
  - 比對文字、寬度與內層 variant，不一致時自動換回本地元件。
  - 每組做一次 undo checkpoint，換空的本地元件加上 `_封存/` 前綴。
- 只處理有效 Page（預設 `Key Screens|Handoff`）的頂層實例，不改動本地母元件內部與歷史 Page。
- 新增 `tests/swap-logic.test.js`，用模擬的 Component／Instance 驗證整個流程。

## 1.1.29 — 2026-09-22（機器索引與人工治理文件分流）

- 離線輸出 ZIP 改為只包含 5 份可安全覆蓋的機器索引：`component-source-map.md`、`page-index.md`、`pattern-index.md`、`patterns-bundle.md`、`hub-manifest.json`。
- 保護 `hub-structure.md`、`naming-standard.md`、`legacy-naming-map.md`、`migration-history.md`、`review-queue.md`，不再用短版插件範本覆蓋人工治理內容。
- 下載檔名改為 `backoffice-design-hub-generated-indexes.zip`，介面會列出未放入 ZIP 的保護文件。
- 新增防回歸測試，確認離線訊息只回傳允許覆蓋的 5 份索引，且治理文件完全不在輸出中。

## 1.1.28 — 2026-09-22（零畫布讀取的離線智庫重建）

- 停用會載入全檔 Page 的直接智庫匯出，避免 Figma 因重新解析巢狀 Library 依賴而把大量母元件標為待發布變更。
- 新增 `hub-manifest.json` 檔案選擇器；從既有 manifest 在記憶體內重建完整智庫 ZIP。
- 離線流程不讀取 Page、Component、Library Key 或 Component Property Schema。
- 保留既有正式 Key 與所有治理 metadata，並把 Evidence 內歷史 Key 從 Markdown、modules 與 assets 一併清除。
- 新增靜態防回歸測試，禁止離線匯出呼叫任何全檔或節點讀取 API。

## 1.1.27 — 2026-09-22（嚴格唯讀匯出，避免 Property Schema 造成待發布變更）

- 「匯出 Hub 智庫」與元件掃描不再讀取 `componentPropertyDefinitions`。
- Variant Property 與合法值改由 Component Set 子元件名稱推導，仍保留 Component／Component Set Key 與 Figma URL。
- TEXT／BOOLEAN／INSTANCE_SWAP 等公開 Property 明確改由 MCP 使用前即時讀取，避免離線索引把不完整資訊誤標為完整 Schema。
- 新增防回歸測試：插件程式只要再次讀取原生 Property Schema 就會失敗。
- 保留 v1.1.26 的 Evidence Key 清理，避免舊 Review Evidence 與正式 Library Key 衝突。

## 1.1.26 — 2026-09-22（Evidence Key 安全清理）

- 匯出 Markdown 與 `hub-manifest.json` 時移除歷史 Evidence 內嵌的舊 `Figma key=`。
- 正式 `componentKey`／`componentSetKey` 保持原樣，作為 AI／MCP 唯一可信的 Library Key。
- 只清理匯出結果，不改寫 Figma 節點 metadata。

## 1.1.25 — 2026-09-17（安全匯出，不再觸發 Library 發布循環）

- 「匯出 Hub 智庫」不再呼叫 `getPublishStatusAsync()`，避免大型 Component Library 在匯出後重新計算並出現待發布流程。
- 保留 `fileKey`、`componentKey`、`componentSetKey`、Figma URL、Component Properties 與 Variant Options。
- `libraryReadiness` 改以 `keyedComponents` 表示已取得 Library Key 的原生元件數；發布狀態以 Figma Library 面板為準。
- manifest 明確輸出 `publishStatus: NOT_CHECKED`、`publishStatusChecked: false` 與 `published: null`，避免 AI 把未檢查狀態誤判為已發布或未發布。
- 修正智庫匯出完成後底部仍停留在最後一筆進度的顯示問題。

## 1.1.24 — 2026-09-17（已發布 Library 的 MCP 調用資料）

- Development Plugin 開啟 private API，`hub-manifest.json` 會自動帶入目前 Figma 檔案的 `fileKey`，不必人工逐筆補寫。
- 匯出 Hub 智庫時只依既有資產記錄的 nodeId 分批補讀 Figma 原生資料，不額外遍歷元件內部或觸發第二次全檔掃描。
- Component／Component Set 自動匯出 `componentKey`、`componentSetKey`、發布狀態、Figma URL、Component Properties 與完整 Variant Options。
- manifest 新增 `pluginVersion` 與 `libraryReadiness` 摘要，可直接確認原生元件、已發布元件及可跨檔調用元件數量。
- `review-queue.md` 新增 Library 調用檢查，集中顯示缺 fileKey、未發布、缺 Key、非原生元件容器或無法確認發布狀態的數量。

## 1.1.23 — 2026-09-17（Core 大型 Page 分頁與增量功能摘要）

- 功能地圖更新不再於快取缺失時偷偷退回全檔掃描；一般更新使用記憶體／逐 Page 快取，明確的「增量更新目前 Page」也只讀目前 Page。
- 新增大型 Page 安全分頁：每次最多把一頁份量的頂層功能區移到「分頁 2、3…」，完成後停留原 Page，可反覆執行並避免一次搬動數百個外框。
- 分頁 Page 會被後續資產掃描與 Hub 排版辨識；被搬動 Page 的舊快取會失效，避免功能地圖保留錯誤位置。
- Guide 畫布改為精簡摘要，只列檔案、Page、模組與數量；完整 Family／variant 明細仍可由插件搜尋或下載 Markdown，避免單一超長文字撐高 Figma 畫布。
- 五份 manifest 載入後會自動產生「五檔職責表」，依唯一主責 Family 與模組歸屬說明 core、ref-01～ref-04 分別收錄什麼，並可套用為本檔收錄範圍。

## 1.1.22 — 2026-09-16（五檔安全清理與收尾）

- 遷移工作區新增「驗證後安全清理」：目標檔 manifest 必須完整覆蓋來源的 canonicalId，或覆蓋相同 variantKey，才會產生清理批次；只有 variants 數量相同不算通過。
- 已驗證的來源副本可整批移到 `99_淘汰 / Deprecated`，不直接刪除；操作前再次確認，失敗或缺字型的節點會保留原位並回報。
- 移動本地 Component Master 前會檢查實例使用量；即使仍被畫面引用也只封存、不刪除，Instance 與 Master 的連線繼續保留。
- 五檔總索引將 `99_淘汰 / Deprecated` 視為可復原暫存區：manifest 仍完整保留封存資產，但跨檔主檔判斷與重複計數只採用活躍 Page，讓清理後可真正歸零。
- 安全清理進度與搬移進度分開保存；重新分析不會把已封存外框排回待辦。

## 1.1.21 — 2026-09-16（五檔遷移工作區）

- 新增「遷移工作區」：可直接使用五檔總索引的即時計畫，或讀取既有 `five-file-rebalance-plan.json`，不必逐筆複製 family ID。
- 依目前檔案身份自動過濾來源，按目標檔案與 Hub Page 建立安全批次；一次選取要搬移的最外層 Section／Frame／Component。
- 大批量可設定每批 1～80 個最外層節點，並保存「已貼入」進度。
- 混合外框會自動深入拆分；若仍含不同目標或未列入計畫的 Family，會阻擋選取並列出原因，避免連帶搬錯。
- 重整計畫升級為 schema v2，補入規則、kind、Page 與模組資訊；仍可讀取 schema v1 舊計畫。

## 1.1.20 — 2026-09-16（複數裝置確認與直接編輯）

- 修正 `viewport=unknown` 同時表示「尚未判斷」與「已確認為複數裝置」造成永遠留在待處理佇列的語意衝突。
- 新增 `viewportScope`：可明確標記 `multi-device`（複數裝置）或 `device-agnostic`（與裝置無關）；底層仍保留 schema 相容的 `viewport=unknown`。
- 資產總覽每筆 variant 新增「編輯裝置／Theme」，可直接選 Desktop、Tablet、Mobile、複數裝置、與裝置無關，以及 Light、Dark、Both、Variables，不必再回到 Intake 套用整理。
- 已人工確認為複數裝置或與裝置無關的畫面不再出現「裝置待確認」；Theme 若仍為 unknown 則繼續保留提醒，避免把兩種治理問題混在一起。
- 修改只更新目前掃描結果與既有快取，不觸發全檔重掃；manifest 與 Markdown 也會輸出已確認的裝置範圍。

## 1.1.19 — 2026-09-16（Family 正式核准）

- 資產總覽每個 Family 新增「正式核准」，可直接把已分類到正式 Page、但仍帶 candidate／needs-review metadata 的整組 variants 核准，不必搬回 Intake。
- 新增「正式核准目前篩選 Family」，可搭配 Page、status、AI 使用資格與待處理佇列篩選後一次批次處理。
- 核准同步設定 `status=approved`、`needsHumanReview=false`、`reviewStatus=reviewed`，並保留既有 `aiUsage`；元件原生 Description 也會同步。
- 缺 canonicalId、family、功能說明或仍有結構錯誤的 Family 會被阻擋，避免把不完整或重複資產誤升級為正式資產。
- 核准後使用記憶體索引即時重算待處理原因，不會觸發全檔重掃；Theme／裝置待確認等其他問題仍會正確保留。

## 1.1.18 — 2026-09-16（增量套用與待處理即時刷新）

- 「套用整理」改為增量模式：只重整本批實際移入的 Family，不再掃描、攤平或重新排版目的 Page 上所有既有 Family。
- 本批 Family 會放到既有內容下方的安全區域；完整舊結構修復與全頁重排仍保留在使用者主動執行的「重新排版」功能。
- 套用後的功能地圖更新改為預設關閉；大型批次、資產超過 250 筆或規模未知時即使勾選也會自動延後，避免緊接著全檔重掃。
- Family AI 使用資格更新改用記憶體中的索引即時重算，不再為一次下拉選擇重掃全檔。
- 資產總覽新增待處理原因統計，明確說明「待處理」是仍有任一治理問題的資產數；標記 AI 使用資格後，若仍是 candidate、缺功能說明或位於 Intake，數量會合理保留。

## 1.1.17 — 2026-09-16（Family AI 使用資格、五檔總索引與快速功能地圖）

- 新增 Family 層級 AI 使用資格：`allowed`（正式可用）、`reference-only`（只供理解與比對）、`blocked`（禁止使用），可單一 Family 套用，也可對目前搜尋／篩選到的所有 Family 一次批次標記。
- AI 使用資格同步寫入每個 variant 的 pluginData、元件原生 Description、人工功能地圖、Markdown 智庫與 `hub-manifest.json`；未標記者會進入待處理佇列。
- 新增每檔索引身份：檔案代號、角色、顯示名稱與收錄範圍；新版 manifest 會帶入檔案名稱、fileKey 與檔案身份。
- 新增五檔跨檔總索引：一次匯入 Core + Reference Screens 01–04 的五份 manifest，搜尋結果直接顯示實際所在檔案並可開啟代表節點。
- 新增跨檔重整規劃：依 component/core 與模組主要歸屬建議唯一主檔，列出應搬移或在核對後移除的跨檔重複 Family，輸出 JSON + Markdown 安全操作計畫。
- 功能地圖更新改為優先沿用最近一次全檔掃描快取，避免連續做兩次完整 Page walk；另保留「重新掃描後更新」給外部手動修改後使用，掃描過程顯示 Page 進度。

## 1.1.16 — 2026-09-16（人工閱覽功能地圖與資產治理佇列）

- 將資產總覽改為「模組 → canonical family → variants」三層功能地圖，family 首層直接顯示功能用途、裝置／Theme／State 覆蓋、所在 Page 與 variant 數量。
- 新增「待處理佇列」，自動集中缺功能說明、unknown 裝置／Theme、candidate、仍在 Intake、重複 canonicalId／Variant、已標記 DUP／skip 等項目。
- 新增 Device、Theme 篩選及 family 層級的「定位代表畫面」；既有 node ID 搜尋、逐筆定位、改 canonicalId、補功能說明皆保留。
- 將 Guide 的技術樹狀清單改成人工閱覽功能地圖：不再逐筆顯示 node ID；每個 family 顯示覆蓋摘要與治理狀態，並提供 Figma 原生 NODE hyperlink「↗ 開啟代表畫面」。
- 功能地圖仍維持單一 Text node，避免在接近記憶體上限的 Hub 檔案中建立數百個卡片圖層。

## 1.1.15 — 2026-09-15（Intake 副本自動處理、node ID 定位與本檔功能樹）

- 修正 GPT 的 `duplicate`／`skip` action 在 Migration Pack metadata 中遺失，造成 Intake 無法自動辨識已知副本的問題；新版會保留 action，並預設取消勾選。
- Intake 每一列新增 node ID、定位與排除；搜尋可直接比對名稱、canonicalId、family、State、action、differenceType 與 node ID。
- 重複 variant tuple 改為結構化衝突卡片，可逐筆定位／排除，或使用「衝突組保留第一筆」批次排除，不必人工從錯誤文字抄 node ID。
- 新增受限的副本刪除：只允許刪除仍在 `06_待整理 / Intake` 且以 `[DUP]` 標記，或原始 Review 明確為 `duplicate` 的節點；操作前需再次確認，正常資產會被控制器拒絕。
- 資產總覽支援以 node ID 搜尋、顯示 node ID，以及不先掃描清單就直接依 node ID 定位。
- 新增本檔功能樹狀目錄：在 `00_說明 / Guide` 以單一文字 Section 維護 Page → 模組 → family → variant 索引，含裝置、Theme、State、canonicalId 與 node ID；不複製畫面且重複更新不會建立第二份。
- 「套用整理」後預設自動更新功能目錄；記憶體偏高時可在設定關閉，改用資產總覽的手動更新與 Markdown 下載。
- 新增 duplicate metadata、安全刪除判斷、結構化衝突與功能樹輸出的自動測試。

## 1.1.14 — 2026-09-14（自由縮放、Responsive UI 與低負載分檔規劃）

- 新增右下角拖曳縮放與精簡／舒適／寬版快速尺寸；視窗限制在安全尺寸並保存，下次開啟自動還原。
- UI 加入窄版與寬版 responsive 規則：頁籤可捲動、設定與摘要自動切換欄數、variant 操作可換行、長 canonicalId 不再撐破視窗。
- 資產總覽新增「掃描目前 Page」，記憶體偏高時不必載入全檔 Page；原「掃描全部資產」保留並加上負載說明。
- 新增低負載 Hub 分檔規劃，只讀 `05_代表畫面 / Reference Screens`，依估算負載平衡分成 2–8 檔，並保證同一 `canonicalFamilyId` 不跨檔。
- 分檔計畫輸出 `hub-split-plan.json` 與 `hub-split-plan.md`，包含每檔建議名稱、family、canonicalId、來源 nodeId 與估算負載。
- 每個 shard 可一鍵選取該檔應複製的頂層功能 Section；若同一外框混入其他 family，會阻擋並要求先重新排版，避免跨檔污染。
- 新增分檔後核對：在新檔貼入同一份計畫並選擇 shard，可檢查缺少、多出及重複 canonicalId；核對通過前明確禁止刪除原檔內容。

## 1.1.13 — 2026-09-10（掃描批次識別、完整性驗證與分批 AI Review）

- 每次掃描新增穩定的 `scanId` 與 `inventoryDigest`，GPT 回傳會攜帶相同 `reviewContext`；貼錯另一份資料包時改成一筆清楚的「掃描批次不符」，不再洗出數十筆 nodeId 不存在。
- 驗證改為逐筆核對 AI-facing inventory 的完整集合。Screens 與 Components 即使判定為 `skip` 也必須回傳；只處理縮圖、回傳被截斷或漏掉無縮圖項目時，插件會直接顯示缺少數量與 nodeId 範例。
- 完整性未通過時不再推斷缺少 Dark；只有完整 Review 且同 family 已明確同時出現 Light/Dark 分流，才檢查各裝置是否缺少 Dark variant。
- 大量掃描會依既有語意群組輸出可獨立下載的 AI Review 批次（預設每批 30 筆，可設定 10–50）。每批都包含專用 JSON、MD、Prompt 與相符縮圖；逐批貼回後會保存進度，全部完成再依原 inventory 順序自動合併與總驗證。
- 批次生成加入漏網保護：任何未被語意群組收錄的 Screen/Component 仍會落入 `ungrouped` 批次，不會因分組提示而消失。
- nodeId 存在性改為並行讀取，降低大型 Review 貼回後逐筆等待的時間；`generator.version`、視窗與 manifest 統一為 v1.1.13。
- GPT 指令明確區分「縮圖是證據」與「JSON/MD 是完整審查範圍」，並要求輸出前核對 screens/components 的精確筆數。

## 1.1.12 — 2026-09-10（完整保留 GPT 自訂 State、套用前即時驗證）

- 修正整理預覽的 State 固定下拉選單會把 `add-price-expanded`、`add-success-modal-open`、`empty-search`、`price-range-filtered` 等合法自訂值悄悄改回 `default`，導致原本正確的 GPT 結果在按下「套用整理」後才大量撞 tuple 的問題。
- State 改為保留原始值的可編輯欄位並提供常用值建議；空白才正規化為 `default`，不再限制 GPT 只能使用少數固定狀態。
- Intake 掃描完成後立即執行與正式套用相同的 preflight；family／viewport／theme／state 或 canonicalId 有衝突時，直接在整理預覽顯示並停用「套用整理」，修改欄位後會即時重驗。
- 重複 tuple 錯誤改成每組只顯示一筆，並列出所有衝突項目的名稱與 nodeId，不再用同一句錯誤洗滿整個視窗。

## 1.1.11 — 2026-09-10（代表畫面固定矩陣、元件內容適配排版）

- 保留 v1.1.10 在 `05_代表畫面 / Reference Screens` 的固定 Light／Dark × Desktop／Tablet／Mobile 閱讀矩陣。
- 修正元件頁也被套用螢幕級固定欄寬，造成 viewport/theme 為 unknown 的小元件被推到第四欄、左側留下數千像素空白的問題。
- 純元件 family 改用緊湊矩陣：只建立實際存在的 Theme／Device 列欄，同時維持 Desktop → Tablet → Mobile → Unknown 與 Light → Dark → Adaptive → Unknown 的穩定順序。
- 元件的小分組 Section 與外層功能 Section 依元件實際渲染尺寸、padding 與狀態數量重新計算寬高；不影響 canonicalId、canonicalFamilyId、Theme、Device、State 或 MD/manifest 資料。

## 1.1.10 — 2026-09-10（大型索引分段排版、Theme × Device 矩陣與溢出範圍修正）

- 大型 Hub 的空外框清理不再遞迴掃描每張 screen/component 的內部設計樹；成本改為只跟插件管理的 Page／function／variant wrapper 數量成長，避免內容越多越容易卡住或觸發 Figma 的 plugin error。
- 重新排版改為逐 Page、每 4 個功能區主動讓出執行時間並回報進度；單一 Page 失敗不會中止其餘 Page，完成後會列出未完成 Page 與原因。
- 取消重新排版完成時一次選取整張 Page 全部 Section；大型 Page 改為只定位第一個功能。「顯示全部」也只以最多 4 個邊界 Section 計算可視範圍，降低 Figma viewport 計算負擔。
- 永久索引改為固定 `功能大 Section → Theme × Device 小 Section → State 畫面`。Light、Dark 分列；Desktop、Tablet、Mobile 分欄；輸入順序或缺少某個 variant 都不再使 Tablet 忽左忽右。
- 每個小 Section 依 State 固定排序，並完整保留 canonicalId、canonicalFamilyId、Theme、Device、State 與功能說明；小 Section 本身只作為可讀 wrapper，不會被 MD/manifest 當成新資產。
- 排版會讀取節點的 `absoluteRenderBounds` 與 `absoluteBoundingBox`，把 Ignore Auto Layout／absolute positioning 所造成的可見溢出納入位置與 Section 尺寸，不修改原畫面內部 Auto Layout 設定。
- 搬動既有資產時先嘗試直接 reparent，只有 Figma 因未載入字型拒絕時才掃描文字與載入字型，減少大量重複的字型樹遍歷。

## 1.1.9 — 2026-09-10（扁平功能索引、尺寸感知平衡 Grid 與功能定位）

- 依真實 Hub 截圖修正 v1.1.8 的三層巢狀排版：移除永久索引上的巨大模組外框，改為 `Page → canonicalFamilyId 功能 Section → 實際資產`。moduleZh/moduleEn 仍完整保存在 metadata、MD 與 manifest，不影響分類與 AI/MCP 查找。
- 同一家族的畫面改成依 Device → Theme → State 排序、每列最多 8 個的橫向瀏覽帶，不再把同裝置的多個 State 全部向下疊成超長欄。
- Page 的 Auto Grid 不再依固定 9000px 寬度換行；現在會讀取每個功能 Section 的實際寬高，在 1–12 欄候選中選出最接近寬螢幕比例的配置。功能增加時會同時向右與向下擴展，不再永遠只往下。
- 「重新排版所有 Hub Page」可把 v1.1.8 的 `模組 → 功能` 巢狀結構自動攤平，合併同 family 的重複功能 Section，保留所有資產 canonicalId、來源與分類 metadata。
- 新增「顯示全部／上一個功能／下一個功能／最後一個功能」導航；即使 Page 很大，也可直接選取並縮放到功能區，不需要靠滾輪追到畫布邊界。
- 清理兩類空外框：插件產生且已搬空的 pack/module/function wrapper，以及被舊版誤寫成 screen/component、但本身為空 SECTION 的 Hub 副本。原始來源設計稿不會被修改。
- 「套用整理」完成後直接定位到本批最後加入的功能區，新增畫面不再出現在使用者看不到的遠端座標。

## 1.1.8 — 2026-09-10（永久功能分層、舊索引修復與畫布自動定位）

- 修正 Migration Pack 內的功能 Section 沒有 wrapper metadata，貼到 Intake 後被誤當成一張巨大產品畫面的問題。新版會把 `function-section`／`component-group` 明確標成容器；舊版 Pack 也會依「直接位於 migration-pack 內」自動辨識，不必重新掃描來源或重跑 GPT。
- 正式 Hub 改為「Page → 模組 Section → canonical family Section → 畫面／元件」三層結構；新增資產不再全部平鋪到同一模組裡一路向下增加。
- 「重新排版」會把既有模組內的資產依 `canonicalFamilyId` 建立功能家族 Section，再以二維 Grid 排列；資產本身的 canonicalId、Theme、State、來源映射與所在 Page 都不變。
- 自動修復舊版曾把整個功能外框寫成 screen 的錯誤結構：以內部已標記資產為準，把外框改回 function wrapper，避免 MD 同時索引外框與內部真實畫面。
- 重新排版結束後自動選取並縮放至目前 Page 的所有頂層群組，避免舊座標太遠時無法靠滾輪回到內容。
- 「套用整理」後只清除已完全沒有任何內容的插件 Pack／功能外框；仍含未勾選或待確認資產的 Pack 完整保留，避免 Intake 累積巨大空 Section。
- Intake 仍保留明確人工閘門：重新排版不會擅自把尚未「套用整理」的 Pack 移往正式資產頁。

## 1.1.7 — 2026-09-09（GPT variant tuple 輸出前自檢）

- GPT Prompt 新增強制自檢：所有 keep/variant 的 `canonicalFamilyId|viewport|theme|state` 組合必須唯一，不能把衝突留到貼回插件才發現。
- 同一 Theme／裝置有兩張不同 composition 或高度的畫面時，要求先讀 preview，將篩選器展開／收合標成 `expanded`／`collapsed`，彈窗狀態標成 `modal-open`；真的相同才標 `duplicate`。
- 插件的 tuple 重複錯誤加入可直接操作的修正提示，不再只列 nodeId。

## 1.1.6 — 2026-09-09（資產總覽直接補寫功能說明）

- 資產總覽每筆已標記資產新增「補功能說明／編輯說明」，不用把舊資產搬回 Intake 重跑。
- 同一功能有多個 RWD／Theme／State variants 時，可選擇一次套用到相同 canonicalFamilyId 的整組資產。
- 儲存後直接更新該節點的 `functionSummary` plugin metadata，重新匯出智庫時會同步到 MD、`hub-manifest.json` 與 `review-queue.md`。
- Component／Component Set 若使用插件標準 Description，會同步更新 Figma 原生 Description，讓 Assets、Dev Mode 與 MCP 都能讀到新說明。
- 若元件已有非本插件格式的手寫 Description，保留原文並追加可供 MCP 讀取的插件管理區塊；再次編輯只更新該區塊，不會重複追加。

## 1.1.5 — 2026-09-09（大型掃描語意取樣與真實元件使用量）

- 縮圖不再直接取前 N 張，改以語意家族、composition/state、viewport、Theme 的多樣性分配額度；後段的結果、錯誤與彈窗狀態不會再被前段 default 畫面全部擠掉。
- Inventory 新增 `previewSelectionReason` 與 `summary.previewCoverage`，UI/MD 會顯示語意群組及結構狀態覆蓋率與未附縮圖數量。
- Component 使用量改由 Figma `getInstancesAsync()` 與 `INSTANCE → COMPONENT variant → COMPONENT_SET` 關係統計，不再只比對名稱。
- 新增巢狀元件相依傳遞：若父 Component Set 被正式畫面使用，父元件內依賴的子元件也會得到對應的 screen/viewport/theme 使用證據。
- Inventory/MD 新增 `usageCountMethod` 與 `usageEvidence`，包含直接 Instance、巢狀依賴、使用畫面、裝置、Theme 與相依元件數。
- `PC`／`Tablet`／`Mobile` 等通用 Frame 名稱改以最近的功能父層路徑建立 `semanticGroupKey`；實測 107 Screens 的案例由 105 個 review batches 降為 8 個語意批次。
- GPT Prompt 明確要求先在 `reviewBatches` 內比較 RWD/Theme/state，並優先採信 Figma 結構型元件使用證據。

## 1.1.4 — 2026-09-09（人工確認定位工作流）

- 「整理預覽」新增「只看需確認／顯示全部」，不用在大量畫面與元件中人工搜尋警告列。
- 每筆顯示其 `screens[n]`／`components[n]` 索引與 nodeId，方便和 GPT JSON 一一核對。
- 每筆新增「定位原始節點」，直接選取並縮放到來源 Figma 節點，再決定是否納入 Migration Pack。

## 1.1.3 — 2026-09-09（深層原子畫面擷取與警告去噪）

- 裝置 Section 位於大型功能 Section 深層時，會擷取其下每一張完整 Frame，不再只掃到 Light/Dark PC/Mobile 的拼貼外框。
- 一旦進入完整畫面 Frame，內部 Header、Table、Card 等 Frame 不會被當成另一張產品畫面。
- `skip`、supporting-artifact、container 的 unknown Theme 不再顯示不可操作的警告。
- 人工確認警告只針對可能進入 Migration Pack 的正式畫面；元件改為顯示合併數量並預設不勾選。

## 1.1.2 — 2026-09-09（版本識別與縮圖診斷）

- 插件視窗與 Figma Development Plugin 名稱明確顯示 v1.1.2，避免同名舊插件被誤啟動。
- AI Inventory 新增 `generator.version`，只看 JSON 就能確認實際產生版本。
- 掃描摘要顯示產生器版本。
- PNG 匯出失敗不再靜默略過；摘要會列出失敗數量、成功數量與前幾筆原因。

## 1.1.1 — 2026-09-08（AI Review 契約與相容修正）

- 修正 GPT 將多裝置展示稿輸出為 `multi-device` 時被整份 Review 阻擋；現在正規化為 `unknown`，並由 skip/supporting role 保持不遷移。
- 修正 GPT 自創 `state-showcase`、`screen-fragment`、`component-showcase`、`modal-content-showcase` 等 role 時，過去會被默默轉成 product-screen 的問題；現在安全歸為 supporting-artifact。
- 修正 v1.1.0 Prompt 的 component 範例漏列 confidence/evidence/needsHumanReview、但驗證器又強制要求的契約矛盾。
- 已有 v1.1.0 Review 若缺 component evidence，會用非空分類 reason 建立相容證據，不必重新呼叫 AI；skip 元件不再被 evidence 擋下。
- Prompt 新增輸出前自我檢查，明確禁止 multi-device 與自創 role enum。

## 1.1.0 — 2026-09-08（大量掃描去噪、全域 identity、視覺 Review 與來源對帳）

- Inventory 升級為 schema v2：完整保留 raw screens/components，同時輸出 AI-facing screens、containers、supportingArtifacts；User Flow／Story、規格與元件展示不再預設當產品畫面。
- Component Set 子 Variant 在 AI-facing inventory 折疊為一筆 Set 摘要，raw 仍完整保留，降低大型掃描雜訊。
- Theme、Viewport、Page Type 改為祖先感知且最近明確標籤優先；修正 `Tablet` 被 `table` 子字串誤判為 List，以及小元件因寬度被誤判成 Mobile。
- AI Review Package 可附 480px 畫面縮圖，預設最多 36 張，可在設定關閉或調整 0–80。
- Review schema v2 新增 role、canonicalFamilyId、functionId、theme、pageType、confidence、evidence、needsHumanReview；舊 v1 Review 可自動補欄並顯示警告。
- Migration Pack 在分批前先為完整選取建立一次 global identity plan。canonicalId 由 family + viewport + theme + state 穩定產生，不再受每批筆數與順序影響，修正 Dark Tablet/Mobile 落到後段批次時撞用其他 family id 的系統性問題。
- metadata 升級 v2，新增 variantKey、role、明確 theme、sourceRef、confidence/evidence/reviewStatus；Intake 預覽可直接修正 family、裝置、Theme、State。
- 新增來源 ↔ Hub 對帳：比較最近一次 Review 與 Hub 實際資產，檢查漏搬、重複來源映射、canonical/family/device/theme/state/pageType/function/component mapping。
- 智庫新增 `hub-manifest.json` 與 `review-queue.md`；`pattern-index.md` 修正為只收 component，不再混入 screen。
- Missing Dark 規則只在 family 已明確同時出現 light 與 dark 分流後觸發，light-only、variables、unknown 不會誤報。
- 新增上述推論、去噪、identity、manifest、對帳與 missing-dark 規則的回歸測試。

## 1.0.21 — 2026-09-08（改成「功能群組 + 二維 Grid 排版」，修正 1.0.19 把「越整理越下面」換成「越整理越右邊」的問題）

- **背景**：使用者切到 1.0.19 的橫向排版後回報，問題並沒有真正解決，只是換了個方向——現在整批畫面會一路無限往右延伸，Page 寬度過大，Figma 必須縮到 2% 才看得到全貌，底部橫向 scrollbar 很難操作，不利於人工瀏覽，也不利於之後作為 AI／Figma MCP 的畫面索引。使用者提供了一份完整的排版需求規格，要求把「單一直線橫排」改成「功能群組 + 二維 Grid 排版」。
- **真正原因**：1.0.19 新增的橫向模式（`layoutChildrenHorizontal`／`layoutHubPageHorizontal`）只在「欄高」這一個軸向設了上限，完全沒有限制「總共會展開幾欄」——一個模組裡的畫面越多，就會開出越多欄，等於把「無限往下」原封不動換成「無限往右」，本質上是同一種只綁住單一軸向的排法。更根本的問題是 `createMigrationPack()` 一直以來都是先依「裝置」分組（`Screens / Desktop`／`Tablet`／`Mobile`／`States`／`Components` 五個桶），同一個功能的 Desktop／Tablet／Mobile 版面會被拆到不同的桶裡，桶內動輒塞進幾十個完整尺寸的後台畫面——不管排版演算法本身抓哪個軸向當上限，只要餵進去的分組本身就大到不合理，那個軸向遲早會被撐爆。
- **改成「以功能為主要群組」**：`createMigrationPack()` 現在改用 GPT Review 本來就有的 `canonicalNodeId`（代表畫面與其 RWD／State 變體的分組欄位）把畫面依「功能」分組——例如 `event-management-list-desktop`／`-tablet`／`-mobile` 現在會被視為同一個功能「Event Management List」，而不是三個各自獨立、分散在不同桶裡的項目。每個功能各自建立一個 Section，Section 名稱依代表畫面目前的 Figma 圖層名稱自動去除裝置／狀態字尾後產生（新增 `groupScreensByFunction`／`deriveFunctionLabel`／`functionGroupLabel`）；不再產生舊版「Screens / Desktop」等依裝置分類的桶。
- **Section 內部：Desktop → Tablet → Mobile 橫排，State 由上而下**：新增 `layoutFunctionSection()`，同一個功能 Section 內，依裝置排序（Desktop → Tablet → Mobile → 其他 → 未分類）橫向排成一欄一欄；同一個裝置有多個 State 時，再依 State 排序（Default → Empty → Loading → Error → Disabled → 其他）由上往下疊在該裝置那一欄裡。排序讀的是每個畫面自己的 metadata，不受複製／搬移時的原始順序影響，確保每次執行結果都一致、可重現。
- **功能之間：真正的二維 Grid，兩個軸向都有上限**：新增通用排版原語 `arrangeGrid()`，取代原本只綁單一軸向的 `layoutChildrenHorizontal`／`layoutHubPageHorizontal`——可依「每列最多群組數」或「最大列寬」其中一種方式換行，兩者都不設時預設完全不換行（即下面會提到的「Horizontal」legacy 模式）。功能 Section 之間、以及 Hub 頁面上各個模組 Section 之間，現在統一改用這個原語排成真正的網格：超過上限就自動換到下一列，而不是繼續往同一個方向無限延伸。
- **新增「排版方式」（Layout Mode）設定，取代原本的「橫向／縱向」二選一**：「設定」頁改成 4 個選項：
  - **Grid（推薦，預設）**：功能群組以二維方式排列，自動換行，兩個軸向都有上限。
  - **Vertical**：一個功能一列，從上到下排列，適合功能較少但單一功能畫面很多的情況。
  - **Horizontal**：保留 1.0.19 之前那種單一橫列排法，僅供偏好舊排法的人明確選用，不再是預設。
  - **原始位置**：只整理命名／分類，完全不重新排列位置。
  - 另外新增「Grid：每列最多群組」／「Grid：最大列寬」兩個可選設定，留白或填 Auto（推薦）時插件會依 Section 實際寬度自行決定換行時機；同時填寫時「每列最多群組」優先。
- **`applyOrganization()`／`relayoutHub()` 一併改用新設定**：模組 Section 內部、以及 Hub 頁面上各個模組 Section 之間的排列，都改讀新的 `layoutMode`／Grid 設定，取代原本的 `hubLayoutDirection`；`relayoutHub()` 的「原始位置」模式會完全跳過重新計算座標，符合「只整理命名／分類、不搬動任何東西」的語意。
- **不影響既有的非破壞性設計**：畫面/元件的搬移方式（選取來源 → 複製 → 整理 → 產生新的整理區）完全沒有變動，原始設計稿、Component、Instance、Prototype connection 一律不會被搬移或修改；canonicalId／canonicalFamilyId 的消歧義邏輯（1.0.17／1.0.18 已修好的部分）也完全沒有變動，只是這次額外拿它們的 `canonicalNodeId` 來決定要建立哪些功能 Section。
- 新增測試：`groupScreensByFunction` 依 `canonicalNodeId` 正確分組；`deriveFunctionLabel`／`functionGroupLabel` 能從圖層名稱正確去除裝置/狀態字尾、推導出可讀的功能名稱；`layoutFunctionSection` 依 Desktop → Tablet → Mobile、State 由上而下正確排序（且不受插入順序影響）；`arrangeGrid`／`resolveGridLimits`／`arrangeSectionsByLayoutMode` 正確依「每列最多群組」或「最大列寬」換行，'vertical' 模式一列一個群組，'original' 完全不搬動座標；端對端驗證 `createMigrationPack` 真的依功能分組（而不是依裝置分桶）、同一功能內 Desktop 排在 Tablet 左邊；`applyOrganization`／`relayoutHub` 預設 Grid 模式下，不寬的畫面會排在同一列而不是各自換欄無限往右延伸；並用「先移除/改壞新邏輯、確認測試真的會抓到退回舊行為（無限往右延伸／依裝置分桶）、再還原」的方式驗證了這些測試有效。

## 1.0.20 — 2026-09-08（新增「重新排版」，讓先前已經整理過的舊資料也能套用新的橫向排版，不用重新掃描/搬移）

- **背景**：1.0.19 把「套用整理」的預設排版改成橫向，但那只影響「之後」新搬進 Hub 的內容——使用者先前已經整理好、還停留在舊版垂直排法的畫面/元件，並不會自動變成橫向，使用者問「那我原本索引的那些 還能重新自動編排嗎」。
- **新增「重新排版」**：Design Hub 分頁新增一張卡片，提供「重新排版目前 Page」與「重新排版所有 Hub Page」兩顆按鈕。這個動作只重新計算已經在 Hub 裡的畫面/元件的版面座標（依「設定」頁目前的排版方向，預設橫向）——**不會搬移到別的 Page、不會改變任何分組、canonicalId 或其他 metadata**，純粹是把舊資料套用新排法，不需要重新掃描、不需要重新跑 GPT Review、也不會動到內部 UI。
  - 「重新排版目前 Page」只處理目前打開的那一頁。
  - 「重新排版所有 Hub Page」會走過 01～07、99 這些真正放資產／待整理項目的 Page（00_說明 / Guide 一律排除，因為那是固定的說明文件，不是遷移進來的資產）。
  - 還沒經過「套用整理」、仍原封不動待在某個 Page 上的 Migration Pack（📦 開頭的 Section），不會被這個動作動到——它自己內部 5 個分組的排版是特意設計的，要等「套用整理」把裡面的畫面/元件真正搬進模組 Section 之後，才會被「重新排版」認得並套用新排法。
- 新增測試：對已經存在、舊版垂直排法留下的模組 Section 執行「重新排版」，畫面確實會依目前設定重新分欄；還沒套用整理的 Migration Pack 內容不會被動到；scope 為 `all` 時會排除 Guide、只處理真正的資產/Intake Page，scope 為 `page` 時只處理目前頁面；切回「縱向」設定時，重新排版也會照舊依寬度排列，而不是無條件用橫向（並用「先移除防護/排除邏輯，確認測試真的會抓到退回舊行為，再還原」的方式驗證這些測試有效）。

## 1.0.19 — 2026-09-08（「套用整理」新增橫向排版，避免 Hub 頁面無限往下延伸；並釐清功能分組本來就是全自動的）

- **背景**：使用者反映「套用整理」後設計稿會一直越排越下面，Figma 介面已經滑不到那麼下面，並問能否自動橫向編排、且完全不用手動輸入就能依功能分組。
- **原因**：`layoutChildren()`（排一個模組 Section 內部的畫面/元件）與 `layoutHubPage()`（排 Hub 頁面上的各個模組 Section）先前都只會依「寬度」換行——超出寬度上限就換到下一列（往下）。一個模組裡真的塞進幾十個完整後台畫面時，每列往往只擠得下 1～2 個就得換行，等於整批東西幾乎是排成一路往下的單一長條；Hub 頁面層級也一樣，只要任何一個模組 Section 本身寬度就已經接近或超過換行上限，後面每個模組 Section 一樣只能往下疊，不會真的往右分欄。
- **新增橫向排版（預設開啟）**：`layoutChildren()` 與 `layoutHubPage()` 都新增了「依高度換欄」的排列方式——同一欄的內容由上往下排到接近高度上限後，換到新的一欄（往右），而不是無限往下延伸。「套用整理」預設就是這個橫向模式，完全自動、不需要碰任何設定就會生效；「設定」頁新增「套用整理排版方向」下拉選單，可以切回原本的縱向（由上往下）排法，給習慣往下捲動的人使用。
- **釐清「依功能分組需要手動輸入」的疑慮**：目前功能分組其實已經是全自動的——每個畫面/元件搬進 Hub 時帶的模組名稱（moduleZh／moduleEn，來自 GPT Review 給的 `feature.moduleZh/moduleEn`）會自動決定它被歸進哪一個模組 Section，「整理預覽與命名映射」畫面上那些可編輯欄位是給需要微調時用的，不是必填——即使完全不去點任何欄位，直接按「套用整理」，分組一樣會依照掃描到的模組名稱自動完成。
- 新增測試：`layoutChildren(direction: 'horizontal')` 在同一欄的高度超過上限時，會換到新的一欄（x 改變、y 從頂部重新開始），而不是無限往下；省略 `direction` 時的排法必須與改動前完全一致（既有的依寬度換行測試全部維持不變）；`applyOrganization` 在沒有指定任何排版設定時，預設就會用橫向模式排列同一個模組內的多個高畫面，確認它們會分散到不同的欄，而不是全部疊在同一欄一路往下（並用「先停用橫向分支、確認測試真的會抓到退回舊行為、再還原」的方式驗證這個測試有效）。

## 1.0.18 — 2026-09-08（「資產總覽」新增「改 canonicalId」，就地解決重複 canonicalId 警告，不用刪除任何一邊）

- **背景**：使用者用「資產總覽」的「掃描全部資產」發現「發現 1 個重複 canonicalId：event-type-badge」的警告，但兩個撞名的資產其實功能、內容完全不同，使用者想兩個都保留，不知道除了刪除其中一個之外該怎麼處理。
- **原因**：重複 canonicalId 幾乎都不是「真的複製了兩份同一個東西」，而是兩個各自獨立掃描/整理進 Hub 的資產，名稱剛好轉成同一個 kebab-case id（例如中文名稱不同但都被簡化成很類似的英文 slug）。在此之前，插件完全沒有「幫某個已經搬進 Hub 的資產重新命名 canonicalId」的功能——只能定位到節點、複製 id，逼得使用者要嘛手動用其他方式修改，要嘛真的以為只能刪掉一個。
- **新增「改 canonicalId」**：「資產總覽」清單裡每一筆資產旁邊新增「改 canonicalId」按鈕（重複的那幾筆會特別標示「與其他資產重複」）。點下去可以直接把其中一筆改成不同的 id，**不會搬移、也不會刪除任何節點**——原地重新標記而已，兩個資產都完整保留、只是各自有了獨立的 canonicalId。同步更新的部分：
  - pluginData 裡的 canonicalId／canonicalFamilyId（family id 原本就等於自己的 canonicalId 時才會跟著換，如果這個節點其實是某組 variants 家族裡的一員，family id 維持不變，只換自己的 id）。
  - Figma 原生的圖層名稱前綴 `[canonicalId] ...`（如果原本就有這個前綴的話）。
  - 元件的原生 Description 前綴（僅在目前的 Description 看起來就是這個插件自己寫的時候才會覆寫，避免動到手動編輯過的內容）。
  - 改完後會自動重新掃描資產總覽，重複警告會立刻消失，不用再手動按一次「掃描全部資產」。
- 新增測試：兩個功能不同但共用同一個 canonicalId 的元件，改掉其中一個之後兩個節點都還在原地、重複警告消失，圖層名稱與 Description 前綴都同步更新；本來就是某個 variants 家族一員的節點改名時，family id 不會被誤動（並用「先改壞邏輯、確認測試真的會抓到、再還原」的方式驗證）；對從未標記過 canonicalId 的一般節點呼叫這個功能會直接報錯，而不是靜默寫入奇怪的資料。

## 1.0.17 — 2026-09-08（新增「自動分批建立 Migration Pack」，並記住哪些項目已經建立過）

- **背景**：1.0.16 加了「勾選超過 30 個會提醒分批」，但實際分批仍要使用者自己手動勾選一部分、按建立、再回來改勾選、再按建立——遇到 60 個項目時使用者反映「一個個檢查很麻煩，會忘記已經建立哪些過」。
- **新增「已建立」記錄**：每次「建立 Migration Pack」成功複製的項目，插件現在會把它的 nodeId 記在這個檔案裡（依 `feature.canonicalId` 分開記錄，plugin 關掉重開也不會消失）。「整理預覽」清單裡已經建立過的項目會顯示「✅ 已建立過」並自動變淡、預設不勾選；「套用建議勾選」「全選」也都會自動跳過已建立過的項目，只挑還沒建立的——這樣即使忘記上次做到哪，重新整批勾選也不會建立出重複的畫面/元件。真的需要重建某一項時，仍可手動勾選該列。想整個重來的話，「整理預覽」列表上方新增「清除已建立記錄」按鈕可以重設這個功能的記錄。
- **新增「自動分批建立」**：整理預覽下方新增一個獨立的「自動分批建立（自動略過已建立過的項目）」按鈕，旁邊可設定「每批」筆數（預設 25）。按下後插件會把目前勾選、且尚未建立過的項目，依設定的筆數自動切成多個 Migration Pack（每批各自一個 📦 Section，並標示「· 分批 1/3」這類序號），依序建立完成，不用再自己一批批手動勾選、按建立。原本的「建立 Migration Pack（僅勾選項目）」按鈕維持原樣，一次建立目前勾選的全部項目，適合項目數不多、想自己控制範圍的情況。
- 新增測試：`createMigrationPack` 會把成功複製的 nodeId 記入「已建立」記錄，並能被 `getPackedNodeIds`／`review-validation` 讀回；`createMigrationPackBatches` 會依每批筆數正確切成多批（例如 7 個項目、每批 3 個切成 3+3+1）、各自建立獨立的 Migration Pack Section 並標示批次序號；用同樣的完整勾選（模擬使用者忘記進度、整批重新勾選）再跑一次自動分批，全部項目都會被辨識為已建立過而略過、不會建立出任何新的重複 Section（並用「先移除略過邏輯、確認測試真的會重現重複建立、再還原」的方式驗證這個測試有效）。

## 1.0.16 — 2026-09-08（釐清大批次讓 Figma 當機的真正原因，並新增批次過大的提醒）

- **背景**：使用者反覆懷疑 1.0.14／1.0.15 有排版與「瘋狂複製」的 bug，並提供了一個縮小到 10 個 screen（單一功能「新增運動事件」）的實測結果，加上舊版 1.0.11 的原始碼供對照。實測結果：圖層結構完全正確（Screens / Desktop、Tablet、Mobile 分組各自對應正確的節點）、完成訊息「共複製 10 個節點」與勾選的 10 個項目完全吻合、選取整個 📦 Migration Pack 時的邊界框（2656 × 19784）也確實完整包住了所有畫面——**排版邏輯本身是正確的**，之前判讀成「Section 沒有包覆到畫面」其實是把使用者原本 Key Screens 頁面上大量既有畫面，誤認成了 Migration Pack 新建立的內容。
- **真正原因**：對照 1.0.11 的原始碼後確認，1.0.11 從未替搬移/複製的畫面預先載入字型，`appendChild()` 一旦遇到未載入的自訂字型就會直接拋出例外、且完全沒有 try/catch 包住——也就是說，只要一個大批次裡有任何一個畫面用到本機沒載入的字型，1.0.11 會在複製到一半時就整個中斷失敗，實際上從來沒有真正複製完一個像「87 個 screen」這麼大、這麼重（每個都是完整可捲動的後台表單，內部圖層與文字量都很大）的批次。1.0.12～1.0.15 陸續修好了字型預先載入與自動代換之後，插件現在真的能把一個超大批次**完整複製成功**——但這代表 Figma 的外掛沙盒需要同時在記憶體裡處理數十個完整、深層的大型畫面複製品，這件事本身就非常吃記憶體。舊版本「看起來沒問題」，其實是因為它從未真正撐到那一步就先失敗了；不是舊版本比較穩，而是新版本現在才真的把整個重活做完，而這個重活對非常大的批次來說，本來就有機會讓 Figma 的外掛沙盒吃緊到當機，且 Figma 對外掛記憶體超限目前不一定會跳出任何錯誤訊息。
- **新增「批次過大」提醒**：在「整理預覽」畫面即時顯示目前勾選的項目數，勾選超過 30 個時顯示提醒，建議依功能分批（例如比照這次「新增運動事件」單一功能、10 個節點的成功案例）分次建立 Migration Pack，而不是一次全選 87 個橫跨多個功能的畫面。這只是提醒、不會擋下操作——因為插件無法預先知道使用者畫面本身有多「重」，只能提醒使用者留意數量與畫面複雜度。
- **建議的實務作法**：比照「新增運動事件」這次的驗證方式，一次 GPT Review 只涵蓋一個功能模組（10～20 個 screen 上下），分次執行「建立 Migration Pack」→ 複製貼到 Intake → 下一個功能，而不是把整個後台一次送進同一批 GPT Review。

## 1.0.15 — 2026-09-08（修正大批次排版在遇到一個異常節點時全部疊在一起的問題，並在「建立 Migration Pack」／「套用整理」加上進度顯示）

- **背景**：使用者開了自動代換設定後重試 1.0.14，情況有變好但仍回報「排版還是很亂，部分 Section 有畫面、部分沒有，Figma 依舊異常卡頓」。追查 `layoutChildren()`（負責把每個分組裡的畫面排成整齊網格）發現：只要**其中一個**畫面在 `.clone()` 剛完成的當下讀到的 `width`／`height` 不是可用的數字（`undefined`／`NaN`，例如某些節點型別或狀態下），排版計算用的座標累加器就會被 NaN 污染——一旦發生，**這個分組裡從這個節點之後的每一個畫面**都會被判斷式全部略過、疊在同一個座標上，而不是照原本設計排成一列一列。這正好解釋了使用者看到的「畫面像扇形一樣層層疊在一起」的畫面：不是完全沒有排版邏輯，而是被一個異常節點中斷在中途。
- **修正 `layoutChildren()`**：讀到不可用的寬高時，改用一個安全的預設尺寸繼續往下排，不會再讓單一異常節點拖垮整組排版；同一組內其餘正常的畫面（包含這個異常節點之後的）都能正常排列。
- **釐清「部分 Section 沒有畫面」**：Migration Pack 固定會建立 `Screens / Desktop`、`Screens / Tablet`、`Screens / Mobile`、`Screens / States`、`Components` 五個分組，但**只有真的被選取、且 viewport／state 對應到那個分組的項目才會被放進去**——如果這批 GPT 回覆裡完全沒有 `state≠default` 的項目，`Screens / States` 維持空白就是正常現象，不是搬移失敗。之後如果懷疑真的有項目「該出現卻沒出現」，可以對照「建立完成」訊息裡的複製節點數與略過數，是否等於你勾選的項目總數。
- **「建立 Migration Pack」與「套用整理」新增進度顯示**：兩者都可能要處理幾十個項目，處理期間現在會即時顯示「正在建立 Migration Pack… X/Y」／「正在套用整理… X/Y」，不會再讓下方狀態列整個過程都停在「就緒」、讓人誤以為卡死。大批次因為要逐一複製節點、檢查字型、寫入 metadata，需要的時間本來就會隨項目數增加，這個改動讓過程可視化，而不是讓處理時間消失。
- 新增測試：`layoutChildren` 在其中一個節點寬度不可用時，仍應把該節點與其後所有節點正確排開，而不是全部疊在同一個座標（並用「先移除修正、確認測試真的會重現使用者回報的疊圖現象、再還原」的方式驗證）。

## 1.0.14 — 2026-09-08（修正大批次「建立 Migration Pack」在缺字型時會留下未清理的複製品、且同一個缺失字型被重複嘗試載入的問題）

- **背景**：使用者在一個 38 個 screens／47 個 components 的大批次上按下「建立 Migration Pack」後，回報「整個 Figma 變很卡頓，新建立的 Section 內沒有內容，但 Figma 圖層一直更動」。追查後確認是同一批畫面共用了這台電腦沒有安裝的字型（與 1.0.12／1.0.13 處理的是同一類問題），疊加兩個既有問題才放大成「整包幾乎卡死、且完全看不到任何整理結果」：
  1. `createMigrationPack()` 對每個 screen／component 都是**先 `clone()` 出一份複製品，再檢查字型**——一旦字型真的載入不了、這個項目被略過，那份複製品從未被放進 Migration Pack，卻也從未被清除，就這樣**原封不動留在來源頁面上**、緊鄰著原始節點。當一批幾十個項目共用同一個缺失字型時，等於每一個都在來源頁留下一份沒有用途、也沒有任何 Hub 標記的「幽靈複製品」——這正是使用者看到「圖層一直更動、Section 卻是空的」的原因：東西其實有在被建立，只是建在錯的地方，而且沒人清掉。
  2. 每個 screen／component 各自獨立呼叫 `figma.loadFontAsync()` 檢查自己用到的字型，彼此之間完全沒有共享結果。當幾十個項目共用同一個真的缺失的字型時，同一個註定會失敗的字型會被反覆嘗試載入幾十次——這正是「整個 Figma 變很卡頓」的主因。
- **修正 1：`preloadFontsForSubtree()` 新增可選的共用快取參數**，同一次「建立 Migration Pack」或「套用整理」的整批操作內，每個不重複的字型（無論成功或真的載入失敗）只會實際呼叫一次 `figma.loadFontAsync()`，其餘項目直接沿用結果——大幅縮短大批次在字型有問題時的處理時間。單一呼叫（未提供快取時）行為不變。
- **修正 2：`createMigrationPack()` 略過缺字型項目時，會先 `remove()` 掉那份多餘的複製品**，不再留下未清理、沒有 Hub 標記的幽靈節點污染來源頁面。來源頁面上原本的畫面本身完全不受影響。
- **非破壞性設計沿用**：這兩個修正都只影響「還沒被放進 Migration Pack 就被判定失敗」的複製品與載入嘗試本身，不改變任何一個真正被搬移／複製成功的節點的行為，也完全不影響來源設計稿。
- 新增測試：`preloadFontsForSubtree` 傳入共用快取時，多個畫面共用同一個缺失或可載入的字型都只會呼叫一次 `loadFontAsync`；端對端重現使用者的大批次情境（4 個畫面、3 個共用同一個缺失字型），確認整批只嘗試載入一次該字型、成功的那 1 個畫面正常出現在 Migration Pack 裡、另外 3 個被略過的畫面**不會**在來源頁留下任何多餘的複製品，來源頁節點數與略過前完全一致。

## 1.0.13 — 2026-09-08（新增「找不到字型時自動代換」設定，處理真的沒安裝在這台電腦上的字型）

- **背景**：1.0.12 修好了「同一個字型只是這個插件執行階段還沒載入過」的情況，但使用者接著在一批 28 個項目的更大批次上，用同一個原因（`FONTSPRING DEMO - Sinter Black Regular`）再次遇到「未搬移」——這次是**同一台電腦上這個字型根本沒有安裝**（多半是原始設計者當初用的付費／試用字型，例如 Fontspring 的 Demo 字重，只裝在他自己的電腦上）。這種情況下無論重試幾次 `figma.loadFontAsync()` 都不可能成功，1.0.12 的預先載入邏輯只能誠實地把它列為「未搬移／略過」，無法再靠自動重試解決。
- 詢問使用者希望如何處理這種「真的缺字型」的情況後，選擇了**新增一個可自行開關的「找不到字型時自動代換」設定**，而非強制自動代換或永遠只能略過。
- **新增 `substituteMissingFontsInSubtree()`**：把子樹裡所有使用到「已確認載入失敗」字型的 TEXT 段落，用 `setRangeFontName()` 換成一個保證載入得到的系統字型（依序嘗試 PingFang TC／Noto Sans TC／Microsoft JhengHei／Inter，跟插件原本繪製說明文字用的候選字型一致）；只換掉真正缺字型的段落，其餘段落完全不動。
- **新增 `preloadFontsWithOptionalSubstitution()`** 整合預先載入與（可選的）自動代換：先照 1.0.12 的方式嘗試載入子樹用到的每個字型；全部成功就直接放行；有載入失敗的字型時，若設定關閉（預設），原樣回報 `stillMissing`，行為與 1.0.12 完全相同；若設定開啟，才進行代換並回報 `substituted`（哪些字型被換掉了），絕不悄悄處理。
- **「套用整理」（`applyOrganization`）**：改用上述整合函式。設定關閉時，略過原因訊息從 Figma 原始的英文錯誤訊息，改成更清楚的中文提示（說明可到「設定」開啟自動代換，或先在這台電腦安裝該字型）；設定開啟時，項目會正常搬移成功，並在完成通知與 `intake-summary` 裡額外列出「因原本使用的字型未安裝而自動代換」的項目與被換掉的字型名稱。
- **「建立 Migration Pack」（`createMigrationPack`）**：同樣改用整合函式，新增 `fontSkipped`／`fontSubstituted` 計數，並在完成通知裡一併顯示。
- **UI**：「設定」分頁新增「找不到字型時自動代換」勾選項，附完整說明（含**只影響已經搬進 Hub／Migration Pack 的副本，絕對不會動到來源設計稿**這點）；「套用整理」與「建立 Migration Pack」完成後的結果畫面，都會列出哪些項目、換成了哪些字型。
- **非破壞性設計**：這個功能利用了插件原本的架構保證安全——`applyOrganization` 搬移的節點一律是已經在 Intake 裡、與來源檔案分離的 Migration Pack 複製品；`createMigrationPack` 一律只複製（`clone`）來源節點、從不修改來源本身。因此自動代換無論如何都只會動到 Hub／Migration Pack 裡的副本文字，來源設計稿的原始 TEXT 節點永遠不受影響。
- 新增測試：`substituteMissingFontsInSubtree`（只代換確實載入失敗的字型、其餘字型不受影響）、`preloadFontsWithOptionalSubstitution`（無字型缺失時不動作／設定關閉時原樣回報 stillMissing 且不觸碰節點／設定開啟時正確代換並回報）、端對端重現使用者的情境（開啟設定後，真正缺字型的畫面能成功搬移並在結果中列出代換清單；關閉設定時仍乾淨地略過，但改用新的中文提示而非 Figma 原始錯誤訊息，且節點維持原狀未被搬動）。

## 1.0.12 — 2026-09-08（修正「套用整理」在畫面使用自訂字型時，因 unloaded font 被 Figma 擋下而略過的問題）

- **背景**：使用者「掃描 Intake」抓到 62 筆項目，但按下「套用整理」後有 9 個項目未搬移，錯誤訊息是 Figma 原生的 `in appendChild: unloaded font "FONTSPRING DEMO - Sinter Black Regular". Please call figma.loadFontAsync(...) and await the returned promise first.`。
- **根本原因**：Figma 規定，只要一個節點的搬移（`appendChild`）動作可能觸發內部重新排版／量測，其底下任何 TEXT 節點使用的字型都必須先在這個插件的執行階段呼叫過 `figma.loadFontAsync()`，即使只是搬移、完全沒有要編輯文字內容也一樣。這個插件過去只有在自己「新建文字」時（例如 Guide 頁面說明文字）才會呼叫 `loadFontAsync`（依序嘗試 PingFang TC／Noto Sans TC／Microsoft JhengHei／Inter），從來沒有替「使用者原始設計稿裡本來就用的字型」（例如購買的付費字型 FONTSPRING DEMO - Sinter Black）預先載入過。所以只要一個畫面或元件裡有 TEXT 節點用了這類字型，「套用整理」搬移它時就會被 Figma 擋下，整個項目被略過（並不是資料本身有問題）。
- **修正**：新增 `collectFontsInSubtree()`（用 `getStyledTextSegments` 讀出一個子樹底下所有 TEXT 節點實際用到哪些字型，讀取本身不需要字型已載入）與 `preloadFontsForSubtree()`（把收集到的每個不重複字型都呼叫一次 `figma.loadFontAsync()`，單一字型載入失敗也不會中斷其餘字型）。「套用整理」（`applyOrganization`）在真正搬移節點（`appendChild`）之前，以及「建立 Migration Pack」（`createMigrationPack`）在複製節點（`clone` + `appendChild`）之前，都會先呼叫這個預先載入，讓移動操作不再因為字型沒載入而被擋下。真的載入不了的字型（例如這台電腦沒安裝、或授權字型只在原始設計者電腦上有）仍會在實際搬移時照舊被略過並列在「未搬移」清單裡，不會假裝成功。
- 新增測試：`collectFontsInSubtree`（收集巢狀子樹內所有不重複字型，含單一 TEXT 節點內混用多種字型的情況）、`preloadFontsForSubtree`（同一字型只呼叫一次載入、單一字型載入失敗不影響其餘字型）、端對端重現使用者回報的情境（畫面內有 TEXT 節點使用未載入的自訂字型，確認「套用整理」現在能正常搬移、不再被略過）。

## 1.0.11 — 2026-09-07（修正共用元件庫裡「母元件＋改過來的元件」以 Variant 形式共存時，匯出索引會漏掉其中一個的問題）

- **背景**：使用者的共用元件庫裡，有些元件（例如 Header、Sidebar）同時存在「母元件」與「改過來的版本」，因為當初這些元件是多個後台共用才放進共用元件庫。這種情況通常是實作成同一個 Component Set 底下的兩個 Variant（例如 `Header` 這個 set，底下有 `Variant=Default` 與 `Variant=Modified`），而不是兩個互不相干的獨立元件。
- **修正 `exportLibraryComponentIndex()` 遇到 Component Set 時只記錄整個 Set 一筆、不會展開底下個別 Variant 的問題**：Figma 裡一個 Component Set 本身不能被直接實例化——每次拖曳出一個 instance，實際連到的一定是底下某個具體的 Variant，而已發佈的 Variant 各自有自己獨立、跨檔案穩定的 Figma key（跟 Set 本身的 key 不同）。舊版邏輯遇到 Component Set 會直接記一筆就停止往下找，導致「重用稽核」比對時永遠找不到任何一個 Variant 的 key，即使 AI 真的重用了「改過來的」那個版本，也會被誤判成 `remote-unmatched`（比對不到）。現在會展開 Component Set 底下每一個 Variant，各自記錄自己的 key、名稱（顯示為「Set 名稱 / Variant 名稱」，例如「Header / Variant=Modified」）與 Description，「母元件」與「改過來的版本」都能各自被正確比對到。
- **`shared-library-index.md` 新增「名稱重複」警告**：如果共用元件庫裡有兩個不同 key、但名稱完全相同的元件（例如母元件與改過的版本沒有用 Variant 建模、而是直接複製貼上成兩個獨立元件，剛好都叫「Header」），現在會在文件開頭明確列出提醒——key 不同、稽核比對仍然正確，但光看名稱容易讓人或 AI 選錯，建議補上更好分辨的名稱或 Description。
- 新增測試：`exportLibraryComponentIndex` 展開 Component Set 底下的 Variant 並各自帶上所屬 set 名稱；端對端重現「母元件＋改過來的元件」情境（Header set 底下兩個 Variant，各自不同 Description），確認 AI 生成畫面重用「改過來的」那個 Variant 時，稽核會正確比對到 `library-reuse-confirmed` 與正確的 key，而不是誤判成 `remote-unmatched` 或錯配到母元件；`buildLibraryIndexMarkdown` 的名稱重複警告。

## 1.0.10 — 2026-09-07（「匯出目前檔案元件清單」同時輸出一份給 GitHub／AI/MCP 讀的 shared-library-index.md）

- **背景**：使用者已有一份共用元件庫（badge、tooltip、顏色 variants 等基礎元件），詢問是否也該比照 Hub 的 8 份 MD 智庫，做一份共用元件庫的索引 MD 給 AI/Figma MCP 讀，以及放進 GitHub 時會不會跟原本的 Hub 索引衝突。
- **新增 `buildLibraryIndexMarkdown()`**：在共用元件庫檔案裡按「匯出目前檔案元件清單」時，除了原本供本插件「重用稽核」比對用的 `library-components.json`，現在會**同時**下載一份 `shared-library-index.md`——依 Page 分組列出每個元件的名稱、Figma `key`、類型與原生 Description，並在文件開頭明確說明它跟 Hub 的 MD 智庫是兩份**不衝突、各自獨立、各自覆蓋**的檔案：識別系統不同（這份用 Figma 原生 `key`，Hub 索引用本插件寫入的 `canonicalId`）、涵蓋範圍不同（這份是共用/基礎元件庫本身，Hub 索引是產品專屬、走過 Migration Pack 整理的畫面與元件）。文件內也附上給 AI/Figma MCP 生成新畫面時的建議查找順序：先查這份共用元件庫索引 → 再查 Hub 的 MD 智庫 → 都沒有才建立新元件（並用「重用稽核」確認）。
- 沒有 Figma key 的元件（通常代表檔案還沒 Publish 成 Team Library，或元件是複製貼上進來的）會在文件開頭顯示明確警告，而不是靜默漏掉——這類元件在「重用稽核」中也無法被可靠比對。
- **放進 GitHub 的建議**：跟 Hub 的 8 份 MD 智庫放在同一個 repo（例如都放在 repo 根目錄，或分別放 `hub/` 與 `shared-library/` 兩個子資料夾），檔名不會衝突（`shared-library-index.md` vs `hub-structure.md` 等），兩邊各自在對應的檔案裡重新匯出時整個覆蓋即可，跟 Hub 索引「每次都是完整快照，可以直接覆蓋」的規則一致。
- 新增測試：`buildLibraryIndexMarkdown`（標題與說明清楚區分於 Hub 索引、依 Page 分組、保留 key/Description、缺 key 元件顯示警告）；`exportLibraryComponentIndex` 的既有測試補上驗證回傳訊息同時附帶 `markdown` 欄位。

## 1.0.9 — 2026-09-07（新增「重用稽核」：驗證 AI/Figma MCP 生成的畫面是否真的重用了索引元件與共用元件庫）

- **背景**：當 AI（透過 Figma MCP）依照這份索引 + 規格生成新功能畫面後，如何確認它「真的」用了索引裡的元件與共用元件庫，而不是照著長相畫出一個外觀相似但實際上獨立、未追蹤的圖層？AI 自己回報「我用了 Badge 元件」不是證據——它可能只是畫了一個看起來像的方塊。唯一無法被造假的訊號，是 Figma 檔案本身的結構事實：一個真正重用元件的節點，一定是 `INSTANCE` 型別，而且 `getMainComponentAsync()` 一定會解析回一個真實存在、有 id／name／key 的主元件。這一版把稽核流程建立在這個結構事實上，而不是 AI 的自我陳述。
- **新增「重用稽核」分頁，分兩步驟**：
  1. **匯出共用元件庫索引**（在共用元件庫檔案內執行）：掃描該檔案每一個 Page 的頂層 `COMPONENT`／`COMPONENT_SET`，記錄其原生、跨檔案穩定的 Figma `key`、名稱與 Description（**必須是已 Publish 成 Team Library 的檔案**，key 才具有跨檔案比對意義；純複製貼上、未發佈的元件每個檔案會產生不同 key，無法可靠比對）。匯出結果可下載或直接複製，貼到 Hub 檔案的「重用稽核」分頁並儲存（存在 `figma.clientStorage`，跨 session 保留，不需每次重貼）。
  2. **稽核選取範圍**（在 Hub 檔案內、選取 AI 剛生成好的畫面後執行）：掃描該範圍內每一個 `INSTANCE`，解析其真正的主元件，依結構事實分類：
     - `hub-reuse`　主元件是本地、已被本插件標記 canonicalId 的 Hub 資產 → 真的重用了索引元件，並帶出該元件的功能說明供比對規格是否合理。
     - `library-reuse-confirmed`　主元件是遠端元件，且其 key 出現在剛貼上的共用元件庫索引裡 → 真的重用了共用元件庫。
     - `remote-unmatched`　主元件是遠端元件，但 key 不在目前的共用元件庫索引裡 → 可能用了別的檔案／別的元件庫的元件，或索引尚未更新，需要人工確認。
     - `local-untracked`　主元件是本地元件，但未被本插件標記過 canonicalId → AI 可能自己畫了一個獨立元件而非重用既有的。
     - `unresolved`　完全解析不到主元件（多半是節點已失效）→ 需要人工檢查。
     同時列出範圍內所有「本地、未標記 canonicalId 的 COMPONENT/COMPONENT_SET」，作為「AI 疑似為此新功能建立的全新元件」候選清單，可據此判斷是否需要走 Migration Pack → Intake 流程正式收錄進索引（並要求標明是為哪個新功能建立的）。
  - 稽核報告每筆都附「定位」按鈕（沿用資產總覽的 `locateNode`），可直接跳到畫布上該節點確認。
- 新增函式：`loadLibraryIndex`／`exportLibraryComponentIndex`（在庫檔內執行，不依賴本插件的 canonicalId 標記）／`collectInstanceAudit`（解析每個 INSTANCE 的真正主元件並分類）／`collectNewLocalComponents`（找出範圍內未標記的本地元件）／`auditSelection`（整合以上、輸出分類統計與明細）。`auditSelection` 在 scope=selection 卻沒有任何選取時，會丟出明確錯誤提示先選取範圍，而不是靜默無反應。
- 新增測試：`exportLibraryComponentIndex`（只收錄頂層元件、不誤收巢狀內部元件、保留原生 Description）、`collectInstanceAudit`（Hub 標記本地元件／遠端元件／未追蹤本地元件／無法解析的實例，四種情況各自正確分類）、`collectNewLocalComponents`（找出未標記的本地元件、不誤收其內部巢狀元件）、`auditSelection`（端對端五種分類統計、新元件回報、沒有選取時丟出錯誤）、`loadLibraryIndex`（尚未儲存過索引時安全預設為空陣列）。
- **已知限制**：這個稽核只能確認「用的是不是一個真正的元件 instance、以及它連到哪個主元件」，無法判斷 AI 是否依照規格正確設定了該 instance 的 variant/property（例如該用 Badge 的 `error` 變體卻用了 `default`）——這部分仍需要人工或額外的視覺比對；`library-reuse-confirmed` 的可靠性也仰賴共用元件庫確實維持在已發佈的 Team Library 狀態，且稽核前有先重新匯出最新索引。

## 1.0.8 — 2026-09-07（新增「資產總覽」：在檔案內搜尋、分組、一鍵定位任何已整理資產）

- **背景**：Hub 隨著整理越來越多資產後，光靠 Figma 內建的圖層搜尋（`Cmd/Ctrl+F`）只能看到一長串扁平、外觀相似的圖層名稱（例如同一個代表畫面底下一大排 `-desktop`、`-desktop-dark-pc`、`-mobile` 的 variants），無法依 Page、kind、sourceLayer、status 篩選，也看不到功能說明，找到目標節點後還得自己在畫布上找到它、把視角捲過去。
- **新增「資產總覽」分頁**：按「掃描全部資產」會掃描目前檔案裡每一個已標記 canonicalId 的畫面/元件（涵蓋所有 Hub Pages，以及還在 `06_待整理 / Intake` 裡尚未套用整理的資產），回報總數與各 Page 的分布。畫面上可用搜尋框（比對 canonicalId、中英文名稱、功能說明）與 Page／kind／sourceLayer／status 下拉篩選縮小範圍。
- **依 canonicalFamilyId 分組**：同一個代表畫面/元件的 RWD/Theme/情境 variants 會合併成一組（展開才列出每個 variant），不再讓大量外觀相似的項目扁平散在同一個列表裡。
- **一鍵定位／複製 ID**：每筆資產旁的「定位」按鈕會切換到該資產所在的 Page（`figma.setCurrentPageAsync`，`dynamic-page` 權限下必須用非同步 API）、選取節點並把視角捲動、縮放過去；「複製 ID」把 canonicalId 複製到剪貼簿，方便拿去 MD 智庫或 GitHub 比對搜尋。
- 重構：`exportKnowledgeBase()`（MD 智庫）與新的 `scanAssetIndex()`（資產總覽）現在共用同一個 `collectAllAssetRecords()` 掃描邏輯，確保兩邊看到的「目前已整理的資產」定義完全一致，不會分別維護出兩套不同步的清單。
- 新增測試：`ownerPage`（從任意深度節點找到所屬 Page）、`scanAssetIndex`（涵蓋 Hub 與 Intake、正確統計各 Page 筆數、保留 functionSummary）、`locateNode`（切換 Page、選取節點、對失效 nodeId 回報明確錯誤而非拋出例外）。
- **已知限制**：資產總覽只能搜尋、定位「目前開啟的這個檔案」內的資產（Figma Plugin API 一次只能操作一個檔案）；來源設計稿檔與 Hub 檔要分開開插件掃描。

## 1.0.7 — 2026-09-07（AI/MCP 可讀懂每個 UI 索引的功能與定義；canonicalId 與功能說明現在也寫進 Figma 原生欄位；索引維護指南）

- **背景**：官方 Figma MCP（`get_metadata` / `get_design_context`）只讀取節點名稱、類型、位置尺寸與（給程式碼用的）樣式脈絡，**不會**讀取這個插件寫入的 `pluginData`——`canonicalId`、`functionSummary` 等欄位過去只存在 pluginData，等於任何透過 Figma MCP 讀取設計檔的 AI 完全看不到，只能靠圖層原始名稱猜測用途。
- **新增 `functionSummary`（功能說明）欄位**，並與既有的 `reason`（遷移/分類理由）明確分工，不再共用：
  - GPT Review schema（`GPT_REVIEW_FORMAT.md`、`gpt-review-prompt.md`）新增 `feature.functionSummary`、每個 `screens[]`／`components[]` 的 `functionSummary`，皆為必填，`validateReview` 會擋下缺漏的回覆。
  - 「整理預覽與命名映射」新增可編輯的「功能說明」欄位，非技術同事可直接在插件內填寫或修改，不需要碰 GPT JSON 或 Figma 圖層。
  - 寫入 pluginData，並在「AI Review 整理預覽」與「掃描 Intake」畫面都會顯示（缺漏會標示 ⚠️ 尚未填寫）。
- **canonicalId 現在寫進 Figma 圖層名稱**：「套用整理」後畫面與元件的名稱固定為 `[canonicalId] 中文 / English Name`（原本只有 `中文 / English Name`）。只讀取節點名稱、看不到 pluginData 的工具（含透過 Figma MCP 操作的 AI）現在可以直接從圖層名稱拿到 canonicalId，回頭到 MD 智庫查找完整資訊。`splitDisplayName` 同步更新，重新掃描時會先剝除這個前綴再猜測中英文名稱。
- **功能說明現在寫進元件原生 Description 欄位**：Component / Component Set（Dev Mode、Assets 面板都看得到的原生屬性）在「套用整理」時會寫入 `[canonicalId] 顯示名稱` ＋ 功能說明 ＋ sourceLayer/status/family，讓工程師或 AI 檢視元件時不必打開 MD 智庫也能知道這個元件在做什麼；代表畫面（FRAME/SECTION）沒有這個原生欄位，功能說明仍只存在於 pluginData 與匯出的 MD。缺少功能說明時會寫入明顯的待補提示，不會留白。
- **MD 智庫「用途」欄位拆成兩個獨立欄位**：原本 `用途` 其實只是借用遷移理由（`aiReviewReason`），現在拆成「功能說明」（`functionSummary`，實際功能與用途）與「遷移備註」（原本的遷移理由），並新增 `kind` 欄位標示 screen/component。缺少功能說明的資產會在條目與 `hub-structure.md` 開頭都顯示提醒與統計筆數。
- **`hub-structure.md` 新增欄位字典與維護指南**：說明每個欄位的意思（canonicalId／canonicalFamilyId／功能說明／遷移備註等）、在 Figma 裡怎麼認出一個節點（圖層名稱前綴、元件 Description）、非技術人員之後要怎麼補上或修改功能說明（重跑 Intake → 整理預覽填寫 → 套用整理 → 重新匯出 MD），以及給 AI/MCP 的建議查找流程（用 MD 索引找 canonicalId 與功能說明，再用 Figma page/node id 定位實際節點）。Guide 頁（00_說明）也同步更新，讓沒開過 MD 檔案的人在 Figma 裡就能看到這些說明。
- 新增測試：`applyOrganization` 寫入 `[canonicalId]` 圖層名稱前綴、functionSummary 寫入 pluginData、元件 Description 內容（含缺漏時的待補提示、代表畫面沒有 Description）、`splitDisplayName` 剝除新前綴、`classifyHubItem` 帶回既有 functionSummary、`buildKnowledgeFiles` 的功能說明/遷移備註分離與 `hub-structure.md` 的欄位字典內容、`validateReview` 對缺漏 functionSummary 的擋錯。
- **已知限制**：這一版之前已經整理進 Hub 的資產不會自動補上圖層名稱前綴、功能說明或元件 Description（三者都是「套用整理」當下才寫入），需要重新走一次 Intake 流程或手動補上，詳見 README「已知限制」。

## 1.0.6 — 2026-09-07（canonicalId 現在保證每個 Hub 節點各自唯一，新增 canonicalFamilyId 保留家族關係）

- **更深一層的根因**：1.0.5 把「重複 canonicalId」偵測改成比對 canonicalId＋種類＋viewport＋state 的完整組合，用意是放行合法的 RWD/Theme variants。但真實的 GPT 回覆顯示這還不夠——同一個 `canonicalNodeId` 群組底下，GPT 常常會涵蓋好幾種 schema 沒有欄位可以區分的情境：例如同時整理「已上架／未上架／待結算」三種功能情境 × Light／Dark 兩種主題，其中有 6 個不同的畫面全部都是 `viewport=desktop, state=default`；schema 裡完全沒有「主題」或「這是哪一種功能情境」的欄位，所以光比對 viewport/state 仍然會把它們判定成重複。Components 也有一樣的問題：`event-more-actions-dialog` 被刻意指派給「已上架」與「未上架」兩個不同的 `action: migrate` 元件，兩者在 schema 上完全沒有任何欄位可以區分。
- **新設計**：canonicalId 現在保證「每個被整理進 Hub 的節點各自唯一」——不再有任何情況允許兩個不同節點共用同一個 canonicalId。原本用來表示「這些節點是同一個代表畫面/元件家族」的共用 id，改用新的 `canonicalFamilyId` 欄位保留（畫面依 `canonicalNodeId` 分組，元件依原始 canonicalId 分組）。建立 Migration Pack 時分兩階段處理：先依 `canonicalNodeId` 群組給每個代表畫面一個獨立的家族基底 id（同一 feature 內有多個代表畫面時才需要），再對每個共用同一個基底 id 的節點，優先用 `viewport[-state]` 組成好讀的字尾；如果連這個組合都還是重複（例如同一個 viewport/state 底下有多種主題或功能情境），才退回該節點自己的 Figma 名稱，最後再退回流水號，確保絕對不會有兩個節點拿到同一個 canonicalId。Components 也套用一樣的第二階段消歧義。
- 因為 canonicalId 現在保證唯一，「掃描 Intake」與「匯出 MD 智庫」的重複偵測（`findDuplicateCanonicalIds`／`annotateCanonicalConflicts`）改回單純比對 canonicalId 是否重複——只要真的跳出這個警告，就代表兩個不同節點真的被指派了同一個 canonicalId（例如同一個 Migration Pack 被貼進 Hub 兩次），需要回到整理預覽或 Migration Pack 來源修正。
- `canonicalFamilyId` 已納入 pluginData metadata，並會顯示在 MD 智庫的每一筆索引與 `component-source-map.md`（新增一欄「Family ID」），AI/MCP 可用它找出「這個資產的其他 RWD/Theme/情境 variants」。
- 新增測試：`resolveUniqueCanonicalIds`（同一 viewport/state 底下多個畫面或元件仍應各自得到唯一 canonicalId，並保留共用的 familyId）、`createMigrationPack` 端對端重現「單一 canonicalNodeId 群組涵蓋多種主題/功能情境」與「兩個元件共用同一個 canonicalId 且無任何區分欄位」兩種真實案例，驗證匯出時的重複偵測最終皆為 0。

## 1.0.5 — 2026-09-07（修正多檔下載被瀏覽器擋掉、修正跨畫面 canonicalId 誤判為重複）

- **修正「匯出 MD 智庫」只拿到 1 份、「AI Review Package」只拿到第一個檔案的問題**：原本是用迴圈對多個檔案各自呼叫一次瀏覽器下載（`a.click()`），瀏覽器（含 Figma 桌面版內建的 Chromium）會擋掉同一個網頁短時間內觸發的多次自動下載，只有第一個會成功、其餘全部被靜默擋下，使用者完全看不到任何錯誤提示。現在改成把所有檔案打包成單一 zip（純 JS 實作，未使用外部函式庫），一次下載，徹底避開這個限制；個別檔案旁的「下載」按鈕維持不變。
- **修正同一個功能內有多個代表畫面時，canonicalId 全部被誤判為重複**：GPT review 的 schema 中，screens 物件並沒有各自的 canonicalId 欄位，只有 `canonicalNodeId` 用來把 RWD/Theme/State variants 群組到某個代表畫面。當一次 review 涵蓋同一功能下「好幾個」不同的代表畫面（例如同時整理未上架／已上架／待結算三種事件列表，全部歸在同一個 `event-management-list` feature 下）時，過去每個代表畫面都會直接退回同一個 `feature.canonicalId`，導致它們在 Hub 裡實際共用同一個 canonicalId——這正是「發現 1 個重複 canonicalId」錯誤反覆出現、且使用者換了新的 GPT 回覆重跑一次仍然一樣的根本原因。現在建立 Migration Pack 時，會依 `canonicalNodeId` 分組，同一功能內有多個不同代表畫面時，會依代表畫面在 Figma 上的節點名稱，各自產生獨立的 canonicalId（例如 `event-management-list-未上架事件列表`）；只有一個代表畫面時行為不變。
- **修正「重複 canonicalId」偵測誤判合法的 RWD/Theme/State variants**：同一個代表畫面在 Desktop／Tablet／Mobile／Dark 等多種呈現方式下，本來就會共用同一個 canonicalId（這是設計上刻意的行為，讓 AI/MCP 知道這些節點屬於同一個畫面家族），但先前的重複偵測邏輯只看 canonicalId 是否重複出現，完全沒排除這種正常情況，等於幾乎每個有 RWD 版本的畫面都會被誤判。「掃描 Intake」與「匯出 MD 智庫」現在都改成比對 canonicalId＋種類（screen/component）＋viewport＋state 的完整組合，只有這個組合真的重複（例如同一頁面、同一個 viewport/state 被重複遷移兩次）才會被標記為需要處理。
- 新增測試：`crc32`／`buildZipBlob`（手寫 ZIP 封裝，逐位元組驗證封裝結果可正確還原每個檔案）、`buildScreenCanonicalIds`／`createMigrationPack`（同一 feature 多個代表畫面應各自獨立產生 canonicalId）、`findDuplicateCanonicalIds`／`annotateCanonicalConflicts`（RWD/state variants 共用 canonicalId 不應誤判，真正重複仍應被抓到）。

## 1.0.4 — 2026-09-07（跨頁重複偵測、排版重算、Guide 中文字型修正）

- **跨頁重複偵測**：「資訊化掃描」現在會先讀取 Hub 中已整理過的頁面（排除 06_待整理 / Intake 與 00_說明 / Guide），比對這次掃描到的畫面/元件是否已經在先前掃描其他來源頁時整理過。比對依信心由高到低：Figma key 相同（同一元件）→ 名稱與內部結構皆相符（很可能是同一畫面/元件被重複擷取）→ 僅名稱相似。相符的項目會在 `ai-review-package.json`／`.md` 中帶上 `existingMatch` 欄位並顯示在插件畫面上，`gpt-review-prompt.md` 也會指示 GPT 優先把這類項目標記為 `duplicate`／`skip` 並沿用既有 canonicalId，避免同一元件被重複遷移進 Hub。
- **canonicalId 衝突提前預警**：「掃描 Intake」現在也會比對 Hub 既有資產，若整理清單裡某筆項目的 canonicalId 已被其他節點使用（例如來自不同來源頁的重複擷取），會在整理預覽直接標示衝突與所在頁面，不必等到「匯出 MD 智庫」才發現。
- 修正 00_說明 / Guide 頁面文字全部使用 Inter 字型（沒有繁體中文字符）導致中文全部顯示空白、只剩標點與數字的問題；改為依序嘗試 PingFang TC / Noto Sans TC / Microsoft JhengHei，最後才退回 Inter。
- 修正 Migration Pack 與套用整理後的版面排列：原本 `layoutChildren` 把所有子節點排成單一一整列、`layoutPackGroups` 依賴針對小尺寸分組校準的固定寬度換行門檻，兩者疊加後遇到真實內容（畫面/元件數量多、尺寸大）會讓分組寬度暴增、換行判斷失準，最終整包卻仍被縮放成寫死的 2600 寬（`layoutHubPage` 也是固定 4 欄），導致實際內容大幅溢出邊界，出現「2600 × 26067」、標題與縮圖互相重疊的畫面。現在改為依實際寬度自動換行（超過約 2400px 才換行），並且容器大小一律依實際排版後的內容重新計算，不再寫死任何尺寸。
- 新增測試涵蓋：`findExistingMatch`／`annotateExistingMatches`（key／結構／名稱三種信心層級）、`annotateCanonicalConflicts`、`collectHubLibraryIndex`（排除 Intake/Guide 與正在掃描的來源頁）、`layoutChildren`／`layoutPackGroups` 換行與依內容重算尺寸、`loadTextFont` 字型退回順序。

## 1.0.3 — 2026-09-07（套用整理容錯修正）

- 修正「套用整理」在遇到一個已失效的節點（已被搬移過、已被手動刪除，或整理清單是舊資料、或共編檔案被別人同時改動過）時，會直接跳出 Figma 原生錯誤視窗（`in set_x: The node with id "..." does not exist`）並中斷整批操作的問題。現在單一節點失效只會被略過並記錄原因，其餘所有勾選項目仍會照常搬移與排版。
- `applyOrganization` 會回傳略過清單，UI 會列出每個被略過項目的名稱、nodeId 與原因，並提示「請重新掃描 Intake 確認」。
- `layoutChildren`／`layoutHubPage` 排版時，遇到單一子節點失效也不會讓整頁排版整個失敗。
- 新增測試模擬「屬性存取就拋出例外」的失效節點，驗證排版與整理流程都能正確略過並繼續完成其餘項目。

## 1.0.2 — 2026-09-07（aliases 相容性修正）

- 修正貼回真實 GPT 回覆時常見的「aliases 只能包含字串」誤判：GPT 經常把 `aliases` 補充成 duplicate/legacy 關係物件（例如 `{"type":"component","nodeId":"...","canonicalId":"...","reason":"Dark theme duplicate"}`），而不是單純的舊名稱字串。現在 `validateReview` 會同時接受兩種形式。
- 新增 `relevantAliasEntries` / `normalizeAliasList`：只把與該畫面/元件實際相關的別名（依 nodeId、canonicalNodeId 或共用 canonicalId 比對）寫進它的 pluginData，並一律正規化成可讀字串，避免整包關係物件被原樣塞進每一個節點，也避免 `legacy-naming-map.md` 出現 `[object Object]`。
- 新增測試：以真實回覆結構驗證 `validateReview` 通過、`metadataForReviewItem` 產生的 aliases 只包含相關且已正規化的字串。

## 1.0.1 — 2026-09-07（程式碼審查修正）

- 修正「掃描 Intake」會把畫面/元件內部的 Frame、Section、Component 誤判成獨立待整理項目的問題（`collectOrganizable` 只在遇到 Migration Pack 外層 Section、Screens/Components 分組與已存在的雙語模組 Section 時才繼續往下找，找到真正的資產節點後就停止深入，不再把內部 UI 拆成一堆多餘項目）。
- 修正手動直接貼入 `06_待整理 / Intake` 頂層、尚未經過 Migration Pack 產生 metadata 的畫面/元件，會被「掃描 Intake」靜默忽略、完全不會出現在整理預覽的問題。
- 修正資訊化掃描（`walkRelevant`）在巢狀 Group（例如 Section → Group → Group → Frame）超過兩層時會跳過內部畫面/元件的問題；GROUP 現在一律視為可穿透容器，不受掃描深度限制。
- 修正 Local Component Migration Score 內部一段永遠拿不到正確值的死碼（依 nodeId 查詢一個以 Instance 名稱為 key 的表），移除誤導性的參數，改用既有的、以名稱比對畫面使用次數的邏輯。
- 修正 Hub 整理時同一模組僅因英文名稱大小寫或空白不同，就會被拆成兩個雙語 Section 的問題；`ensureBilingualSection` 現在會以穩定的 `moduleId`（kebab-case）比對既有 Section，並同步更新顯示名稱。
- 新增「匯出 MD 智庫」時的 canonicalId 重複偵測：若同一個 canonicalId 被用在多筆資產上，會在 `figma.notify`、`hub-structure.md` 與 `component-source-map.md` 開頭顯示警告，避免 AI/MCP 之後無法唯一定位資產。
- UI：重新掃描 Page/選取範圍時會清除上一輪殘留的整理預覽與驗證狀態，避免顯示對不上新掃描結果的舊資料。
- 新增 `tests/hub-logic.test.js`，以模擬 Figma 節點樹驗證上述邏輯（而非僅檢查原始碼字串），並納入 `npm run check`。
- README 補充三項已知限制：Migration Score 以圖層名稱而非 Main Component ID 比對使用次數、手動貼入 Hub 而未經過 Intake 流程的資產不會出現在 MD 匯出中、canonicalId 重複偵測的時機與修正方式。

## 1.0.0 — 2026-09-07

- 完成全繁中雙模式介面。
- 支援目前 Page / 選取範圍 Design Inventory 掃描。
- 支援結構、文字、Auto Layout、Component、Instance、Variant、Variable、Theme、Table 摘要。
- 加入名稱/結構/RWD/State 初步分群與六種差異類型。
- 加入 Local Component Migration Score 與理由。
- 可輸出 AI Review Package 三檔與複製 GPT 指令。
- 可從純 JSON、code fence、前後文字、HTML entities、字串 braces 與展示轉義中擷取 JSON Object。
- 加入 schema、enum 警告與非同步 nodeId 驗證。
- 加入人工覆寫整理預覽與 Migration Pack 建立。
- 加入 pluginData metadata 與 Screens / Components 分組。
- 加入 Hub 九個 Pages 初始化、Intake 掃描、命名映射、雙語 Section、分類與排版。
- 加入兩層索引、Theme、Variant、Legacy mapping 規則。
- 加入 8 份 MD 智庫輸出。
- 加入語法、JSON extractor、基本流程與禁止同步 API 測試。
- 代表性 PNG 匯出保留為後續可選功能。
