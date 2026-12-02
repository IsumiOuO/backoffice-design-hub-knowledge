---
name: "backoffice-screen-builder"
description: "Daigu 要生成、補做或修改 Backoffice 後台畫面（PC/Tablet/Mobile、User Flow、元件展示）時使用：只用 Hub／Core 元件，照既有排版規則一次做完並列出候選元件。"
---

# Backoffice 畫面生成（端到端）

Daigu 給規格書、mockup、要參照的既有設計稿後，直接把整個流程做完：查元件 → 生成畫面 → User Flow 與元件展示 → 自查 → 整理新候選元件 → 回報。

**預設走「JSON 優先」以節省 token**：能用 Hub Manager 插件「生成畫面」分頁（v1.2.0 以上）做到的部分，Claude 只寫畫面 JSON（格式見 Project 文件 `claude/asset-studio-screen-spec.md`），由 Daigu 在 Figma 貼上執行；MCP 只用來補插件做不到的部分（見下方「JSON 優先流程」）。只把 Figma 限制下「必須人工」的步驟列給 Daigu。Daigu 偏好直接拿到做好的結果，不要先給提案等核准。全程用繁體中文。

## 原則

- 元件只在 Hub 改，交付稿只放 Hub 或 Constructor X - Core 的實例。不 Detach、不跨檔複製本地元件、不重畫已有元件的外觀。
- 找不到合適元件才做新元件：在該頁「元件--<功能>」Section 建本地 Component，名稱後加「（候選）」。🔖 定版後用 `backoffice-hub-maintenance` 的收錄流程進 Hub。
- 預設只做 Light；Daigu 指定才做 Dark。
- 舊內容一律移到「_封存--<說明>」Section，不刪除。
- 參照用的 Section 可能本身就是同一功能的半成品：先截圖確認內容，**在原 Section 裡換內容**，不要整批搬走另建。
- 元件即使已在 Hub，也要在設計稿「元件」區攤開展示（給前端與 QA 檢視），用畫面裡實際設定的實例。
- 所有文字都要套 Core 的文字樣式（Inter 的 Bold 700/12、Medium 500/10…），不可只設 Inter 字型卻脫離樣式。只有畫面上方 64px 的情境標籤例外。
- 後台有兩種：系統後台、平台後台，側欄選單分類不同。不確定是哪一種就先問，不要猜。
- 規格書和 Daigu 的規範衝突時，以 Daigu 規範為主（例：無金額的欄位一律顯示「-」，不用規格書的「—」），並在 userstory 註記「已確認」。
- 規格書裡寫給團隊看的提示句（例：「審核通過前，平台後台看不到這份報表」）不放進畫面，只寫在 userstory。
- 平台後台不能透露系統後台的內部流程：畫面不出現「審核」「待審核」「未計入」等字樣，也不做只屬於系統後台的操作彈窗；這些差異寫在 userstory 的業務規則。
- 同一功能兩種後台都有時，列表範圍、合計列、空狀態要一致，只換用語（例：商戶→站點），先對照另一邊再做。
- 做之前先截圖看同類的既有報表（例：對帳報表），排版、下拉選單展示格式、手機頁首要和它一致。
- **先對照姊妹報表**：同一份交付稿裡已定版的同類畫面（例如跨站賠付報表對照對帳報表）是排版基準。動工前先截圖比對頁首、篩選器、下拉選單、彈窗、提示 icon、畫面內容組件的排法，能一致就一致；要做得不一樣，先問 Daigu。
- **用元件本身的結構**：能用元件內建的 boolean／variant／文字屬性（`setProperties`）做到的，就不在實例外疊 Frame 補列或手排。要重設時用 `resetOverrides()` 再 `setProperties()`。

## 必要要件（每次生成都要齊全，以跨站賠付報表為標準）

標準頁：報表紀錄 `9QMonbrtSwrBmQSxh3odUS` page `11301:11890`（系統後台）、報表查詢 `6rJgEw3ilHLqXltEunDf7x` page `11413:13982`（平台後台）。不確定怎麼排時，先讀這兩頁的結構。

每個功能頁都要有下列內容，缺一不可：

