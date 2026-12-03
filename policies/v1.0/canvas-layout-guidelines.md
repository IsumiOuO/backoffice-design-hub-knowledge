# Backoffice Canvas Layout Guidelines v1.0
後台 Figma 設計稿排版與維護規範

## 1. 規範目的

本規範用於維護後台系統 Figma 設計稿的畫布排列、Section 管理、Frame 對齊及列表操作欄位定位。

主要目標：
- 維持跨檔案、跨功能、跨裝置的排版一致性。
- 保留原有設計稿的資訊架構與操作順序。
- 避免 Section 內容溢出及相互重疊。
- 避免畫布過度向單一方向延伸。
- 降低後續人工及 AI 維護設計稿的成本。

本規範主要管理 Figma Canvas Layout，不等同於產品 UI Design System。

## 2. 基本修改原則

1. 優先整理既有設計稿，不重新建立畫面。
2. 不修改原始文字內容。
3. 不任意修改產品 UI 內部的排版、樣式及間距。
4. 不解除 Component Instance 關聯。
5. 不任意修改 Main Component、Component Set 或 Variant 內部結構。
6. 保留既有 Auto Layout，優先透過其屬性調整排列。
7. 保留原始畫面尺寸，不為了對齊而縮放或拉伸畫面。
8. 不修改 Prototype 的互動及連線邏輯。
9. 不修改封存、歷史版本、Sketch、Wireframe、隱藏及鎖定的設計稿。
10. 無法辨識用途的特殊排列，先保留並列出原因。

## 3. 畫布間距定義

所有數值單位均為 px。

| 名稱 | 數值 | 使用情境 |
|---|---:|---|
| Canvas / Label | 12 | 小型狀態標籤與元件 |
| Canvas / Item | 36 | 同類 Frame、同類元件、子 Section |
| Canvas / Breakpoint | 64 | Breakpoints 尺寸展示 |
| Canvas / Group | 128 | 功能分類、操作情境及主題分組 |
| Canvas / Independent | 256 | 獨立功能、流程群組或大型區域分隔 |

不同層級應使用對應的間距，不應僅為了視覺整齊而全部套用相同數值。

256 px 為新增建議規格，非所有既有設計稿的強制要求。

## 4. Section 內距

| 類型 | Padding |
|---|---:|
| 標準 Section | 100 |
| 緊湊型 Section | 80 |
| 小型展示 Section | 48 |
| Breakpoints Section | 32 |

規則：
- 一般主要設計稿優先使用 100 px。
- 原本使用 80 px 且具有一致規律者，維持 80 px。
- 48 px 適用於未來新增的小型展示區，不強制追溯修改。
- Section 外框應完整包含其子圖層。
- 內容尺寸變更後，應重新計算 Section 邊界。
- 不應透過縮小內容使其符合 Section。
- 若需要移動 Section 外框，應維持子圖層原有的相對位置。

Section 尺寸計算：

Width = 內容最右側邊界 + 右側 Padding

Height = 內容最底部邊界 + 底部 Padding

以上公式假設內容已依指定的左側及頂部 Padding 定位。

## 5. 主要功能區排列

同一 Page 中的主要功能可包含：

- 畫面內容組件
- 元件
- 其他狀態呈現
- 主要設計稿
- User Flows / Story
- 資訊改動說明
- 快捷導覽

各檔案原本的分類順序應優先保留。

規則：
- 同一功能內的大型分類 Section 間距為 128 px。
- 同一排列列的 Section 頂部對齊。
- 同一排列欄的 Section 左側對齊。
- 不強制要求所有 Section 寬度及高度相同。
- 當單一方向延伸過長時，優先重新分配橫向與垂直空間。
- 不因縮短畫布而改變功能之間的閱讀順序。

## 6. PC / Tablet / Mobile 排列

標準排列順序：

Light--PC → Light--Tablet → Light--Mobile

Dark--PC → Dark--Tablet → Dark--Mobile

規則：
- 同一主題內的裝置 Section 水平間距為 36 px。
- 同一主題內的裝置 Section 頂部對齊。
- Light 位於上方，Dark 位於下方。
- Light 與 Dark 的垂直分組間距為 128 px。
- 相同裝置的 Light / Dark Section 左側對齊。
- 保留原有裝置畫面尺寸。
- Breakpoints 或已有明確 64 px 規律的區域可保留原有規則。

