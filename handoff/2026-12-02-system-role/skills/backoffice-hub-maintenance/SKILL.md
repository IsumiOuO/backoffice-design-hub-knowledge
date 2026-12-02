---
name: "backoffice-hub-maintenance"
description: "Backoffice Design Hub 維護時使用：新客製元件收錄進 Hub、改 Hub 元件後同步、交付稿換成 Hub、🔖 版本差異檢查、智庫 repo 更新與 PR。"
---

# Backoffice Design Hub 維護

目標是讓 Hub 成為唯一來源：元件只在 Hub 改，交付稿只放 Hub 或 Core 的實例，智庫 repo 隨時和 Hub 一致。全程用繁體中文。

## 分工

**Daigu 做（受 Figma 限制，只能人工）**：在 Figma 桌面版按插件、發布 Hub、核准候選、合併 PR（Daigu 授權後可由 Claude 合併）。

**Claude 做**：其餘全部，包括產生 Review JSON、檢查結構、修 Hub、差異檢查、更新智庫、開 PR。

每次只給 Daigu 一張「下一步按什麼」的短清單，一次一個階段，等他回報再繼續。

**為什麼這些只能人工：**

- MCP 不能 setPluginData，所以 canonicalId 等 metadata 只能透過插件的「套用整理」寫入。
- MCP 讀不到實例內被隱藏的子圖層，所以「換成 Hub」一定要用插件。
- 沒有發布 Library 的 API，所以發布一定是 Daigu。
- 載入 Hub 全部 Page，或讀 componentPropertyDefinitions、getPublishStatusAsync，都會產生大量待發布變更。一律逐頁處理，不讀這兩項。

## 固定資源

- Hub：`UX9EY190SGnpNiowHlwiUB`
  - 元件頁：01_內部正式元件、03_共用模式、04_功能元件（多個分頁）
  - 07_候選
- Core：`5gVv886YmZNXFH8nuenUbp`
- 智庫 repo：`IsumiOuO/backoffice-design-hub-knowledge`，重點目錄是 `core/v1.0/`
- 插件：Backoffice Design Hub Manager，需 v1.1.31 以上。

## A. 收錄新客製元件（🔖 定版後）

1. **找候選**：
   - Daigu 在交付稿用插件「換成 Hub」→「產生替換計畫」，`unmatched` 和 `review` 就是還沒進 Hub 的元件。
   - 或由 Claude 用 use_figma 唯讀列出有效 Page 上 main 為本地元件的實例。
2. **Daigu**：選取候選元件 → 在插件「專案設計稿」掃描 → 下載 AI Review Package 給 Claude。
3. **Claude**：照插件的 GPT_REVIEW_FORMAT 產生 Review JSON。canonicalId 用 kebab-case 且唯一，補 functionSummary、sourceLayer，status 設為 candidate。
4. **Daigu**：
   1. 把 JSON 貼回插件，建立 Migration Pack。
   2. 把 Migration Pack 貼進 Hub 的 Intake 或候選頁。
   3. 按「掃描 Intake」→「套用整理」。
5. **Claude**：用 use_figma 比對 Hub 候選和來源的指紋（尺寸、圖層型別統計、文字），有差異就修正 Hub。
6. **Daigu**：在「資產總覽」核准 Family → 發布 Hub。發布前先看 Publish 清單，確認只有預期的項目。
7. **Daigu**：在 Hub 對收錄的那一頁按「把目前 Page 加入 Hub 指紋索引」，再回交付稿跑 C。
8. **Claude**：更新智庫並開 PR（見 E）。

## B. 修改既有 Hub 元件

1. 只在 Hub 改。Claude 可以用 use_figma 改，改前截圖、改後比對。
2. Daigu 發布 Hub，再到各交付稿 Libraries → Updates → Update all。
3. Daigu 在 Hub 對改到的 Page 重建指紋索引，在下次換成 Hub 之前做完即可。
4. Claude 更新智庫。

## C. 交付稿換成 Hub（插件「換成 Hub」分頁）

- 流程：產生替換計畫 → 試算 → 「執行替換（一批）」。大檔每批 120～250 個；變卡就調小。
- 只處理有效 Page，預設 `Key Screens|Handoff`；不會載入歷史頁或 Sketch 頁。
- 結果 JSON 的 `kept` 是比對不一致、已換回本地的實例。Claude 要逐一檢查，多半是 Hub 元件和來源不一致，改走 B 修 Hub 後重新產生計畫再跑。
- 如果執行中當掉：先用版本紀錄還原「BDHM 換成 Hub 前 …」，再重新產生計畫。
- 插件執行期間，Claude 不要用 MCP 同時寫同一份檔。

## D. 🔖 版本差異檢查（可設成排程任務）

1. 唯讀比對交付稿最新的 Key Screens 和 Hub，列出：
   - 本地元件實例數
   - 還沒進 Hub 的元件
   - Hub 元件和來源的指紋差異
2. 報告存到 Project 的 `claude/hub-drift-report-YYYY-MM-DD.md`，每項附建議動作：收錄、修 Hub，或不處理。

## E. 智庫更新與 PR

- 開新分支 `hub/<主題>-<日期>`。
- 更新 `core/v1.0/review-queue.md`（編號 RQ-YYYY-MM-DD-NN）和 `migration-history.md`。
- 需要重建 hub-manifest 時，請 Daigu 用插件的離線匯出，不要用全檔畫布匯出。
- 送出前跑：`npm run knowledge:validate`、`npm run knowledge:tracker` 後接 `knowledge:tracker:check`、`npm run knowledge:spec-hub:check`。
- push 用 `git -c push.negotiate=true push`。
- 開 PR 用 `gh api repos/IsumiOuO/backoffice-design-hub-knowledge/pulls`（GraphQL 被擋）。
- commit 與 PR 的署名照當次 session 的 attribution 規則。