1. **畫面區**
   - 系統後台：Section「HM_系統後台-<功能>--<YYYY/MM/DD> 修正」。
     - 第一列 `Light--PC`｜`Light--Tablet`｜`Light--Mobile`。
     - Daigu 要 Dark 時，第二列命名為 `Dark--PC`｜`Dark--Tablet`｜`Dark--Mobile`，用 Section 的變數模式切成 Dark。
   - 平台後台：照報表查詢頁的排法，一個「<功能>」Section，PC／Tablet／Mobile 左右並排（只做 Light）。
2. **User Flows/Story-<功能>**：子 Section「User Flows」，內放 step 卡片，涵蓋主要流程和各分支結果。
3. **元件**：內含 `元件--<功能>--Light`（頁首、篩選、數據總覽、提示、Mobile 專用元件…）和 `表格元素--<功能>--Light`。系統後台另有對應的 `--Dark`。都用畫面裡實際設定的實例。
4. **畫面內容組件**：每個彈窗、下拉展開等互動狀態各一個子 Section（`<名稱>--Light`；系統後台加 `--Dark`），排法見下方排版規則。
5. **📌 userstory 平台後台 - <功能>**：規格 Section；平台後台版要寫成該後台的規格，並註記和系統後台的差異。
6. **快捷導覽**（auto layout）
   - VERTICAL Frame，間距 120，用 Core「快捷導覽」元件。
   - 由上而下：
     - 標題「<系統／平台>後台快捷導覽 - <頁面> - <功能>」
     - • 畫面內容組件、• 元件、• User Flows/Story
     - 分隔線
     - • <頁面> - <功能>
   - 每一項的文字都要設 `hyperlink={type:'NODE', value:<本頁對應 Section id>}`，不可留複製來的別檔連結或隱藏的項目。
   - 導覽放在所有 Section 上方，不可重疊。

生成完成前，用腳本列出頁面頂層的 Section 名稱和快捷導覽的連結目標，逐項對上面的清單。缺項、名稱錯（例如 Dark 列叫 Light）、連結指到別的地方，都要修好才回報。暫時用不到的殘留內容移到 `_封存--` Section。

## 固定資源

- Hub：Figma MCP 核心元件索引 / Core Components Hub，fileKey `UX9EY190SGnpNiowHlwiUB`
- Core：Constructor X - Core，fileKey `5gVv886YmZNXFH8nuenUbp`
- 智庫 repo：`IsumiOuO/backoffice-design-hub-knowledge`
  - `core/v1.0/hub-manifest.json`：canonicalId、componentKey／componentSetKey、aiUsage、functionSummary
  - `core/v1.0/page-index.md`、`pattern-index.md`、`naming-standard.md`
  - `policies/ai-generation-rules.md`
- 已知交付稿：報表查詢 `6rJgEw3ilHLqXltEunDf7x`、報表紀錄 `9QMonbrtSwrBmQSxh3odUS`、系統後台－登入 `lhwcHp1L9LfgxchYO75w2O`、帳號管理 `FYHr8WnvbDSeUhvI3cQsiK`。其他從 Daigu 給的連結取 fileKey。

## JSON 優先流程（預設）

1. **讀規格、分類**：把規格書的每個畫面與元件分成三類，回報時列出：
   - A｜插件可生成：只用畫面 JSON 格式內的 type／use／content（shell、側欄、麵包屑、卡片、篩選、tabs、stats、表格、分頁、Core 彈窗）。
   - B｜Hub 已有元件：在 `hub-manifest.json` 找到 `aiUsage=allowed` 的元件（插件尚未支援 canonicalId 前，由 MCP 放入）。
   - C｜沒出現過的元件：Hub 和 Core 都沒有，要做候選元件。
2. **寫 JSON**：A 類全部寫成 JSON，三裝置用 `devices`，彈窗用「只有 dialog」寫法；每個結果彈窗都要有成功與失敗兩份，每個列表都要有空資料狀態。JSON 以檔案交付（一個畫面一個 .json，或一個檔含多個），不要用 MCP 建這些畫面。
3. **Daigu 執行**：在目標檔用插件「生成畫面」→ 貼上 →「檢查元件」→「建立畫面」，把結果報告貼回。
4. **MCP 只補 B、C 與插件尚未支援的部分**：放入 Hub 元件、建 C 類候選元件、User Flow／元件展示／畫面內容組件／userstory／快捷導覽、Dark。每次 use_figma 只動需要補的節點，不重建插件已生成的畫面。
5. **自查**：用腳本量（文字裁切、樣式、間距、main component 來源）＋每裝置一張截圖；只截有改動的畫面，避免整頁截圖。

