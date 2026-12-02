# 交接：系統後台「角色權限管理」Figma 交付稿（2026-12-02）

給接手的 Claude：請先完整讀完本檔，再讀 `skills/` 裡的兩個 SKILL.md，然後才動 Figma。全程用繁體中文回覆 Daigu。

## 0. 接手前要準備的（Daigu 在新帳號做）

| 項目 | 做法 |
|---|---|
| Figma 存取 | 新帳號的 Claude 要連上 Figma connector，並用有權限編輯下列檔案的 Figma 帳號登入 |
| GitHub | 新帳號連上 GitHub，讓它能讀寫 `IsumiOuO/backoffice-design-hub-knowledge` |
| 技能 | 把 `skills/backoffice-screen-builder/SKILL.md` 與 `skills/backoffice-hub-maintenance/SKILL.md` 在新帳號的 claude.ai → Skills 上傳（或請新 Claude 用 propose_skills 建立）。內容已併入本次學到的注意事項 |
| Project 文件 | 新帳號若在同一個 claude.ai 組織，可直接加入 Project「Backoffice Design Hub 智庫」；不然把本包上傳到新 Project |
| 規格圖 | `specs/` 內：wiki.jpg（Redmine Wiki〔[系統後台] 角色權限管理功能〕）與 WF-4～WF-8 截圖 |
| 個人偏好 | 見 §9；新帳號的記憶是空的，請把 §9 貼進新帳號的偏好設定或第一則訊息 |

## 1. 任務與範圍

- 依 Wiki + WF-1～WF-8，在 Figma 檔「系統帳號」產出系統後台的「角色管理」與「帳號管理調整」交付稿。
- 版面與操作邏輯沿用平台帳號檔的「平台角色管理」。
- Daigu 的決定：
  - 範圍＝角色頁＋帳號頁調整（WF-4/5/6/8）
  - 舊內容移到 `_封存--`，不刪
  - Light＋Dark 都做（Dark 用 Section 變數模式）
  - 由 Claude 用 MCP 直接做完（不走插件 JSON）
  - 選單母分類是「系統帳號」（系統後台）；「帳號管理」是平台後台用的【已確認】
  - 系統版權限概況要補、刪除再次確認要補【已確認，已完成】

## 2. 檔案與節點

| 檔案 | fileKey | 頁面 |
|---|---|---|
| 系統帳號（交付稿） | `Jr9k7HAjqWyydr5UQTzO10` | 角色頁 `10663:89360`、帳號頁 `6020:32630` |
| 平台帳號（參照） | `FnuZ1PKedbDbMEVK3L02X6` | 平台角色 `12305:94118`、平台帳號 `6020:32630` |
| Hub | `UX9EY190SGnpNiowHlwiUB` | 元件只在這裡改 |
| Core | `5gVv886YmZNXFH8nuenUbp` | |

### 角色頁 `10663:89360`

| 節點 | 內容 |
|---|---|
| `10703:340917` | 快捷導覽 |
| `10678:35465` | HM 角色管理列表（預設、操作選單、操作→顯示權限概況、尚無角色、搜尋查無結果） |
| `10684:8124` | HM 新增角色（8 狀態 × 6 組） |
| `10691:87502` | HM 修改角色（11 狀態＋刪除再次確認） |
| `10702:331024` | User Flows/Story-系統角色管理 |
| `10702:332209` | 畫面內容組件（7 組 × Light/Dark） |
| `10683:6932` | 元件--系統角色管理--Light（候選元件） |
| `10703:228170` | 📌 userstory |
| `10677:7` | _封存 |

候選元件 set：權限設定 `10688:33739`、權限變更確認 `10691:90285`、刪除角色確認 `10696:196352`、系統角色權限概況 `10696:216602`。

### 帳號頁 `6020:32630`（由上到下分帶排列，HM 在 x=15116，其他放右側）

| 節點 | 內容 |
|---|---|
| `10202:57792` | 快捷導覽（連結已改到新版） |
| `10698:37082` | HM 帳號管理列表 2026/12/02（WF-4：角色欄、角色篩選、詳細資訊含角色、尚無系統帳號） |
| `10699:280587` | HM 新增帳號 2026/12/02（WF-5：角色設置、角色選單展開） |
| `10106:176683` | RM 新增帳號-啟用雙重驗證（未改） |
| `10699:290955` | HM 修改密碼與安全性 2026/12/02（WF-6） |
| `10699:305612` | HM 個人設定 2026/12/02 新增（WF-8） |
| `10699:311466` | 元件--個人設定--Light（候選：系統個人權限概況 `10699:314347`） |
| `10703:340893` | 📌 userstory（角色調整） |
| `10703:341052` | 畫面內容組件（角色篩選、角色選單、詳細資訊、個人設定結果） |
| `10703:342925` | User Flows/Story-個人設定 |
| `_封存--帳號管理列表 2026/08/12 版` | 舊 HM 三個 |

