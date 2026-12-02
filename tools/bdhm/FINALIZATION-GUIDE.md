# 五檔索引收尾操作表

適用檔案：Core Components Hub、Reference Screens 01–04。

## A. 安全清理前

1. 在五個 Figma 檔案各建立一個 Version History 存檔點，例如「五檔重整完成、清理前」。
2. 安裝 Backoffice Design Hub Manager v1.1.29。
3. 使用既有 `hub-manifest.json` 離線重建機器索引 ZIP，取得新版 `hub-manifest.json`；ZIP 不包含人工治理文件。
4. 建議下載後立即改名為 `core-hub-manifest.json`、`ref-01-hub-manifest.json`～`ref-04-hub-manifest.json`，避免混淆。
5. 在任一檔案的「五檔跨檔總索引」依序匯入五份 manifest；不必先清除總索引，同一 fileCode 會取代舊資料。

## B. 執行驗證後安全清理

1. 依序打開 core、ref-01、ref-02、ref-03、ref-04。
2. 進入「資產總覽 → 遷移與安全清理工作區」，按「分析目前檔案並建立批次」。
3. 「跨檔搬移」應為 0；若仍有搬移，先完成貼入並重新匯出目標 manifest，不要清理。
4. 在「驗證後安全清理」可先按「先選取核對」，確認後按「移到 99_淘汰」。
5. 插件只會把來源副本移到 `99_淘汰 / Deprecated`，不會刪除。若有本地元件仍被 Instance 使用，Master 會留在 99 並保留連線。
6. 若顯示「manifest-too-old」或「coverage-mismatch」，不要強制處理：前者需用 v1.1.29 從既有 manifest 離線重建，後者表示目標檔仍缺少 variant。

## C. 五檔歸零驗收

1. 五個檔案清理後，各自再次匯出 Hub 智庫。
2. 在任一檔案依序更新五份 manifest。
3. 驗收條件：`跨檔重複 0 個`、`重整建議 0 筆`。
4. `99_淘汰 / Deprecated` 仍會出現在單檔 manifest 與 Markdown，供復原與稽核；它不會再計入跨檔活躍重複。

## D. 智庫定版

1. 每個檔案逐 Page 使用「掃描目前 Page」修正待處理項目；Core 不需要為定版強制執行「掃描全部資產」。
2. 確認正式 Family 已核准，且 AI 使用資格為 `allowed`、`reference-only` 或 `blocked`。
3. 切到本次有修改的每個 Page，按「增量更新目前 Page」。Guide 會自動改為精簡 Page／模組摘要；不需全檔重掃。
4. 各檔最後再匯出一次 Hub 智庫，保存 manifest、Markdown 與五檔重整計畫；建議加上日期與檔案代號。
5. 再建立 Version History 存檔點，例如「五檔智庫 v1 定版」。

## E. 後續維護規則

- 新畫面一律先進 `06_待整理 / Intake`，完成分類、Family、裝置、Theme、State、功能說明、核准與 AI 使用資格後，再移到正式 Page。
- 只要某一檔有變更，只需重新匯出該檔 manifest，回到任一檔更新該一份；不必每次重匯五份。
- `99_淘汰` 至少保留一個版本週期。仍有 Instance 依賴的本地元件應長期保留，不要直接刪除。
- 每次大量搬移後才做完整五檔歸零驗收；日常小變更以單檔增量更新為主。

## F. Core 大型 Page 與五檔職責

1. Core 的 `04_功能元件 / Feature Components` 若超過 100 個頂層功能區，到 Design Hub 將上限設為 100，重複按「分出下一個 Page」，直到原 Page 低於上限。
2. 插件會建立 `04_功能元件 / Feature Components · 分頁 2、3…`；分頁後在原 Page 與各新分頁各按一次「增量更新目前 Page」。
3. 不要在記憶體接近上限時按「重新排版所有 Hub Page」。分頁完成後，如需整理座標，逐頁使用「重新排版目前 Page」。
4. 在任一檔更新五份 manifest 後，查看自動產生的「五檔職責表」；它會列出每檔唯一主責的主要模組與功能範例。回到各檔按「套用為本檔收錄範圍」，完成五檔定義。