**C 類（沒出現過的元件）處理**
- 先找相近的 Hub／Core 元件，能用 variant、boolean、文字屬性組出來就不新做。
- 真的沒有：在該頁「元件--<功能>」Section 用 Core 元件和變數組成本地 Component，名稱加「（候選）」，三裝置需要不同外觀時做 Mobile 專用 variant。
- 回報時列出每個候選元件：用途、為何現有元件不夠、建議的 canonicalId。
- 🔖 定版後走 `backoffice-hub-maintenance` 收錄進 Hub；收錄後之後的畫面就能直接引用。
- 如果某種結構會在多個畫面反覆出現（例如新的表格型態），另外建議加進插件的 JSON 格式，而不是每次用 MCP 補。

只有 Daigu 明確要求「直接做完」或插件無法執行時，才改用下方步驟以 MCP 從頭生成。

## 開工前（只在缺資訊時問，一次 AskUserQuestion 問完）

- 目標檔、目標 Page、要參照的既有畫面。
- 舊內容要取代（移到 _封存）還是另外新增。
- 是否正在用插件改同一份檔（例如「換成 Hub」進行中）。如果是，等它跑完再寫，避免兩邊同時編輯撐爆瀏覽器記憶體。

## 步驟

1. **讀規則**：pull 智庫 repo，讀 `ai-generation-rules.md`、`naming-standard.md`。在 `hub-manifest.json` 依關鍵字或 canonicalId 找元件，只用 `aiUsage=allowed`，記下 key。
2. **讀參照稿（唯讀）**：用 use_figma 列出參照 Page 的 Section 結構、畫面尺寸、各實例對應的元件。和下方排版規則有出入時，以參照稿為準。
3. **生成畫面**：以既有 PC 畫面或 mockup 為基準。每次 use_figma 只做一張畫面或一個 Section，做完再做下一個。
4. **User Flow 與元件展示**：依排版規則建立。
5. **自查**：照下方「自測清單」逐項檢查，每類裝置至少截一張 Light、一張 Dark，有問題就修完再截一次，直到清單全部通過才回報。
   - 列出所有頂層實例的 main component：非 remote 的只能是本頁的候選元件，其他都必須是 Hub 或 Core。
6. **回報**（見最後一節）。

## 每次都要有的狀態（以跨站賠付報表為標準）

- **結果彈窗一定成對**：只要操作會跳結果，成功與失敗兩種提示都要做。失敗可能有多種（例：已被其他人處理、資料已重新產生），各做一張畫面，並放進 User Flow 的分支。
- **空資料狀態一定要有**：至少「還沒有任何資料」（選單沒有選項、內容區空狀態）和「篩選或所選月份沒有資料」（列表保留表頭、數值顯示「-」）。兩種後台的文字和樣式一致。
- **不能操作的狀態**：資料異常時，用 Core Alert Type=Error 加上停用的按鈕；不允許的操作（例：待審核不能匯出）依規格隱藏或停用，並寫進 userstory。
- **依狀態顯示的資訊**：只在對應狀態顯示（例：待審核不顯示審核人，已審核才顯示審核人與審核時間）。
- 每個新狀態都要在畫面區、User Flow、畫面內容組件各出現一次。

## 排版規則（沿用 報表紀錄 的對帳報表／跨站賠付報表頁）

必要 Section（缺一不可）：`HM_<後台>-<功能>--<YYYY/MM/DD> 修正`、`User Flows/Story-<功能>`、`元件`、`畫面內容組件`、`📌 userstory <後台> - <功能>`、auto layout 快捷導覽。

- **畫面區**：Section「HM_系統後台-<功能>--<YYYY/MM/DD> 修正」。
  - 每列放三個 Section：`Light--PC`｜`Light--Tablet`｜`Light--Mobile`，彼此間距 36。
  - 每個 Section 裡是一個 GRID Frame（`PC`／`Tablet`／`Mobile`），2 欄，間距 36。
- **每張畫面**是一個 VERTICAL Frame，名稱寫情境，內容由上而下：
  - 92px 高的說明標籤 Frame，文字置中，例如「審核通過前 - 9月報表待審核」。
  - 畫面 Frame：`PC-<功能>` 1600×784、`Tablet-<功能>` 768 寬、`Mobile-<功能>` 360 寬。