## 3. Hub 元件 key（importComponentSetByKeyAsync）

| canonicalId | key |
|---|---|
| role-management-table-header | 5428f91211fadce730ea7ac77f799a268af4232b |
| role-management-table-row | efd9286d9ac4cfb0b1aee897cb63275635553952 |
| add-role-button | ff3d986a1519ccdda83bcc4ea777521b76f2e0a8 |
| create-role-information | ee8d2adce9cf97e0ee48669624f80c66ebbc8672 |
| edit-role-information | 1e77c34dbd1c1a2be0efecab644460d1270a2df4 |
| role-overview | b083e14faed6fe7ee108273714918a439766e886 |
| role-status-section | 523f57238d43f1ed3210e611ea31298cec0349b0 |
| role-save-result | 68d6307303881c49011c2fd0f73ee3dc5958355b |
| permission-operation-result | c6a161083a22a8cc941f8a136f7c23333036bfc2 |
| role-delete-result | 0cf1f97be6777cd6030291d63be8dc55e8fc6e40 |
| role-row-action-dialog | d6d8c8676f07a6165c85ce7682886fae05d7f85f |
| role-permission-settings | b7a723c99ad984700b0c3981081da97b9bb68ca9 |
| role-permission-summary | f2f56f4452b279e34f2998120450d3a1ac848d45 |
| permission-overview-content | a68ed9e63ac55624bd860e0ab200298e2128a8e5 |
| account-form-action-button | 96b5d97bbbea4fa26515bd532695746a083e6c58 |
| account-management-table-row | bef088931d8229e6d945602c4868693853753d47 |
| account-management-table-header | e77da755e0b4c2b911b7435949a72454f6650691 |
| account-status-filter-panel-mobile | b4151f28ee239c92f0a6b3b0b8017540d40c28a6 |
| account-status-filter-panel-desktop-tablet | cda00881a96454acfa315475589b2c9b7984bd58 |
| role-filter | f7286f2b046f240feb5b9d65c24f587ff685247a |
| account-role-selection-section | d75016975838f88613256c52c60385c36eb8f829 |
| account-details | f938fc026182c7c4fd6a6ab4c195985055df555e |
| account-overview | 476f9c84d439afee27043752a42ce1fec58a6cf0 |
| personal-account-overview | 0565955ca55bd9ba2e8312c1d9125f2a0608e813 |
| personal-permission-overview | 26a74f0e7dc1bdb0ad2f234d15319a245227cd17 |
| personal-operation-result | 92d194d6ad1f521d56cbae16ef196b00d34cc3e9 |

Core 文字樣式 key：Medium 500/12 `13192e8105ffd194c8f3a2d06e41862bdebfbca5`、Bold 700/12 `fc8922f4c34e36e77a7934c39650fa9e4ceb075e`、Semi Bold 600/12 `8dd7566bd48b8084450aeec90313dab2d1b41fd3`。

## 4. 範例資料（跨畫面必須一致）

- 16 個功能、58 項權限，清單在 `scripts/sysperm.json`。
- 範例角色「客服主管」：帳號管理列表 1、會員訂單紀錄 2（全）、投分歷史紀錄 1、事件損益查詢 1、事件管理列表 1 ＝ 6/58；3 個帳號使用中（刪除失敗文字：「角色 客服主管 還有 3 個帳號使用中…」）。
- 可刪除角色「臨時稽核」（0 個帳號）。
- 修改畫面的異動：投分歷史紀錄全開、事件管理列表 3 項。
- 帳號列：admin_01/使用者01/客服主管、support_01/使用者02/營運主管、support_02/使用者03/客服。
- 側欄使用者：super_admin / super_admin@example.com / 超級管理帳號；個人設定頁用 operator_01 / 客服主管。

## 5. 未完成 / 待 Daigu 決定

1. Hub `account-role-selection-section` 缺「必填不可為空」「唯讀（本人角色）」variant → 欄位警示暫用「尚未輸入」；WF-6「本人角色唯讀」尚未出畫面。
2. Hub `personal-operation-result` 缺 Mobile「編輯」結果 → Mobile 暫用 PC&Tablet 版縮 320 寬。
3. 個人設定畫面側欄仍反白「帳號管理列表」。
4. 待確認：Futures 匯率紀錄是否放「其他設定」；Core「身份組列表」是否改名「角色管理列表」（目前文字覆寫）；點帳號數的下鑽方式。
5. 角色管理列表分頁只剩 1 頁，「1」失去選取樣式（小問題）。
6. 5 個候選元件待 🔖 定版後用 backoffice-hub-maintenance 收錄：system-role-permission-settings、role-permission-change-confirm、role-delete-confirm、system-role-permission-overview、system-personal-permission-overview。