常見設計畫面基準寬度：
- PC：1600 px
- Tablet：768 px
- Mobile：360 px

上述尺寸為既有設計稿常用值，不代表所有 Frame 必須強制調整至該尺寸。

## 7. Section 內部 Frame 排列

### 7.1 單排排列

- 水平間距：36 px。
- 頂部對齊。
- 依照原有狀態及操作順序排列。

### 7.2 單列排列

- 垂直間距：36 px。
- 左側對齊。
- 不強制統一 Frame 高度。

### 7.3 多列、多欄排列

- 水平間距：36 px。
- 同類畫面的垂直間距：36 px。
- 不同操作分類的垂直間距：128 px。
- 每列 Frame 頂部對齊。
- 下一列位置依前一列最高內容的底部計算。
- 固定欄式排列時，下一欄位置依前一欄最寬內容計算。
- 不因 Frame 高度不同而採用垂直置中。
- 不得產生畫面、標題及其他子圖層的重疊。

### 7.4 單一容器 Frame

若 Section 內只有一個容器 Frame，且其內部包含完整流程、比較畫面或表格展示，應視為一個完整的排版單位。

不應僅因容器 Frame 尺寸較大或名稱不同，就判定為排版異常。

## 8. 標題與畫面

主要說明標題至對應畫面的間距：36 px。

小型狀態標籤至對應元件的間距：12 px。

規則：
- 標題與其對應畫面視為同一排版單位。
- 移動畫面時應同步維護標題的相對位置。
- 獨立畫面標題預設水平置中於對應畫面。
- 段落式說明可保留左側對齊。
- 不得讓標題進入上一列畫面範圍。
- 當標題寬度大於畫面寬度時，應以兩者合併後的實際邊界計算間距。

## 9. 元件及狀態展示

- 同類元件間距：36 px。
- 不同元件分類間距：128 px。
- 同排元件頂部對齊。
- 同列元件左側對齊。
- Light / Dark 的對應元件應維持相同排列順序。
- Default、Hover、Active、Disabled 等狀態保留既有語意順序。
- 元件展示用 Section 應完整包含 Component Set 的實際尺寸。
- 不強制修改 Component Set 內部原有的 Variant 排列間距。

## 10. User Flow 與特殊排列

User Flow 應優先維護資訊關係，而不是追求所有間距數值一致。

建議：
- 無箭頭的同類連續畫面：36 px。
- 需要箭頭及操作說明的流程畫面：128 px。
- 不同操作情境：128 px。
- 獨立流程群組：256 px。

以下情況允許例外：
- 分支式流程。
- 有意義的置中排列。
- 多畫面共同對應同一個標題。
- 流程箭頭及連線需要額外空間。
- 不同尺寸畫面的比較展示。
- 特殊操作情境。
- 刻意留白的區域。

若 Light / Dark 均使用相同的特殊間距，應優先視為可能的既有設計意圖，而不是直接修正。

目前已發現的特殊間距包含 60、63、111 px。這些屬於既有例外，不是一般排版的預設值。

## 11. Auto Layout 排列設定

針對畫布上用於排列多個設計稿的 Auto Layout 容器，建議：

| 屬性 | 設定 |
|---|---|
| Layout Direction | Horizontal 或 Vertical |
| Wrap | 視多列排列需求啟用 |
| Item Spacing | 36 px |
| Row Spacing | 36 px |
| 不同分類 Row Spacing | 128 px |
| Primary Axis Alignment | Start |
| Counter Axis Alignment | Start |
| 容器寬度 | Fixed 或依內容 Hug |
| 容器高度 | 優先 Hug Contents |

注意：

上述設定適用於設計稿展示容器，不得直接套用至產品 UI 內部所有 Auto Layout。

## 12. 避免畫布超出滾動範圍

若大量高型畫面造成 Figma 畫布過度向下延伸：

