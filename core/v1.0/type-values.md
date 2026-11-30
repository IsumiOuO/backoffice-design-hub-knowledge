# Type／類型 Variant 值一覽

> 由 `scripts/generate-type-values.mjs` 從 `hub-manifest.json` 產生，請勿手動編輯。重新產生：`node scripts/generate-type-values.mjs`。

Type 的值由各 Component Set 自己定義（見 `naming-standard.md`「必須由各 Component Set 個別定義的值」）。生成畫面時，以本表或 Figma 實際的 variantOptions 為準，不得把 A 元件的值套到 B 元件。

共 143 個元件。屬性名稱：`類型` 109 個、`type` 34 個、`Type` 0 個。

| canonicalId | 名稱 | 屬性 | 預設值 | 全部值 |
|---|---|---|---|---|
| `account-enabled-status-filter` | 帳號啟用狀態篩選 | `類型` | 顯示全部帳號啟用狀態 | 顯示全部帳號啟用狀態、已啟用、已停用 |
| `account-form-action-button` | 帳號表單操作按鈕 | `類型` | 確認編輯 | 確認編輯、確認新增、取消 |
| `account-info-field` | 帳號資訊欄位 | `類型` | 通常 | 通常、標籤、有啟用、未啟用 |
| `account-management-table-header` | 帳號管理列表表頭 | `類型` | Default | Default |
| `account-operation-result` | 帳號操作結果 | `類型` | 新增 | 新增、編輯、啟用、停用、刪除、重置雙重驗證結果 |
| `account-table-action-item` | 表格操作項目 | `類型` | 編號 | 編號 |
| `add-account-button` | 新增帳號按鈕 | `類型` | 新增帳號 | 新增帳號 |
| `add-role-button` | 新增角色按鈕 | `類型` | 新增角色 | 新增角色 |
| `add-sell-price-mobile` | 新增價格（Mobile） | `類型` | 無 | 無 |
| `ai-event-settlement-button` | AI 事件結算按鈕 | `type` | 事件結算 | 事件結算 |
| `authenticator-status-message` | 驗證器啟用訊息 | `類型` | 已啟用 | 已啟用、尚未啟用 |
| `bet-history-detail-dialog` | 投分歷史詳細資訊 | `類型` | Rush Hour | Rush Hour、二元-lose結算、二元-賣出市價 |
| `bet-history-table-header` | 投分歷史表頭 | `類型` | Default | Default |
| `cross-site-compensation-table-header` | 跨站賠付報表表頭 | `類型` | Default | Default |
| `current-sell-quantity` | 目前掛賣量 | `類型` | 無 | 無 |
| `current-sell-quantity-mobile` | 目前掛賣量（Mobile） | `類型` | 無 | 無 |
| `date-time-value` | 日期時間 | `類型` | Default | Default |
| `detail-info-content` | 詳細資訊內容 | `類型` | 文字 | 文字、文字(特殊)、數值、盈虧-正、盈虧-負、時間、Yes、No、Up、Down、帳號狀態、雙重驗證狀態、身份組、平台/遊戲商 |
| `edit-parameter-button` | 編輯參數按鈕 | `type` | 編輯參數類別 | 編輯參數類別 |
| `edit-parameter-category-button` | 編輯參數類別按鈕 | `type` | 編輯參數類別 | 編輯參數類別 |
| `event-card-review` | 事件卡片預覽 | `type` | sport | sport、topic |
| `event-date-time-value` | 日期時間 | `類型` | Default | Default |
| `event-form-action-button` | 事件表單操作按鈕 | `type` | 確認新增事件 | 確認新增事件、確認編輯事件、教學指引、儲存編輯內容、儲存所有編輯內容、AI生成所有翻譯、上傳圖片、清空所有內容、移除圖片、AI生成其他語系翻譯、新增級距、回復預設值、儲存編輯、回復參數預設值、新增選項、匯入AI建議議題、新增選項事件、執行推算、批次更新參數 |
| `event-identifier-and-value` | 編號與數值 | `類型` | 編號 | 編號、無編號、系統編號、無系統編號、數值、無數值、盈虧-正、盈虧-負、無盈虧、名稱、名稱(特殊)、無名稱、Yes、No、Up、Down、無方向 |
| `event-image-cell` | 事件圖片資料格 | `類型` | sport | sport、topic |
| `event-list-action-group` | 列表操作按鈕組 | `type` | 批次下架 | 前台上架顯示設定、詳細數據顯示、批次下架、批次上架 |
| `event-list-row-action-button` | 事件列表操作按鈕 | `type` | 更多操作 | 更多操作、編輯事件、版本控管 |
| `event-list-tab` | 事件列表頁籤 | `type` | left | left、right |
| `event-main-category-image-action-button` | 主類別圖片操作按鈕 | `type` | 上傳圖片 | 上傳圖片、移除圖片、刪除圖片、儲存設定 |
| `event-main-category-image-mode-tabs` | 圖片編輯／列表模式切換 | `type` | 上傳圖片 | 上傳圖片、圖片列表 |
| `event-main-category-row-actions` | 事件主類別列操作 | `type` | 已掛載次類別列表 | 編輯主類別、已掛載次類別列表、編輯次類別 |
| `event-metric-item` | 詳細數據項目 | `類型` | 投分中事件數 | 投分中事件數、等待投分事件數、結算中事件數、結束投分事件數 |
| `event-metrics-row` | 詳細數據列 | `類型` | pc&tablet | pc&tablet、mobile |
| `event-profit-loss-detail-dialog` | 事件損益詳細資訊 | `類型` | Rush Hour | Rush Hour、二元-投分中、二元-等待中 |
| `event-profit-loss-row-action-menu` | 列操作選單 | `類型` | 編號 | 編號 |
| `event-profit-loss-table-header` | 事件損益表頭 | `類型` | Default | Default |
| `event-report-l1-table-header` | 事件報表 L1 表頭 | `類型` | Default | Default |
| `event-report-l2-table-header` | 事件報表 L2 表頭 | `類型` | Default | Default |
| `event-report-l2-table-row` | 事件報表 L2 資料列 | `類型` | 白底 | 白底、黑底 |
| `event-report-l3-table-header` | 事件報表 L3 表頭 | `類型` | Default | Default |
| `event-report-l4-table-header` | 事件報表 L4 表頭 | `類型` | Default | Default |
| `event-report-l4-table-row` | 事件報表 L4 資料列 | `類型` | 白底 | 白底、黑底 |
| `event-review-action-button` | 事件審核操作按鈕 | `type` | 審核事件 | 編輯事件、審核事件 |
| `event-status-tabs` | 事件狀態分頁 | `type` | 已上架事件 | 已上架事件、未上架事件、待結算事件 |
| `event-subcategory-action-button` | 事件次類別操作按鈕 | `type` | 編輯參數類別 | 編輯參數類別、查看主類別、編輯主類別 |
| `event-subcategory-selector` | 掛載事件次類別選擇器 | `type` | empty | empty、full |
| `force-refund-event-display` | 退款事件資訊 | `類型` | 強制退款 | 強制退款 |
| `identifier-and-value` | 編號與數值 | `類型` | 編號 | 編號、無編號、系統編號、無系統編號、數值、無數值、盈虧-正、盈虧-負、無盈虧、名稱、無名稱、Yes、No、Up、Down、無方向 |
| `identifier-value-cell` | 編號與數值 | `類型` | 編號 | 編號、無編號、系統編號、無系統編號、數值、無數值、盈虧-正、盈虧-負、無盈虧、名稱、無名稱、Yes、No、Up、Down、無方向 |
| `image-list-action-button` | 圖片列表操作按鈕 | `type` | 查看大圖 | 查看大圖、編輯路徑、儲存設定--尚未異動資料、刪除圖片 |
| `image-path-row-action-button` | botton--編輯參數類別 | `type` | 編輯路徑 | 編輯路徑、查看大圖 |
| `import-topic-button` | 匯入議題按鈕 | `type` | 匯入議題 | 匯入議題 |
| `inventory-change` | 庫存變化 | `類型` | 新增價格及數量 | 新增價格及數量、編輯數量 |
| `inventory-edit-listing-button` | 編輯掛賣按鈕 | `type` | 編輯掛賣 | 編輯掛賣 |
| `inventory-management-overview` | 庫存管理概況 | `類型` | 少量掛賣 | 少量掛賣、大量掛賣、新增價格、編輯原有掛賣、查無資料結果、尚未分配庫存 |
| `inventory-price-and-option-count` | 價格及選項數量 | `類型` | 選項數量 | 選項數量、價格 |
| `inventory-total-stock-data` | 總庫存數據 | `類型` | 事件庫存檢視 | 事件庫存檢視、庫存管理 |
| `main-event-action-button` | 主事件操作按鈕 | `type` | 更多操作 | 更多操作、編輯事件、確認上架、查看結果 |
| `member-order-header` | 會員訂單紀錄表頭 | `類型` | Default | Default |
| `member-order-refresh-button` | 重新整理按鈕 | `類型` | 重新整理 | 重新整理 |
| `merchant-event-bulk-visibility-actions` | 批次顯示／隱藏按鈕組 | `type` | 批次隱藏 | 批次隱藏、批次顯示 |
| `merchant-member-cell` | 商戶名稱與會員編號 | `類型` | 兩者皆有 | 兩者皆有、僅有商戶名稱、僅有會員編號 |
| `merchant-publish-result-dialog` | 發佈結果彈窗（Light） | `類型` | 成功 | 成功、失敗 |
| `merchant-publish-result-dialog-dark` | 發佈結果彈窗（Dark） | `類型` | 成功 | 成功、失敗 |
| `mobile-event-detail-row` | 手機主事件資料列 | `類型` | 已被投分 | 單選項、多選項、已被投分、尚未投分、投分中、尚未過期、已過期、無 |
| `mobile-option-event-detail-row` | 手機選項事件資料列 | `類型` | 7天以上 | 尚未過期、7天以上、7天以內、已結束、無、已過期、已被投分、尚未投分、投分中、單選項 |
| `mobile-published-option-event-card` | 手機已上架選項事件卡片 | `類型` | 投分中 | 投分中、等待投分、結算中、已結算 |
| `modification-and-review-info` | 修改與審核資訊 | `類型` | 修改 | 修改、審核 |
| `modification-review-info-row` | 修改審核資訊列 | `類型` | 最後修改者 | 最後修改者、最後修改時間、審核者、審核時間 |
| `occupied-inventory-change-editing` | 佔用總庫存變化（編輯掛賣） | `類型` | 無 | 無 |
| `occupied-total-inventory` | 佔用總庫存 | `類型` | 少量掛賣 | 少量掛賣、大量掛賣 |
| `option-event-action-button` | 選項事件操作按鈕 | `type` | 更多操作 | 更多操作、編輯事件、確認上架、查看結果 |
| `option-event-data` | 選項事件資料 | `類型` | 尚未投分 | 尚未投分、投分階段 |
| `option-event-list-pre-wager` | 選項事件列表（尚未投分） | `類型` | 等待上架 | 等待上架 |
| `option-event-list-wager-phase` | 選項事件列表（投分階段） | `類型` | 投分中 | 投分、投分中、等待投分、結算中、已結算 |
| `order-action-cell` | 操作欄位 | `類型` | 編號 | 編號 |
| `order-detail-content-cell` | 詳細資訊內容 | `類型` | 文字 | 訂單類型、訂單狀態、文字、文字(特殊)、數值、盈虧-正、盈虧-負、時間、Yes、No、Up、Down |
| `order-detail-dialog` | 詳細資訊彈窗 | `類型` | Rush Hour | Rush Hour、二元-Yes、二元-No |
| `order-detail-text-cell` | 文字儲存格 | `類型` | Default | Default |
| `order-status-cell` | 訂單狀態 | `類型` | Finished | Error、Finished、Failed、Canceled |
| `order-time-cell` | 時間 | `類型` | Default | Default |
| `order-type-filter` | 全部訂單類型 | `類型` | 全部訂單類型 | 全部訂單類型、Rush Hour、買入/市價、買入/限價、賣出/市價、賣出/限價、Lose/結算、Win/結算、退款 |
| `overview-time-field` | 總覽時間欄位 | `類型` | 時間 | 時間 |
| `parameter-setting-content` | 參數設定內容 | `type` | 手續費設定 | 手續費設定、投注限制、流動性參數、買單檔次 (0-100%)、Netwin 盈利抽成、Rush Hour 計時設定 |
| `parameter-update-button` | 參數更新按鈕 | `type` | 參數更新 | 參數更新 |
| `password-requirement-alert` | 密碼規則提示 | `類型` | 至少 8 個字元，密碼須包含英文「大小寫」字母及數字，且不可與初始密碼相同。 | 至少 8 個字元，密碼須包含英文「大小寫」字母及數字，且不可與初始密碼相同。（像整句文字，建議改用 TEXT 屬性） |
| `password-reset-dialog-secondary-button` | 重設密碼對話框次要按鈕 | `類型` | 返回 | 返回、確認重設、返回登入 |
| `password-reset-flow-action-button` | 密碼重設流程操作按鈕 | `類型` | 返回 | 返回、驗證身分、返回登入、確認重設 |
| `permission-global-toolbar` | 權限全域工具列 | `類型` | 顯示全部頁面權限 | 顯示全部頁面權限、單頁 |
| `permission-operation-result` | 權限操作結果 | `類型` | 儲存 | 儲存、還原上次操作、權限設定提醒 |
| `permission-section-title` | 權限區塊標題 | `類型` | 權限概況 | 權限概況、其他權限頁面 |
| `permission-settings-tabs` | 權限設定分頁 | `類型` | 設定權限頁面 | 設定權限頁面、權限摘要頁面 |
| `permission-text-cell` | 權限文字欄位 | `類型` | 預設 | 預設、重點提示 |
| `personal-operation-result` | 個人設定操作結果 | `類型` | 編輯 | 編輯、重置雙重驗證結果 |
| `platform-reconciliation-report-table-header` | 平台對帳報表表頭 | `類型` | Default | Default |
| `qr-code-regenerate-alert` | 重新產生 QR Code 提示 | `類型` | 重新產生 QR Code 後，先前的金鑰會立即失效。 | 重新產生 QR Code 後，先前的金鑰會立即失效。（像整句文字，建議改用 TEXT 屬性） |
| `reconciliation-report-table-header` | 對帳報表表頭 | `類型` | Default | Default |
| `report-date-time` | 報表日期時間 | `類型` | 單一日期 | 單一日期、日期範圍 |
| `report-detail-content` | 詳細資訊內容 | `類型` | 文字 | 事件狀態、訂單狀態、訂單類型、文字、文字(特殊)、數值、盈虧-正、盈虧-負、時間、Yes、No、Up、Down、Orderbook、Rush Hour、Unsettled、Settled、Cancelled |
| `report-identifier-and-value` | 報表編號與數值 | `類型` | 編號 | 編號、無編號、系統編號、無系統編號、數值、無數值、盈虧-正、盈虧-負、無盈虧、名稱、名稱(特殊)、無名稱、Yes、No、Up、Down、無方向、時間、%數、商戶/會員 |
| `report-single-date-time` | 報表單一日期時間 | `類型` | 單一日期 | 單一日期 |
| `reselect-event-button` | 重新選擇事件按鈕 | `type` | 重新選擇事件 | 重新選擇事件 |
| `review-dialog-data-cell` | 審核視窗資料格 | `類型` | 項目名稱 | 項目名稱、時間、金額 |
| `review-dialog-data-table` | 審核視窗資訊框 | `類型` | 編輯結帳匯率 | 編輯結帳匯率、確認審核資訊、跨站賠付審核資訊 |
| `review-info-content` | 審核資訊內容 | `類型` | 內容 | 內容、使用者 |
| `role-delete-result` | 刪除角色結果 | `類型` | 刪除 | 刪除 |
| `role-filter` | 角色篩選 | `類型` | 顯示全部角色 | 顯示全部角色、最高管理員、客服人員 |
| `role-group-filter` | 身份組篩選 | `類型` | 顯示全部身份組 | 顯示全部身份組、營運人員、客服人員 |
| `role-management-table-header` | 角色管理列表表頭 | `類型` | Default | Default |
| `role-save-result` | 角色儲存結果 | `類型` | 新增 | 新增、編輯 |
| `sell-action-cell` | 掛賣操作欄 | `類型` | 通常 | 編輯、通常 |
| `sell-data-row` | 掛賣數據列 | `類型` | 目前掛單量 | 掛賣量變化、佔用總庫存變化、已佔用總庫存、異動時間、目前掛單量 |
| `sell-detail-data` | 掛賣詳細數據 | `類型` | Default | Default、少量掛賣、大量掛賣 |
| `sell-input-field` | 掛賣輸入欄位 | `類型` | 輸入掛單量 | 輸入掛單量、請輸入價格 |
| `sell-last-modified-time` | 最後異動時間 | `類型` | 顯示時間 | 顯示時間、無顯示 |
| `sell-list-action-button-pc` | 掛賣列表操作按鈕（PC） | `type` | 編輯 | 編輯、刪除、確認編輯、最大值、取消 |
| `sell-list-action-button-pc-legacy-subset` | 掛賣列表操作按鈕（PC，舊子集） | `type` | 編輯 | 編輯、刪除、確認編輯、取消 |
| `sell-list-header` | 掛賣列表表頭 | `類型` | 庫存管理 | 庫存管理 |
| `sell-management-result-states` | 掛賣新增／編輯／刪除結果狀態 | `類型` | 新增 | 新增、編輯、刪除 |
| `sell-order-sort-filter` | 排序篩選 | `類型` | 掛賣價格：低到高 | 掛賣價格：低到高、掛賣價格：高到低、掛賣量：少到多、掛賣量：多到少、最近調整：舊到新、最近調整：新到舊 |
| `sell-price-data-desktop` | 掛賣價格數據（Desktop） | `類型` | 掛賣中 | 掛賣中、新增掛賣、編輯原有掛掛賣 |
| `sell-price-data-mobile` | 掛賣價格數據（Mobile） | `類型` | 掛賣中 | 編輯原有掛掛賣、新增掛賣、掛賣中 |
| `sell-quantity-change-editing` | 掛賣量變化（編輯掛賣） | `類型` | 無 | 無 |
| `sell-quantity-input` | 輸入掛賣量 | `類型` | 無 | 無 |
| `settlement-rate-table-cell` | 結帳匯率表格儲存格 | `類型` | 項目名稱 | 項目名稱、項目內容 |
| `settlement-rate-table-label-cell` | 結帳匯率表格標題格 | `類型` | 項目名稱 | 項目名稱 |
| `sports-event-content-settings` | 運動事件內容設定 | `type` | 新增事件 | 新增事件、編輯事件 |
| `sports-wager-options-desktop-tablet` | 運動事件選項管理（PC/Tablet） | `type` | 選項數：1 | 選項數：1、選項數：2、選項數：3 |
| `sports-wager-options-mobile` | 運動事件選項管理（Mobile） | `type` | 選項數：1 | 選項數：1、選項數：2、選項數：3 |
| `timeline-event-date-name` | 時間軸事件日期名稱 | `類型` | 時間軸 | 時間軸 |
| `timeline-event-name` | 時間軸事件名稱 | `類型` | 使用全域參數 | 使用全域參數、單獨設定參數 |
| `timeline-option-event-management-header` | 時間軸選項事件管理表頭 | `類型` | 已進行投分 | 已進行投分、尚未投分、Tablet&Mobile |
| `topic-event-content-settings` | 議題事件內容設定 | `type` | 新增事件 | 新增事件、編輯事件 |
| `two-factor-authentication-flow-action-button` | 雙重驗證流程操作按鈕 | `類型` | 複製全部 | 下載 .txt、複製全部、返回、完成掃描、確認驗證、下一步、完成啟用 |
| `two-factor-authentication-flow-alert` | 雙重驗證流程提示 | `類型` | 重新產生 QR Code 後，先前的金鑰會立即失效。 | 重新產生 QR Code 後，先前的金鑰會立即失效。（像整句文字，建議改用 TEXT 屬性）、請輸入Google Authenticator中顯示的 6 位數驗證碼。（像整句文字，建議改用 TEXT 屬性）、請先下載或複製備援碼；離開此頁後將不再完整顯示。（像整句文字，建議改用 TEXT 屬性）、帳號 admin_01 已於 2026/08/05 10:32 啟用（像整句文字，建議改用 TEXT 屬性）、我已確認保存備援碼、我已確認保存備援碼-未勾選 |
| `two-factor-status-filter` | 雙重驗證狀態篩選 | `類型` | 顯示全部綁定狀態 | 顯示全部綁定狀態、已綁定、未綁定 |
| `two-factor-toggle-button` | 雙重驗證切換按鈕 | `類型` | 重置雙重驗證 | 重置雙重驗證 |
| `version-control-record` | 版本控管記錄 | `類型` | 參數 | 參數、事件內容 |
| `volume-value` | 投分量數值 | `類型` | 數值 | 數值 |
| `wager-options-section-desktop` | 選項管理區塊（PC/Tablet） | `type` | 選項數：1 | 選項數：1、選項數：2、選項數：3 |
| `wager-options-section-mobile` | 選項管理區塊（Mobile） | `type` | 選項數：1 | 選項數：1、選項數：2、選項數：3 |
| `wager-parameter-settings-section` | 投分參數設定區塊 | `type` | 手續費設定 | 手續費設定、投注限制、流動性參數、買單檔次 (0-100%)、Netwin 盈利抽成 |
| `wager-time-range` | 投分起訖時間 | `類型` | Default | Default |