## 6. 版控（智庫 repo）

- Repo：`IsumiOuO/backoffice-design-hub-knowledge`，目前 main 在 `0651495`（PR #43 已合併），本次 Figma 工作沒有 repo 變更待送。
- 分支命名 `hub/<主題>-<YYYY-MM-DD>`；更新 `core/v1.0/review-queue.md`（RQ-YYYY-MM-DD-NN）與 `migration-history.md`。
- 送出前：`npm run knowledge:validate`、`npm run knowledge:tracker` → `knowledge:tracker:check`、`npm run knowledge:spec-hub:check`。
- push：`git -c push.negotiate=true push`；開 PR：`gh api repos/IsumiOuO/backoffice-design-hub-knowledge/pulls`（GraphQL 被擋）。
- Daigu 已授權：檢查全過後 Claude 可自行合併 PR。
- 本交接包放在 repo 的 `handoff/2026-12-02-system-role/`。

## 7. Figma MCP 實戰注意事項（本次踩過的坑）

- 每次 use_figma 開頭先 `setCurrentPageAsync`；大頁面會逾時 → 依 Section/畫面分批，加 `Date.now()` 時間預算。拋錯整批回滾。
- 先收集 id 再修改；巢狀實例不能 resize；`findAll` callback 遇到 VECTOR 用 `findAllWithCriteria` 會炸，改用 `findAll(n=>n.type==='TEXT')`。
- 刪巢狀實例前過濾 `I…` id、檢查 `.removed`。
- **`resetOverrides()` 會把實例的 `layoutPositioning` 重設成 AUTO**：帳號列表右側黏住的「操作」欄（40×160，ABSOLUTE）被重設後掉到表格下方，要從舊版複製 x/y/positioning 回來。
- **帳號列表的「操作」黏欄裡面也包著 row 實例**：批次換 Hub row 時要排除祖先是 INSTANCE 的節點，否則黏欄會顯示帳號編號「001」。
- 跨頁 clone 可以（`node.clone()` 再 append 到另一頁的節點）；跨檔不行。
- 彈窗畫面：clone 底圖 → overlay（從角色頁 `(10685:18711).children[1]` 的 'overlay' clone）→ 彈窗實例 ABSOLUTE，水平置中，垂直在 `min(畫面高, 1000)`（Mobile 800）內置中。
- 下拉展開被下一張卡蓋住 → 父層 `itemReverseZIndex=true`。
- Dark：Section clone 後，用 Dark--PC Section 的 `explicitVariableModes` 逐一 `setExplicitVariableModeForCollection`。
- 文字只改祖先名為 Button 的；麵包屑第三項用子實例屬性（Show Heading / Heading / State / Show Arrow）。
- Tablet 約 12 字、Mobile 約 6 字的情境標籤，太長會撐開 Grid。
- 排版：角色頁用 `scripts/layout.js`（各裝置 Section fit、Light 列→Dark 列、間距 128、pad 100、頂層間距 400、_封存放最右）；帳號頁是「分帶」排列，見 §2，用重疊檢查腳本確認 0 重疊。
- 不讀 Hub 本身的 componentPropertyDefinitions / getPublishStatusAsync（會產生待發布變更）；在交付稿 import 後讀沒問題。

## 8. scripts/ 說明

| 檔案 | 用途 |
|---|---|
| layout.js | 角色頁排版 |
| permstate.js / permstate_fn.js | applyPerm：設定權限卡片勾選、全選數、側欄 k/N、總數 sum/58、儲存狀態 |
| newrole_states.js / edit_states.js / states_dev.js | 新增 / 修改角色各狀態生成 |
| rolelist_tpl.js | 角色列表畫面 |
| us_tpl.js / us_role.json / us_acct.json | userstory Section 生成與內容 |
| sysperm.json | 16 功能 58 權限 |
| qa*.js | 文字溢出、樣式、殘留字掃描 |

腳本裡的節點 id 是本檔的；在 use_figma 的 code 參數直接貼內容執行。

## 9. Daigu 的工作偏好（貼給新帳號）

- 全程繁體中文；偏好直接拿到做好的結果，不要先給提案等核准。
- 只用 Hub / Core 元件；找不到才做「（候選）」元件；舊內容移 _封存，不刪。
- 每個功能頁必備：HM_…--日期 修正、User Flows/Story、元件、畫面內容組件、📌 userstory、auto-layout 快捷導覽（連結指向本頁 Section）。
- 結果彈窗一定成功 / 失敗成對；每個列表有空狀態；Mobile 彈窗按鈕一律滿版。
- 表格文字全裝置 12px（內文 600/12、表頭 700/12）；空值顯示「-」。
- 規格書給團隊的提示句只寫在 userstory，不放畫面。
- 系統後台與平台後台選單分類不同，不確定就先問。