1. 保留所有原始畫面及狀態順序。
2. 增加展示容器的排列欄數。
3. 使用 Horizontal Auto Layout + Wrap。
4. 水平及垂直間距維持 36 px。
5. 每列採頂部對齊。
6. 將主要功能區改為合理的多欄排列。
7. 重新計算所有相關 Section 尺寸及位置。
8. 確認沒有新增重疊或內容溢出。

可依畫面高度與數量選擇 2 至 4 欄，必要時使用更多欄位，但不應造成另一方向過度延伸。

不得透過縮放產品畫面、刪除內容或縮減實際 UI 高度改善畫布範圍。

## 13. 列表「操作」欄位定位

適用於具有固定右側操作欄位及垂直滾動條的列表。

| 屬性 | 規格 |
|---|---|
| 欄位寬度 | 40 px（Hug） |
| 距離表格右側 | 16 px |
| 距離垂直滾動條 | 5.5 px |
| Layout Positioning | Absolute |
| Horizontal Constraint | Right / MAX |
| Vertical Constraint | Top / MIN（2026-12-03 改：原 Bottom／MAX，卡片撐高後操作欄會掉到表格下方） |
| 頂部 | 與 Header 對齊 |
| 底部 | 與最後一列對齊 |

定位計算：

Action X = Content X + Content Width − 16 − Action Width

Action Y = Header Y

Scrollbar Gap = Scrollbar Left − Action Right

Scrollbar Gap 應為 5.5 px。

計算前必須確認所有座標使用相同的父層座標系統。

操作欄位必須依照實際表格寬度定位，不可將某一裝置的固定 X 座標直接複製到其他裝置。

適用前應確認：
- Header 與 Content 結構相符。
- 表格右側 Padding 為 16 px。
- 操作欄位確實屬於固定右側欄位。
- 滾動條位置與參考規則相符。

不適用：
- 一般表格內的操作按鈕。
- 多按鈕操作欄位。
- 116 px 等不同寬度的操作欄位。
- 庫存管理中的特殊操作組件。
- 隱藏的操作欄位。
- 獨立元件展示。

## 14. AI 修改執行流程

### Step 1 — Audit

先讀取指定檔案或 Page，取得：
- Section 階層。
- Frame 尺寸及相對位置。
- Auto Layout 設定。
- 同層圖層間距。
- Section 內容邊界。
- 操作欄位與滾動條結構。
- 可見性及鎖定狀態。

### Step 2 — Classify

區分為：
- 一般排列。
- 多列、多欄排列。
- 附標題的畫面。
- 元件展示。
- 單一容器。
- User Flow。
- 特殊排列。
- 不應修改的圖層。

### Step 3 — Plan

先計算預期座標及 Section 尺寸，再進行實際修改。

應確認：
- 修改後不會產生新的重疊。
- 不會破壞原有資訊關係。
- 不會改變實際產品畫面尺寸。
- 不會破壞元件及 Prototype 關聯。

### Step 4 — Execute

優先修改：
- Section 的 X、Y、Width、Height。
- 展示 Frame 的 X、Y。
- 展示容器的 Auto Layout、Wrap、Alignment、Spacing。
- 符合規範的固定操作欄位定位。

避免修改實際 UI 內部圖層。

### Step 5 — Verify

修改後重新讀取實際圖層資料。

驗證項目：
- Section 內容是否完整包含。
- 同層 Section 是否互相重疊。
- Frame 是否正確對齊。
- 間距是否符合指定規則。
- Light / Dark 是否維持對應排列。
- 操作欄位是否符合右側及滾動條間距。
- 原始畫面尺寸是否維持。
- 是否有新增的異常或溢出。

若工具執行逾時，不得直接宣稱修改完成，必須重新讀取設計稿確認實際寫入結果。

### Step 6 — Report

回報：
- 已檢查的檔案及 Page。
- 已修正的 Section 數量。
- 已修正的 Frame 或操作欄位數量。
- 驗證結果。
- 未修改的特殊區域及原因。
- 尚未完成或無法驗證的項目。

應明確區分程式化幾何驗證與實際截圖視覺驗證。

## 15. 最終判定原則

一致性優先於隨意排列。

資訊關係優先於間距數值。

保留原始設計優先於強制整齊。

已確認的排版異常應修正；具有合理設計意圖的例外應保留並記錄。

AI 不得為了達成統一排版而重新設計產品介面。