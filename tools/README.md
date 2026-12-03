# tools

| 資料夾 | 內容 |
|---|---|
| bdhm | Figma 插件 Backoffice Design Hub Manager 原始碼（目前 v1.3.4）。版本紀錄見 `bdhm/CHANGELOG.md`。 |
| figma-qa | MCP 用的唯讀檢查腳本。`qa-selfcheck.js`：生成後自我檢查（A 段整頁排版、B 段畫面細節），規則見 ai-generation-rules「生成後自我檢查」。 |

## BDHM 更新流程

1. 修改 `bdhm/` 內檔案；生成畫面相關改 `screen-builder/builder.js` 後執行 `node screen-builder/sync.js`。
2. `cd tools/bdhm && npm run check` 全部通過。
3. 同步版號：`manifest.json` name、`package.json` version、`CHANGELOG.md`。
4. 開 PR；合併後把 `bdhm/` 打包成 `BackofficeDesignHubManager-v<版本>.zip` 給 Daigu 在 Figma 桌面版匯入。
