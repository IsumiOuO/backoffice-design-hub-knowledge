'use strict';
const fs = require('fs');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');
const ui = fs.readFileSync(path.join(__dirname, '..', 'ui.html'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
const requiredControllerMessages = ['scan', 'validate-review', 'create-pack', 'init-hub', 'scan-intake', 'validate-organization', 'apply-organization', 'delete-intake-nodes', 'export-md', 'export-md-from-manifest', 'scan-assets', 'scan-assets-page', 'update-file-directory', 'paginate-current-hub-page', 'plan-hub-split', 'validate-hub-shard', 'select-hub-shard', 'locate-node', 'update-variant-metadata', 'approve-families', 'export-library-index', 'save-library-index', 'load-library-index', 'audit-selection', 'build-hub-swap-index', 'load-hub-swap-index', 'build-swap-plan', 'swap-plan-check', 'swap-plan-run', 'resize'];
for (const type of requiredControllerMessages) {
  if (!code.includes(`case '${type}'`)) throw new Error(`控制器缺少流程：${type}`);
}
const requiredUiActions = ['scan-page', 'review-input', 'create-pack', 'init-hub', 'scan-intake', 'organization-search', 'organization-exclude-marked', 'organization-delete-marked', 'apply-organization', 'export-md', 'scan-assets', 'scan-assets-page', 'asset-node-id', 'locate-node-id', 'approve-filtered-families', 'update-file-directory', 'paginate-current-page', 'build-file-responsibilities', 'plan-hub-split', 'validate-hub-shard', 'resize-handle', 'export-library-index', 'audit-selection', 'build-hub-swap-index', 'build-swap-plan', 'swap-plan-input', 'swap-plan-check', 'swap-plan-run'];
for (const id of requiredUiActions) {
  if (!ui.includes(`id="${id}"`)) throw new Error(`UI 缺少操作：${id}`);
}
if (!/id="org-state-\$\{i\}" type="text"/.test(ui)) throw new Error('整理預覽的 State 必須是可保留自訂值的文字欄位，不可再用固定選項 select');
if (!ui.includes("msg.type === 'organization-validation'")) throw new Error('整理預覽必須在按下套用前顯示驗證結果');
if (!ui.includes('id="ai-review-batch-size"')) throw new Error('設定頁必須可調整 AI Review 分批大小');
if (!ui.includes('data-download-review-batch')) throw new Error('掃描結果必須提供獨立 AI Review 批次下載');
if (!ui.includes('if (msg.partial)')) throw new Error('UI 必須顯示逐批貼回與剩餘批次進度');
if (!code.includes('bdhm-last-inventory-review-context')) throw new Error('控制器必須保存 scanId/digest 與完整 inventory 範圍');
if (!code.includes('GPT 回傳不完整：缺少')) throw new Error('控制器必須阻擋只回傳縮圖項目的不完整 Review');
if (!code.includes('checkMissingVariants: !isReviewBatch && coverageComplete')) throw new Error('缺少 Dark 只能在完整 Review 上檢查');
if (!ui.includes('@media (max-width:560px)')) throw new Error('插件 UI 必須支援窄視窗的 responsive layout');
if (!code.includes('bdhm-window-size')) throw new Error('插件必須保存使用者調整的視窗尺寸');
if (!ui.includes('id="auto-update-directory"')) throw new Error('設定頁必須可關閉自動功能目錄更新');
if (/id="auto-update-directory"[^>]*checked/.test(ui)) throw new Error('大型 Hub 安全預設必須關閉套用後全檔功能目錄更新');
if (!ui.includes('autoUpdateDirectoryAfterApply')) throw new Error('新版套用後目錄設定必須使用新欄位，避免沿用舊版預設開啟值');
const applyOrganizationSource = code.slice(code.indexOf('async function applyOrganization'), code.indexOf('const RELAYOUTABLE_PAGE_NAMES'));
if (applyOrganizationSource.includes('flattenHubPageToFunctions(')) throw new Error('套用整理不得再掃描／攤平整個目的 Page');
if (applyOrganizationSource.includes('layoutHubPage(')) throw new Error('套用整理不得再重排整個目的 Page');
if (!applyOrganizationSource.includes('layoutTouchedFunctionSections(')) throw new Error('套用整理必須只增量排版本批變動的 Family');
const aiUsageSource = code.slice(code.indexOf('async function setFamiliesAiUsage'), code.indexOf('// --- 元件重用稽核'));
if (aiUsageSource.includes('scanAssetIndex(')) throw new Error('Family AI 使用資格更新不得為單一欄位變更重掃全檔');
const approvalSource = code.slice(code.indexOf('async function approveFamilies'), code.indexOf('// --- 元件重用稽核'));
if (!approvalSource.includes("status: 'approved'")) throw new Error('Family 正式核准必須把 status 改為 approved');
if (!approvalSource.includes('needsHumanReview: false')) throw new Error('Family 正式核准必須清除 needsHumanReview');
if (!approvalSource.includes("reviewStatus: 'reviewed'")) throw new Error('Family 正式核准必須把 reviewStatus 改為 reviewed');
if (approvalSource.includes('scanAssetIndex(')) throw new Error('Family 正式核准不得觸發全檔重掃');
if (!ui.includes('data-family-approve')) throw new Error('每個 Family 必須提供單筆正式核准操作');
if (!ui.includes('data-metadata-start')) throw new Error('資產總覽每筆 variant 必須可直接編輯裝置與 Theme');
if (!ui.includes('multi-device') || !ui.includes('device-agnostic')) throw new Error('裝置編輯必須可明確標記複數裝置或與裝置無關');
if (!code.includes("['multi-device', 'device-agnostic'].includes(record.viewportScope)")) throw new Error('已人工確認的開放裝置範圍不得繼續被列為裝置待確認');
const directoryUpdateSource = code.slice(code.indexOf('async function updateFileDirectoryIndex'), code.indexOf('async function exportKnowledgeBase'));
if (directoryUpdateSource.includes('collectAllAssetRecords(')) throw new Error('功能地圖更新不得再悄悄退回全檔掃描');
if (!directoryUpdateSource.includes('buildCompactDirectoryIndexFromModel')) throw new Error('Guide 畫布必須使用精簡 Page／模組摘要');
if (!ui.includes('增量更新目前 Page')) throw new Error('功能地圖必須提供清楚的目前 Page 增量更新操作');
if (!ui.includes('五檔職責表')) throw new Error('五份 manifest 載入後必須能產生各檔唯一主責說明');
const hubPages = ['00_說明 / Guide','01_內部正式元件 / Internal Components','02_頁面模板 / Page Templates','03_共用模式 / Shared Patterns','04_功能元件 / Feature Components','05_代表畫面 / Reference Screens','06_待整理 / Intake','07_候選 / Candidate','99_淘汰 / Deprecated'];
for (const page of hubPages) if (!code.includes(page)) throw new Error(`缺少 Hub Page：${page}`);
if (manifest.documentAccess !== 'dynamic-page') throw new Error('manifest 必須使用 dynamic-page');
if (manifest.enablePrivatePluginApi !== true) throw new Error('Development Plugin 必須開啟 private API，才能自動匯出目前檔案 fileKey');
if (manifest.networkAccess.allowedDomains[0] !== 'none') throw new Error('插件必須可離線運作');
if (!code.includes('enrichKnowledgeRecordsWithNativeFigma')) throw new Error('Hub 智庫匯出必須自動補上原生 Library Key 與元件屬性');
if (!code.includes('componentSetKey') || !code.includes('componentProperties') || !code.includes("publishStatus: 'NOT_CHECKED'")) throw new Error('Hub manifest 必須保存 Component/Set Key、Properties，並明確標示安全匯出未檢查發布狀態');
const nativeReader = code.slice(code.indexOf('async function readNativeFigmaExportData'), code.indexOf('async function enrichKnowledgeRecordsWithNativeFigma'));
if (/\.getPublishStatusAsync\s*\(/.test(nativeReader)) throw new Error('安全匯出不得呼叫 getPublishStatusAsync，以免觸發大型 Library 發布重算');
if (code.includes('.componentPropertyDefinitions')) throw new Error('嚴格唯讀匯出不得讀取原生 Property Schema，以免 Figma 正規化 Library 並產生待發布變更');
if (!code.includes('getSafeVariantPropertySchemas')) throw new Error('嚴格唯讀匯出必須從 Component Set 子元件名稱推導 Variant 值域');
if (!ui.includes('id="offline-manifest-file"')) throw new Error('智庫輸出必須要求選擇既有 hub-manifest.json');
if (!ui.includes("post('export-md-from-manifest'")) throw new Error('智庫輸出 UI 必須走零畫布讀取流程');
if (!ui.includes('backoffice-design-hub-generated-indexes.zip')) throw new Error('離線輸出必須使用機器索引專用 ZIP 檔名');
if (!ui.includes('人工治理文件不會放入 ZIP')) throw new Error('離線輸出 UI 必須清楚說明治理文件不會被覆蓋');
const offlineExportSource = code.slice(code.indexOf('async function exportKnowledgeBaseFromManifest'), code.indexOf('async function scanAssetIndex'));
for (const forbidden of ['page.loadAsync(', 'getNodeByIdAsync(', 'collectAllAssetRecords(', 'enrichKnowledgeRecordsWithNativeFigma(', '.componentPropertyDefinitions']) {
  if (offlineExportSource.includes(forbidden)) throw new Error(`離線智庫重建不得使用 Figma 畫布讀取：${forbidden}`);
}
console.log('✓ 基本流程、Hub Pages、manifest 設定完整');