- **PC**：navigate(72) → Content [Sidebar 300｜Content 1300（Breadcrumb、header 裝置=PC、內容）] → Footer--pc。
- **Tablet**：沒有側欄；Content 704 寬，篩選器在上方；header 裝置=PC；Footer--pc。
- **Mobile**：
  - header 裝置=Mobile；Content 320 寬。
  - 篩選器縱向堆疊（merchat-select--mobile 等）。
  - 表格放在可橫向捲動的 Group，表格寬度沿用 PC。
  - 顯示數據總覽用 device=Tablet；Footer--mobile。
- **彈窗畫面**：底層畫面 + overlay 矩形 + 彈窗實例（裝置=PC&Tablet 或 Mobile）。Mobile 彈窗那一欄寬 384。
- **Mobile 彈窗按鈕一律滿版**（`layoutSizingHorizontal=FILL`，兩顆時平分），所以會比 PC／平板的按鈕寬，這是 Daigu 的規範。
- **Mobile 頁首**用 Core header `裝置=Mobile` 內建的列（例：`Show 審核人--Mobile`），排版和對帳報表一致，不在實例外另外加框。
- **User Flows/Story-<功能>**：子 Section「User Flows」，內放 704 寬的 step 卡片，例如審核前→審核後、各分支結果。
- **元件區**：`元件--<功能>--Light`、`表格元素--<報表>--Light`。
- **畫面內容組件**：每個彈窗／互動狀態一個 Section，放各裝置的 variant。
- **畫面內容組件的排法**：每個子 Section 只放一個虛線框（dash 10/5、圓角 5、內距 20），各裝置版本在框內左右並排（間距 24），不另外加「PC & Tablet」「Mobile」文字標籤。框的名稱寫用到的元件（例如「報表月份選單（Core：Input + Select、List Group + Dropdown Menu）」）。各版本寬度沿用畫面上實際的寬度。
- **互動狀態都要展示**：畫面上有的互動（下拉展開、彈窗、提示）都要在畫面內容組件出現，Light 和 Dark 各一份。系統後台的報表月份下拉要帶「待審核／已審核」狀態標籤（Core `Badge--審核狀態`，放在清單項目的 Right Icon 位置）；平台後台只看得到已審核的報表，所以不放狀態標籤。
- **清單／下拉項目**：項目 `layoutSizingHorizontal=FILL`，分隔線要滿版；拿掉沒有意義的預設圖示；目前選取的項目用 `State=Active`。
- **畫面內容組件**：除了彈窗，下拉選單也要展示各狀態（有選項、選項帶狀態標籤、沒有選項），格式和同類報表一致。
- **📌 userstory**：依規格書改寫，不保留舊規格的內容；驗收條件要涵蓋上面所有狀態；「待確認事項」把已確認的項目標成「已確認」。
- 快捷導覽 Frame 的連結要指向實際存在的 Section，Section 改名或新增後要更新連結。

## 平台後台與系統後台的差異

- 平台後台：一個平台後台只服務一個站點。表格只顯示自己那一列，不放合計列；看不到待審核的報表，所以沒有審核按鈕、審核彈窗、狀態標籤。
- 匯出欄位要和畫面上的欄位一致。
- 平台後台也要有和系統後台一樣的 Section：User Flows/Story、元件、畫面內容組件。
- userstory 改寫成該後台的規格，並註記和另一個後台的差異。

## 規格對照（每次生成後必做，Daigu 不必提醒）

- 逐條對照規格書（含 wiki 與 wireframe），列出每條是否已做；有落差先修，再回報。
- 數字跨畫面一致：數據總覽、列表合計列、User Flow、彈窗裡的金額和月份是同一份資料。
- 用腳本掃所有可見文字：
  - 舊規格留下的詞，以及佔位字（name、mail、帳號類別、「審核人」當人名），佔位字改成範例資料（例：admin01／Admin Group）。
  - 平台後台不該出現的詞（審核、待審、未計入、商戶）。
  - 依狀態不該出現的元素（例：待審核畫面有「匯出報表」或審核人）。
- 回報時列出仍需 Daigu 決定的落差，不要自己猜。

## 自測清單（每次生成後必做）

先用腳本量，再看截圖；腳本抓得到的問題不要只靠肉眼。

