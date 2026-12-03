# Hub 收錄紀錄：平台後台營運總覽候選元件（2026-12-03）

給原帳號：請依此更新智庫（無 GitHub 模式，產出完整新版檔案）。

## 對應 repo 檔案
- `core/v1.0/review-queue.md`：新增 RQ-2026-12-03-05（見 RQ-2026-12-03-plugin.md），RQ-2026-12-03-04 狀態改為已發布。
- `core/v1.0/migration-history.md`：新增下方「收錄紀錄」一節。
- `knowledge/hub-components-allowed-*.md`：新增下方 5 列（feature、allowed）。
- hub-manifest：請 Daigu 用插件離線匯出重建，不手寫。

## 收錄紀錄

- 日期：2026-12-03
- 來源：平台後台 - 營運總覽（JwNQ775zxGVF3ZKD1xG8Fo）／元件 Section「元件--營運總覽--Light」
- 掃描：scan-bdhm-f8fa6c31（Review JSON：review-platform-overview-candidates.json）
- Hub 位置：`04_功能元件 / Feature Components`
- 指紋比對：Hub 與來源 21 個 variant 的尺寸、圖層型別統計、文字、變數綁定數全部一致；update-status 內圖示仍引用 Core `Alert/error`。
- 狀態：approved、aiUsage allowed、已發布、已加入 Hub 指紋索引。
- 未收錄：overview-section-header（D-6，區域元件，不收 Hub）。

| canonicalId | 類型 | key | Hub node | 中文名 | sourceLayer | 說明 |
|---|---|---|---|---|---|---|
| platform-overview-kpi-card | set | dc21d03a891104a17f044f9bda5aae3afba9c1e1 | 487:27196 | 營運總覽指標卡 | feature | 單一指標（項目、數值、說明）；狀態 Default／載入中；未取得數值顯示「-」。 |
| platform-overview-update-status | set | e9883a42d0136ab07622a6aa72cc3f21be6914e8 | 487:27206 | 營運總覽資料更新狀態 | feature | 資料更新時間；狀態 Default／更新失敗／資料延遲（10 分鐘，暫定）。 |
| platform-overview-trend-chart | set | cc0d7375da416d21d5d18678983ce4dc7e4e2d1d | 487:27215 | 營運總覽趨勢圖 | feature | 交易總額折線；區間 今日／昨日／近7日／近30日 × 狀態 Default／無交易／未取得／載入中 × 裝置 PC（Tablet 共用）／Mobile，共 14 variant。 |
| platform-overview-table-skeleton | component | 07752084ef1c9f80da0741d05fd6bb163e3f798d | 487:27511 | 站點表現載入骨架 | feature | 表頭下方 3 列骨架資料列。 |
| platform-overview-trend-tooltip | component | ab5a5ac9bb8dfe9c032fdddee6204eecefc958da | 487:27524 | 趨勢圖滑過提示 | feature | 時間區段＋交易總額（暫定，待 D-13）。 |

## 其他同日 Hub 異動
- `report-column-header` 新增 variant 值 站點／交易總額／交易筆數（RQ-2026-12-03-04，已發布）。
- `create-role-information`／`edit-role-information` 提示文字改填滿＋換行（系統角色審查修正）。
- Hub 累積約 228 筆插件造成的假「已修改」：抽樣 8 筆，7 筆與已發布版完全相同，review-dialog-data-cell 時間／金額格寬 255→256（1px）。根因與修正要求見 RQ-2026-12-03-05。

## 交付稿換成 Hub（已完成 2026-12-03 15:21）
- 插件 v1.3.4「換成 Hub」：有效 Page = Key Screens 🔖v0.1.0-20260714；5 組 sets 全部 sourceRef+fingerprint 吻合，共換 437 個實例（61 個位於隱藏圖層未逐一比對），保留本地 0。執行前版本紀錄「BDHM 換成 Hub 前 2026-12-03 07:21」。
- unmatched：overview-section-header（221 實例），依 D-6 保留本地。
- Claude 複查：HM 內 kpi-card 240、update-status 56、trend-chart 48、table-skeleton 6 皆為 Hub 實例；整頁已無本地候選實例。
- 站點表現表頭 144 個實例改用 report-column-header 新值 站點／交易總額／交易筆數，移除「商戶」「投分」文字覆寫；寬度不變，PC／Mobile／Dark 截圖確認。
- 待 Daigu：插件「封存未使用的本地元件」封存 5 個已無人使用的本地候選元件。