**文字**
- 沒有文字超出容器或被裁切：Mobile 的長數值（帳期等）、提示文字、彈窗內的資料列要能換行，所在的框要跟著長高（`textAutoResize=HEIGHT`、外層 `layoutSizingVertical=HUG`，祖先若是 FILL 也要改 HUG）。
- 文字由多段組成的時間元件不要逐段設 FILL；改成外層 `layoutWrap=WRAP`、靠左對齊。
- 腳本列出區塊內「不在實例裡、沒有 textStyleId」的文字，全部套 Core 樣式。
- 不留佔位字（例如「審核人」當成人名），改成實際範例資料。
- 同一種提示在不同報表要用同一個 icon 和色彩（例如審核提示用對帳報表的紅色 ✕）。
- 規格書裡給設計者看的提示句（例如「審核通過前，平台後台看不到這份報表」）不放進畫面或元件；只寫在 userstory／規格 Section。拿掉後要一起清掉孤立的分隔符號（｜），並重新調整間距。
- 全形冒號後不要再加間距。

**間距**
- 同一組列（例如數據總覽的各列）間距一致：用 absoluteBoundingBox 量相鄰列的間距，不一致就調整。
- 自己加的列要 HUG 高度，不能留下空白。
- 區塊之間不能出現兩條相鄰的分隔線；按鈕隱藏時，它專用的分隔線也要隱藏。
- 補進卡片的資訊要放在卡片的分隔線以內：分隔線移到最後一個區塊下方，上方間距縮小（例如 16→8）。

**捲動與溢出**
- Tablet／Mobile 表格比畫面寬時：表格框照卡片寬度 FILL 並 clip，不讓列超出卡片邊框；不放卡在表格中間的直向捲軸，改在底部放橫向捲軸，長度依可視比例選（Tablet 512、Mobile 92）。
- 彈窗：overlay 等於畫面大小，彈窗置中；畫面高度變動後要重新置中。任何會改變畫面高度的修改（頁首、提示、列數）做完後，都要重跑一次 overlay 對齊和置中。
- Mobile 整頁的上下捲動用瀏覽器原生捲動，不畫直向捲軸，畫面照整頁長度展開。只有局部橫向捲動（表格）才畫捲軸。
- 實例高度改變後，檢查實例是否被固定的 min/max height 裁掉內容（例如 Core header 固定 64）；需要時設定 min/max 讓內容完整顯示，底部留白和姊妹報表一致。

**對照規格與資料一致**
- 回報前，把「📌 userstory」驗收條件和「與另一個後台的差異」逐條對照每種裝置的畫面：頁首顯示哪些資訊、有沒有合計列、提示要不要出現、Tablet／Mobile 的捲軸……不符就修。
- 狀態決定顯示內容：待審核不顯示審核人與審核時間；已審核才顯示。平台後台（唯讀）頁首只顯示報表名稱與月份，關掉 Core header 的 Button 群組與審核資訊。
- 「操作前 → 操作後」的畫面與 User Flow 要是同一筆資料（例如審核 9 月後仍是 9 月），金額不變，只有狀態與審核資訊改變；審核時間要落在帳期結束之後。
- 用腳本驗算數字：每列投分−派彩對應應付／應收、合計列＝各列加總、數據總覽＝合計列、彈窗金額＝數據總覽；系統後台與平台後台同一月同一站點的數字也要一致。
- PC 數據總覽是多個獨立欄位實例，換資料時每個欄位都要換，不要只換第一個。

**表格配色**
- 特殊報表（如賠付、對帳）資料列不交錯配色，統一白底；合計列用明顯但仍屬 Core 變數的底色。

**版面與標籤**
- 情境標籤不能比畫面寬，否則 Grid 欄寬被撐開：Tablet 約 12 字內、Mobile 約 6 字內。
- Section 變大後檢查與相鄰 Section 是否重疊，依參照的 128 間距往右或往下重排；被推動的散件一起移動。
- Grid 內新增的格子直接 append（自動排位），並設定 `gridRowCount`。

**Light／Dark**
- Dark 由 Section 的變數模式提供，內容與 Light 相同；新元件要用變數綁定的顏色，截一張 Dark 確認。

**手機專用元件**
- PC 元件在手機上擁擠（Alert、彈窗、頁首資訊）時，做 Mobile 專用的候選元件，不要硬塞。
- 手機版彈窗的按鈕一律滿版（按鈕 `layoutSizingHorizontal=FILL`，兩顆就平分），包含提示類彈窗；所以手機版按鈕會比 PC／平板寬。這是 Daigu 的規範。
- 頁首資訊優先用 Core header 內建的列（和姊妹報表同排版），不要另外做資訊塊接在頁首下面。
- Core 元件缺少需要的欄位時，不要自己做候選元件繞過，先問 Daigu 要不要在 Core 補上。補的時候新增 boolean 屬性並預設關閉，讓既有畫面不受影響（例如 header Mobile 的 `Show 審核人--Mobile`）。Daigu 發布後再更新交付稿。

## Figma MCP 注意事項

- 先 create_session，之後每次呼叫都帶 sessionId。
- 每次 use_figma 的開頭都先 `setCurrentPageAsync` 到目標頁，否則可能改到別的頁（曾因此移動 Overview 頁的元件）。
- 一次載入太多頁會讓記憶體不足：每次最多處理約 3 頁。
- 在同一次呼叫裡刪掉元件的子層後，該元件實例的節點引用會失效；刪除和後續修改分成兩次呼叫。
- 隱藏的實例子層讀不到，改用元件屬性或 resetOverrides。
- 文字改成 FILL 寬度後要重設 `textAlignHorizontal`，否則會失去置中。
- 不可用 loadAllPagesAsync、setPluginData。換頁用 setCurrentPageAsync，只載入需要的 Page。
- 回傳值要小於 48KB。大量操作要分批（每次約 60 個實例以內），否則會逾時。拋錯會整批回滾，可以用來安全中止。
- 改文字前先 loadFontAsync。minWidth 等屬性在巢狀實例上可能無法覆寫，每個屬性各自包 try。
- 用 importComponentSetByKeyAsync 或 importComponentByKeyAsync 取元件。匯入失敗代表 Hub 那個元件沒發布：回報 Daigu 去發布，不要自己重畫。
- 不讀 componentPropertyDefinitions、不呼叫 getPublishStatusAsync，這兩個都會讓 Hub 出現大量待發布變更。
- 要判斷元件屬於 Hub 還是 Core：拿 componentSetKey／componentKey 對 `hub-manifest.json`，找不到就是 Core 或其他底層庫。
- 在實例內改了屬性後，不要在同一次呼叫回讀同一批文字節點（可能已失效）；先收集 id，再逐一取用。
- Grid frame 若是自動排位，不能用 setGridChildPosition。
- 實例裡被隱藏的子圖層，`children`、`findAll`、`getNodeByIdAsync` 都拿不到（回傳 null）。要重新顯示，改用元件屬性，或 `resetOverrides()` 後重設。
- 在同一次呼叫裡刪掉元件的子圖層後，它的實例節點會失效；刪元件內容和改實例要分成兩次呼叫。
- 每次呼叫開頭都要 `setCurrentPageAsync` 到目標頁，否則 `figma.currentPage.findAll` 可能找的是別的頁。

## 回報格式

- 做了哪些畫面：Section 名稱加 Figma 連結。
- 新候選元件清單和原因（若有）。
- Daigu 待辦，只列必須人工的：檢查畫面；有元件匯入失敗時去 Hub 發布。
- 不重述過程。
## 2026-12 新增注意事項（系統角色管理實作學到的）

- `resetOverrides()` 會把實例的 `layoutPositioning` 重設成 AUTO；對 ABSOLUTE 的黏欄（例：帳號列表右側「操作」欄）重設後，要把 positioning、x、y、尺寸還原。
- 批次換元件時排除祖先是 INSTANCE 的節點：黏欄實例裡也包著 row 實例，誤換會顯示錯誤內容。
- 跨頁可用 `clone()` 再 append 到另一頁節點；跨檔不行，要在本檔用 Hub 元件重建。
- 下拉展開被下一張卡蓋住時，父層設 `itemReverseZIndex=true`。
- Dark Section：clone Light 後，照現有 Dark Section 的 `explicitVariableModes` 逐一 `setExplicitVariableModeForCollection`。
- Hub 元件內容是平台版（例：personal-permission-overview）時，做系統版候選元件：detach Hub variant 保留外框，換成系統內容後 `createComponentFromNode` + `combineAsVariants`。
- 系統帳號沒有「帳號建立來源／平台」：用平台版 Hub 元件時要隱藏該欄（account-info-field、detail-info-row）。
