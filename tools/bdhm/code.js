/* Backoffice Design Hub Manager — Figma sandbox controller */
'use strict';

figma.showUI(__html__, { width: 460, height: 720, themeColors: true });

const PLUGIN_NS = 'bdhm';
const PLUGIN_VERSION = '1.6.0';
const WINDOW_SIZE_KEY = 'bdhm-window-size';
const SPLIT_PLAN_KEY = 'bdhm-last-split-plan';
const GLOBAL_CATALOG_KEY = 'bdhm-global-family-catalog-v1';
const REBALANCE_PROGRESS_KEY = 'bdhm-rebalance-progress-v1';
const DIRECTORY_PAGE_CACHE_KEY = 'bdhm-directory-page-cache-v1';
const REFERENCE_SCREEN_PAGE = '05_代表畫面 / Reference Screens';
const INVENTORY_SCHEMA_VERSION = 2;
const METADATA_SCHEMA_VERSION = 2;
const SCREEN_ROLES = new Set(['product-screen', 'supporting-artifact', 'container', 'unknown']);
const HUB_PAGES = [
  ['00_說明 / Guide', 'guide'],
  ['01_內部正式元件 / Internal Components', 'internal-core'],
  ['02_頁面模板 / Page Templates', 'page-template'],
  ['03_共用模式 / Shared Patterns', 'shared-pattern'],
  ['04_功能元件 / Feature Components', 'feature'],
  ['05_代表畫面 / Reference Screens', 'reference-screen'],
  ['06_待整理 / Intake', 'intake'],
  ['07_候選 / Candidate', 'candidate'],
  ['99_淘汰 / Deprecated', 'deprecated']
];
const PAGE_TYPE_ORDER = ['List', 'Create', 'Edit', 'Detail', 'Dashboard', 'Modal', 'Drawer', 'States', 'Flow', 'Other'];
const TOP_LEVEL_TYPES = new Set(['PAGE', 'SECTION', 'FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE']);
const CONTAINER_TYPES = new Set(['PAGE', 'SECTION', 'FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'GROUP']);
// Pages that can hold already-organized assets — used when cross-referencing a new scan
// against what a PRIOR scan (of a different source page) already migrated into the Hub.
// Intake holds not-yet-organized items (nothing there counts as "already migrated" yet) and
// Guide holds no assets at all, so both are excluded.
const HUB_ASSET_PAGE_NAMES = new Set(HUB_PAGES.filter(([, role]) => role !== 'intake' && role !== 'guide').map(([name]) => name));
function isHubAssetPageName(name) {
  const value = String(name || '');
  if (HUB_ASSET_PAGE_NAMES.has(value)) return true;
  return [...HUB_ASSET_PAGE_NAMES].some((base) => value.startsWith(`${base} · 分頁 `));
}

// Full-file asset scans are the expensive part of building the Guide map. Keep the most
// recent scan in memory for this plugin session so "掃描全部資產 → 更新功能地圖" does not
// immediately walk every Page a second time. Any actual document edit invalidates it.
let assetRecordCache = null;
// The latest visible index may be a full-file scan or a much smaller current-Page scan.
// Governance actions should operate on exactly what the reviewer just inspected instead of
// silently escalating a Page scan into another full-file walk.
let latestAssetIndexRecords = [];
function invalidateAssetRecordCache() {
  assetRecordCache = null;
  latestAssetIndexRecords = [];
}

async function invalidateDirectoryPageSnapshots(pageNames) {
  const names = new Set((pageNames || []).map(String));
  if (!names.size) return;
  let stored = await figma.clientStorage.getAsync(DIRECTORY_PAGE_CACHE_KEY) || {};
  if (stored.fileName !== figma.root.name || !stored.pages || typeof stored.pages !== 'object') return;
  for (const name of names) { delete stored.pages[name]; if (stored.pageScannedAt) delete stored.pageScannedAt[name]; }
  stored.updatedAt = Date.now();
  await figma.clientStorage.setAsync(DIRECTORY_PAGE_CACHE_KEY, stored);
}
try {
  if (typeof figma.on === 'function') figma.on('documentchange', () => invalidateAssetRecordCache());
} catch (_) { /* older test/runtime environments may not expose documentchange */ }

function inferFileProfile() {
  const name = String(figma.root && figma.root.name || 'Untitled');
  const refMatch = name.match(/(?:Reference\s*Screens?|代表畫面(?:索引)?)[^0-9]*0?([1-4])/i);
  if (/Core\s*Components|核心元件/i.test(name)) return { fileCode: 'core', fileRole: 'core-components', displayName: name, scopeSummary: '正式核心元件與可重用元件。' };
  if (refMatch) return { fileCode: `ref-${String(refMatch[1]).padStart(2, '0')}`, fileRole: 'reference-screens', displayName: name, scopeSummary: `代表畫面索引 ${String(refMatch[1]).padStart(2, '0')}。` };
  return { fileCode: 'unassigned', fileRole: 'reference-screens', displayName: name, scopeSummary: '' };
}

function readFileProfile() {
  const fallback = inferFileProfile();
  let saved = {};
  try { saved = JSON.parse(figma.root.getPluginData('bdhmFileProfile') || '{}'); } catch (_) {}
  return { ...fallback, ...saved, displayName: saved.displayName || fallback.displayName };
}

function normalizeFileProfile(profile) {
  const fallback = inferFileProfile();
  const role = ['core-components', 'reference-screens'].includes(profile && profile.fileRole) ? profile.fileRole : fallback.fileRole;
  return {
    fileCode: kebabCase(profile && profile.fileCode || fallback.fileCode),
    fileRole: role,
    displayName: String(profile && profile.displayName || figma.root.name || fallback.displayName).trim(),
    scopeSummary: String(profile && profile.scopeSummary || '').trim()
  };
}

function saveFileProfile(profile) {
  const normalized = normalizeFileProfile(profile || {});
  figma.root.setPluginData('bdhmFileProfile', JSON.stringify(normalized));
  return normalized;
}

figma.ui.onmessage = async (message) => {
  try {
    switch (message.type) {
      case 'ready':
        await restoreWindowSize();
        send({ type: 'context', pageName: figma.currentPage.name, selectionCount: figma.currentPage.selection.length, fileName: figma.root.name, fileKey: figma.fileKey || '', fileProfile: readFileProfile() });
        send({ type: 'global-catalog-loaded', entries: await figma.clientStorage.getAsync(GLOBAL_CATALOG_KEY) || [] });
        send({ type: 'rebalance-progress-loaded', keys: await figma.clientStorage.getAsync(REBALANCE_PROGRESS_KEY) || [] });
        break;
      case 'scan':
        await handleScan(message.scope);
        break;
      case 'validate-review':
        await validateReview(message.review);
        break;
      case 'create-pack':
        await createMigrationPack(message.review, message.choices, message.settings || {});
        break;
      case 'create-pack-batches':
        await createMigrationPackBatches(message.review, message.choices, message.settings || {}, message.batchSize);
        break;
      case 'reset-packed':
        await figma.clientStorage.setAsync(packedTrackingKey(message.canonicalId), []);
        send({ type: 'packed-reset', canonicalId: message.canonicalId });
        break;
      case 'init-hub':
        await initializeHub();
        break;
      case 'scan-intake':
        await scanIntake(message.scope || 'page');
        break;
      case 'validate-organization': {
        const validation = validateOrganizationItems(message.items || []);
        send({ type: 'organization-validation', requestId: message.requestId || 0, ...validation });
        break;
      }
      case 'apply-organization':
        await applyOrganization(message.items || [], message.settings || {});
        break;
      case 'delete-intake-nodes':
        await deleteIntakeNodes(message.nodeIds || []);
        break;
      case 'relayout-hub':
        await relayoutHub(message.scope || 'page', message.settings || {});
        break;
      case 'navigate-hub':
        await navigateHub(message.direction || 'all');
        break;
      case 'paginate-current-hub-page':
        await paginateCurrentHubPage(message.maxPerPage);
        break;
      case 'export-md':
        throw new Error('為避免 Figma 載入 Library Page 後產生大量待發布變更，v1.1.29 已停用全檔畫布匯出。請選擇既有 hub-manifest.json，使用離線重建機器索引。');
      case 'export-md-from-manifest':
        await exportKnowledgeBaseFromManifest(message.manifest);
        break;
      case 'scan-assets':
        await scanAssetIndex({ force: true });
        break;
      case 'scan-assets-page':
        await scanCurrentPageAssetIndex();
        break;
      case 'update-file-directory':
        await updateFileDirectoryIndex({ notifyUi: true, forceRefresh: Boolean(message.forceRefresh) });
        break;
      case 'plan-hub-split':
        await planHubSplit(message.shardCount);
        break;
      case 'validate-hub-shard':
        await validateCurrentHubShard(message.plan, message.shardId);
        break;
      case 'select-hub-shard':
        await selectHubShard(message.plan, message.shardId);
        break;
      case 'analyze-rebalance-plan':
        await analyzeRebalancePlan(message.plan);
        break;
      case 'select-rebalance-nodes':
        await selectRebalanceNodes(message.nodeIds || [], message.pageName || '');
        break;
      case 'archive-rebalance-nodes':
        await archiveRebalanceNodes(message.nodeIds || [], message.pageName || '', message.toFile || '', message.familyIds || []);
        break;
      case 'save-rebalance-progress':
        await figma.clientStorage.setAsync(REBALANCE_PROGRESS_KEY, Array.isArray(message.keys) ? message.keys : []);
        send({ type: 'rebalance-progress-saved', count: Array.isArray(message.keys) ? message.keys.length : 0 });
        break;
      case 'clear-rebalance-progress':
        await figma.clientStorage.setAsync(REBALANCE_PROGRESS_KEY, []);
        send({ type: 'rebalance-progress-loaded', keys: [] });
        break;
      case 'reconcile-last-review':
        await reconcileLastReview();
        break;
      case 'locate-node':
        await locateNode(message.nodeId);
        break;
      case 'rename-canonical-id':
        await renameCanonicalId(message.nodeId, message.canonicalId);
        break;
      case 'update-function-summary':
        await updateFunctionSummary(message.nodeId, message.functionSummary);
        break;
      case 'update-family-function-summary':
        await updateFamilyFunctionSummary(message.nodeId, message.functionSummary);
        break;
      case 'update-variant-metadata':
        await updateVariantMetadata(message.nodeId, message.viewportChoice, message.theme);
        break;
      case 'set-family-ai-usage':
        await setFamilyAiUsage(message.familyId, message.aiUsage);
        break;
      case 'set-families-ai-usage':
        await setFamiliesAiUsage(message.familyIds || [], message.aiUsage);
        break;
      case 'approve-families':
        await approveFamilies(message.familyIds || []);
        break;
      case 'save-file-profile': {
        const profile = saveFileProfile(message.profile || {});
        send({ type: 'file-profile-saved', profile });
        break;
      }
      case 'save-global-catalog':
        await figma.clientStorage.setAsync(GLOBAL_CATALOG_KEY, Array.isArray(message.entries) ? message.entries : []);
        send({ type: 'global-catalog-saved', count: Array.isArray(message.entries) ? message.entries.length : 0 });
        break;
      case 'clear-global-catalog':
        await figma.clientStorage.setAsync(GLOBAL_CATALOG_KEY, []);
        send({ type: 'global-catalog-loaded', entries: [] });
        break;
      case 'open-external':
        if (!message.url || !/^https:\/\/www\.figma\.com\//.test(message.url)) throw new Error('只能開啟有效的 Figma 連結。');
        if (typeof figma.openExternal === 'function') figma.openExternal(message.url);
        else throw new Error('目前 Figma 版本不支援從插件開啟外部檔案。');
        break;
      case 'export-library-index':
        await exportLibraryComponentIndex();
        break;
      case 'save-library-index':
        await figma.clientStorage.setAsync('bdhm-library-index', Array.isArray(message.components) ? message.components : []);
        send({ type: 'library-index-saved', count: Array.isArray(message.components) ? message.components.length : 0 });
        break;
      case 'load-library-index':
        send({ type: 'library-index', components: await loadLibraryIndex() });
        break;
      case 'build-hub-swap-index':
        await buildHubSwapIndex(message.scope === 'all' ? 'all' : 'page', Boolean(message.force));
        break;
      case 'cancel-hub-swap-index':
        HUB_SWAP_INDEX_CANCEL = true;
        break;
      case 'load-hub-swap-index':
        await loadHubSwapIndexInfo();
        break;
      case 'build-swap-plan':
        await buildSwapPlan(message.activePagePattern, Boolean(message.restart));
        break;
      case 'swap-plan-check':
        await dryRunSwapPlan(message.plan);
        break;
      case 'swap-plan-run':
        await runSwapPlan(message.plan);
        break;
      case 'load-swap-state':
        await loadSwapState();
        break;
      case 'archive-unused-scan':
        await archiveUnusedScan(message.activePagePattern, Boolean(message.restart));
        break;
      case 'archive-unused-apply':
        await archiveUnusedApply(message.activePagePattern, message.ids);
        break;
      case 'archive-unused-status':
        await archiveUnusedStatus(message.activePagePattern);
        break;
      case 'swap-build-status':
        await swapBuildStatus(String(message.activePagePattern || 'Key Screens|Handoff'));
        break;
      case 'qa-save-report':
        await figma.clientStorage.setAsync(`bdhm-qa-report:${figma.fileKey || figma.root.name}`, message.report || null);
        break;
      case 'qa-load-report':
        send({ type: 'qa-saved-report', report: await figma.clientStorage.getAsync(`bdhm-qa-report:${figma.fileKey || figma.root.name}`) || null });
        break;
      case 'sb-check': {
        const t0 = Date.now();
        SB.setProgress((step) => send({ type: 'sb-progress', text: `${step}（${Math.round((Date.now() - t0) / 1000)} 秒）` }));
        let result;
        try { result = await SB.checkRegistry(); } catch (e) { result = { checked: 0, failed: ['檢查中斷：' + (e && e.message)], tableMissing: [], headerOutdated: false }; }
        send({ type: 'sb-check-result', result });
        break;
      }
      case 'sb-build': {
        let spec;
        try { spec = JSON.parse(message.json); } catch (e) { send({ type: 'sb-result', ok: false, report: { errors: ['JSON 格式錯誤：' + e.message], warnings: [] } }); break; }
        const t0 = Date.now();
        SB.setProgress((step) => send({ type: 'sb-progress', text: `${step}（${Math.round((Date.now() - t0) / 1000)} 秒）` }));
        try {
          // v1.3.0：可貼上畫面陣列（同一功能的多個狀態）
          // v1.4.0：一律排成 HM Section（Light／Dark × PC／Tablet／Mobile，依畫布排版指南），完成後自動跑自我檢查
          const specs = Array.isArray(spec) ? spec : [spec];
          const dialogOnly = specs.length === 1 && specs[0].dialog && !(specs[0].children && specs[0].children.length);
          const mode = !Array.isArray(spec) && spec.mode;
          if (!mode) ACCEPT_LAST = (Array.isArray(spec) ? (spec[0] || {}).accept : spec.accept) || [];
          if (mode === 'deliverable') ACCEPT_LAST = spec.accept || ACCEPT_LAST;
          const selection = figma.currentPage.selection.slice();
          let report;
          if (mode === 'from-template') {
            ACCEPT_LAST = Array.isArray(spec.accept) ? spec.accept : [];
            report = await SB.buildFromTemplate(spec, figma.currentPage, { selection, dark: message.dark !== false });
            // 有存基底指紋時，自動比對（SPEC §5-1 第 3 點）
            const fp = await fpLoad();
            if (fp && report.hmId) { send({ type: 'sb-progress', text: '對照基底稿…' }); const hm = await figma.getNodeByIdAsync(report.hmId); if (hm) report.fingerprint = await compareFingerprint(fp, [hm]); }
          } else if (mode === 'deliverable') {
            report = await SB.buildDeliverable(spec, figma.currentPage, { selection });
          } else if (mode) {
            report = { errors: ['未知的 mode「' + mode + '」，可用：from-template、deliverable（從零生成不需要 mode）'], warnings: [] };
          } else if (dialogOnly) {
            const r = await SB.buildScreen(specs[0], figma.currentPage);
            report = { errors: r.errors || [], warnings: r.warnings || [], frameIds: r.frameIds || [] };
          } else {
            report = await SB.buildBatch(specs, figma.currentPage, { dark: message.dark !== false });
          }
          if (report.hmId) {
            send({ type: 'sb-progress', text: '自我檢查中…' });
            report.qa = await qaReport(figma.currentPage, [report.hmId], { buildErrors: report.errors });
          }
          const nodes = [];
          for (const id of (report.hmId ? [report.hmId] : report.frameIds || [])) { const n = await figma.getNodeByIdAsync(id); if (n) nodes.push(n); }
          if (nodes.length) { figma.currentPage.selection = nodes; figma.viewport.scrollAndZoomIntoView(nodes); }
          send({ type: 'sb-result', ok: report.errors.length === 0 && (!report.qa || report.qa.errors === 0), report });
        } catch (e) {
          const where = e && e.stack ? ' @ ' + String(e.stack).split('\n').slice(0, 3).join(' | ') : '';
          send({ type: 'sb-result', ok: false, report: { errors: ['建構中斷：' + (e && e.message ? e.message : String(e)) + where], warnings: [] } });
        }
        break;
      }
      case 'sb-qa': {
        // v1.4.0：對選取的 HM Section（或整頁的 HM_）手動重跑 QA 報告
        const ids = (figma.currentPage.selection || []).filter((n) => n.type === 'SECTION').map((n) => n.id);
        send({ type: 'sb-qa-result', qa: await qaReport(figma.currentPage, ids) });
        break;
      }
      case 'fp-export': {
        const sel = figma.currentPage.selection.slice();
        if (!sel.length) { send({ type: 'fp-result', error: '請先選取基底畫面（可多選三裝置、多個狀態，或選取整個 HM Section）' }); break; }
        const fp = await exportBaseFingerprint(sel);
        FP_MEMORY = fp;
        const stored = await fpStore(fp);
        send({ type: 'fp-exported', fingerprint: fp, stored, size: JSON.stringify(fp).length });
        break;
      }
      case 'fp-compare': {
        let fp = null;
        if (message.json && message.json.trim()) { try { fp = JSON.parse(message.json); } catch (e) { send({ type: 'fp-result', error: '指紋 JSON 格式錯誤：' + e.message }); break; } FP_MEMORY = fp; await fpStore(fp); }
        else fp = await fpLoad();
        if (!fp || fp.kind !== 'bdhm-base-fingerprint') { send({ type: 'fp-result', error: '沒有基底指紋：請貼上 base-fingerprint.json，或先在基底檔匯出' }); break; }
        const sel = figma.currentPage.selection.slice();
        if (!sel.length) { send({ type: 'fp-result', error: '請選取要檢查的畫面或整個 HM Section' }); break; }
        send({ type: 'fp-result', report: await compareFingerprint(fp, sel) });
        break;
      }
      case 'template-index': {
        try { const r = await templateIndex(message.pageIds || [figma.currentPage.id], { thumbs: !!message.thumbs }); send({ type: 'template-index', index: r }); }
        catch (e) { send({ type: 'template-index', error: String(e && e.message || e) }); }
        break;
      }
      case 'layout-plan': {
        LAST_LAYOUT_PLAN = await planLayout(message.pageIds || [figma.currentPage.id]);
        send({ type: 'layout-plan', plan: LAST_LAYOUT_PLAN });
        break;
      }
      case 'layout-exec': {
        if (!LAST_LAYOUT_PLAN) { send({ type: 'layout-done', error: '請先產生計畫' }); break; }
        const rep = await executeLayout(LAST_LAYOUT_PLAN);
        LAST_LAYOUT_PLAN = null;
        figma.notify(rep.writeSummary);
        send({ type: 'layout-done', report: rep });
        break;
      }
      case 'qa-run':
        await runDesignQa({ scope: message.scope, pageIds: message.pageIds, rules: message.rules });
        break;
      case 'qa-load-rules':
        send({ type: 'qa-rules', rules: await loadQaRules(), custom: Boolean(await figma.clientStorage.getAsync(QA_RULES_KEY)) });
        break;
      case 'qa-save-rules':
        await saveQaRules(message.text);
        break;
      case 'list-pages':
        listPagesForPicker();
        break;
      case 'audit-selection':
        await auditSelection(message.scope || 'selection');
        break;
      case 'save-settings':
        await figma.clientStorage.setAsync('bdhm-settings', message.settings || {});
        send({ type: 'settings-saved' });
        break;
      case 'load-settings':
        send({ type: 'settings', settings: await figma.clientStorage.getAsync('bdhm-settings') || {} });
        break;
      case 'resize':
        await resizePluginWindow(message.width, message.height);
        break;
      case 'close':
        figma.closePlugin();
        break;
      default:
        throw new Error(`不支援的操作：${message.type}`);
    }
  } catch (error) {
    send({ type: 'error', message: friendlyError(error) });
    figma.notify(`操作失敗：${friendlyError(error)}`, { error: true });
  }
};

function send(payload) {
  figma.ui.postMessage(payload);
}

function friendlyError(error) {
  return error && error.message ? error.message : String(error || '未知錯誤');
}

function progress(label, done, total) {
  send({ type: 'progress', label, done, total });
}

function clampWindowSize(width, height) {
  return {
    width: Math.max(380, Math.min(1180, Math.round(Number(width) || 460))),
    height: Math.max(560, Math.min(1100, Math.round(Number(height) || 720)))
  };
}

async function resizePluginWindow(width, height) {
  const size = clampWindowSize(width, height);
  figma.ui.resize(size.width, size.height);
  await figma.clientStorage.setAsync(WINDOW_SIZE_KEY, size);
  send({ type: 'window-size', ...size });
}

async function restoreWindowSize() {
  const stored = await figma.clientStorage.getAsync(WINDOW_SIZE_KEY);
  const size = clampWindowSize(stored && stored.width, stored && stored.height);
  figma.ui.resize(size.width, size.height);
  send({ type: 'window-size', ...size });
}

// --- Migration Pack "already built" tracking -------------------------------------------
// Persisted per feature.canonicalId via figma.clientStorage (survives closing/reopening the
// plugin, unlike anything held only in ui.html's in-memory state). This is what lets a person
// re-open the same GPT Review after building 25 of 60 items, without having to remember which
// checkboxes they already used — createMigrationPack records every nodeId it actually copies,
// and createMigrationPackBatches (and the review-validation step) both consult this to skip
// items that were already migrated for this feature.
function packedTrackingKey(canonicalId) {
  return `bdhm-packed:${canonicalId}`;
}
async function getPackedNodeIds(canonicalId) {
  if (!canonicalId) return new Set();
  const raw = await figma.clientStorage.getAsync(packedTrackingKey(canonicalId));
  return new Set(Array.isArray(raw) ? raw : []);
}
async function addPackedNodeIds(canonicalId, nodeIds) {
  if (!canonicalId || !nodeIds || !nodeIds.length) return;
  const existing = await getPackedNodeIds(canonicalId);
  for (const id of nodeIds) existing.add(id);
  await figma.clientStorage.setAsync(packedTrackingKey(canonicalId), [...existing]);
}

async function handleScan(scope) {
  const roots = scope === 'selection' ? [...figma.currentPage.selection] : [figma.currentPage];
  if (scope === 'selection' && roots.length === 0) throw new Error('請先選取至少一個 Section、Frame 或元件。');
  progress('正在讀取設計結構…', 0, roots.length);
  const inventory = await buildInventory(roots, scope);
  inventory.generator = { name: 'Backoffice Design Hub Manager', version: PLUGIN_VERSION };
  const settings = await figma.clientStorage.getAsync('bdhm-settings') || {};
  const previews = settings.includeAiPreviews === false ? {} : await buildPreviewExports(inventory, settings);
  attachReviewContext(inventory, settings);
  await figma.clientStorage.setAsync('bdhm-last-inventory-node-ids', inventoryNodeIds(inventory));
  await figma.clientStorage.setAsync('bdhm-last-inventory-source', inventory.source);
  await figma.clientStorage.setAsync('bdhm-last-inventory-review-context', inventory.reviewContext);
  const prompt = buildReviewPrompt(inventory);
  const markdown = inventoryToMarkdown(inventory);
  const batchExports = buildReviewBatchExports(inventory, previews);
  progress('資訊化完成', roots.length, roots.length);
  send({
    type: 'scan-result',
    inventory,
    exports: {
      'ai-review-package.md': markdown,
      'ai-review-package.json': JSON.stringify(inventory, null, 2),
      'gpt-review-prompt.md': prompt,
      ...batchExports,
      ...previews
    },
    prompt
  });
}

function stableTextHash(value) {
  // Deterministic FNV-1a-style digest. This is an identity/checksum for matching a GPT reply
  // to an inventory, not a security primitive; keeping it synchronous also works in Figma's
  // plugin sandbox where Web Crypto availability differs between desktop builds.
  let hash = 0x811c9dc5;
  const text = String(value || '');
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function inventoryIdentityRows(inventory) {
  const screenRows = (inventory && inventory.screens || []).map((item) => [
    'screen', item.nodeId, item.name, item.parentPath, item.width, item.height,
    item.viewportHint, item.themeHint, item.stateHint,
    item.composition && item.composition.fingerprint
  ]);
  const componentRows = (inventory && inventory.components || []).map((item) => [
    'component', item.nodeId, item.name, item.key, item.migrationScore,
    item.composition && item.composition.fingerprint
  ]);
  return [...screenRows, ...componentRows].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
}

function buildAiReviewChunks(inventory, requestedSize) {
  const size = Math.max(10, Math.min(50, Math.floor(Number(requestedSize) || 30)));
  const chunks = [];
  const screenById = new Map((inventory && inventory.screens || []).map((item) => [item.nodeId, item]));
  const componentById = new Map((inventory && inventory.components || []).map((item) => [item.nodeId, item]));
  const seenScreens = new Set();
  const seenComponents = new Set();
  const appendParts = (semanticBatchId, kind, sourceIds) => {
    const lookup = kind === 'component' ? componentById : screenById;
    const seen = kind === 'component' ? seenComponents : seenScreens;
    const ids = (sourceIds || []).filter((id) => lookup.has(id) && !seen.has(id));
    ids.forEach((id) => seen.add(id));
    for (let offset = 0; offset < ids.length; offset += size) {
      const part = ids.slice(offset, offset + size);
      chunks.push({
        batchId: `${semanticBatchId}-${String(Math.floor(offset / size) + 1).padStart(2, '0')}`,
        semanticBatchId,
        kind,
        screenNodeIds: kind === 'screen' ? part : [],
        componentNodeIds: kind === 'component' ? part : []
      });
    }
  };
  for (const semanticBatch of inventory && inventory.reviewBatches || []) {
    const kind = semanticBatch.type === 'components' ? 'component' : 'screen';
    const ids = kind === 'component' ? semanticBatch.componentNodeIds || [] : semanticBatch.screenNodeIds || [];
    appendParts(semanticBatch.batchId || `${kind}-group`, kind, ids);
  }
  // Semantic grouping is a navigation hint, never an eligibility filter. Any AI-facing node
  // omitted by an upstream grouping heuristic must still receive a deterministic review batch.
  appendParts('ungrouped-screens', 'screen', [...screenById.keys()]);
  appendParts('ungrouped-components', 'component', [...componentById.keys()]);
  return chunks.map((chunk, index) => ({ ...chunk, batchIndex: index + 1, totalBatches: chunks.length }));
}

function attachReviewContext(inventory, settings) {
  const identity = JSON.stringify({
    schemaVersion: inventory && inventory.schemaVersion,
    source: inventory && inventory.source,
    rows: inventoryIdentityRows(inventory)
  });
  const digest = `bdhm-${stableTextHash(identity)}`;
  const chunks = buildAiReviewChunks(inventory, settings && settings.aiReviewBatchSize);
  inventory.reviewChunks = chunks;
  inventory.reviewContext = {
    scanId: `scan-${digest}`,
    inventoryDigest: digest,
    batchId: 'full',
    batchIndex: 0,
    totalBatches: chunks.length,
    generatedAt: inventory.generatedAt,
    source: inventory.source,
    expectedScreens: (inventory.screens || []).map((item) => ({ nodeId: item.nodeId, name: item.name })),
    expectedComponents: (inventory.components || []).map((item) => ({ nodeId: item.nodeId, name: item.name })),
    batches: chunks
  };
  inventory.summary.aiReviewBatches = chunks.length;
  inventory.summary.aiReviewBatchSize = Math.max(10, Math.min(50, Math.floor(Number(settings && settings.aiReviewBatchSize) || 30)));
  return inventory.reviewContext;
}

function reviewChunkInventory(inventory, chunk) {
  const screenIds = new Set(chunk.screenNodeIds || []);
  const componentIds = new Set(chunk.componentNodeIds || []);
  const screens = (inventory.screens || []).filter((item) => screenIds.has(item.nodeId));
  const components = (inventory.components || []).filter((item) => componentIds.has(item.nodeId));
  const reviewContext = {
    scanId: inventory.reviewContext.scanId,
    inventoryDigest: inventory.reviewContext.inventoryDigest,
    batchId: chunk.batchId,
    batchIndex: chunk.batchIndex,
    totalBatches: chunk.totalBatches,
    expectedScreens: screens.length,
    expectedComponents: components.length
  };
  return {
    format: inventory.format,
    version: inventory.version,
    schemaVersion: inventory.schemaVersion,
    generatedAt: inventory.generatedAt,
    source: inventory.source,
    generator: inventory.generator,
    constraints: inventory.constraints,
    reviewContext,
    summary: {
      ...inventory.summary,
      screens: screens.length,
      components: components.length,
      batchId: chunk.batchId,
      batchIndex: chunk.batchIndex,
      totalBatches: chunk.totalBatches,
      fullInventoryScreens: inventory.screens.length,
      fullInventoryComponents: inventory.components.length
    },
    screens,
    components,
    groups: (inventory.groups || []).filter((group) => (group.members || []).some((id) => screenIds.has(id))),
    reviewBatches: [chunk],
    supportingArtifacts: [],
    containers: [],
    raw: { screens: [], components: [] },
    namingHints: inventory.namingHints || []
  };
}

function buildReviewBatchExports(inventory, previewFiles) {
  const files = {};
  for (const chunk of inventory.reviewChunks || []) {
    const folder = `review-batches/${String(chunk.batchIndex).padStart(2, '0')}-${chunk.batchId}`;
    const batchInventory = reviewChunkInventory(inventory, chunk);
    files[`${folder}/ai-review-package.md`] = inventoryToMarkdown(batchInventory);
    files[`${folder}/ai-review-package.json`] = JSON.stringify(batchInventory, null, 2);
    files[`${folder}/gpt-review-prompt.md`] = buildReviewPrompt(batchInventory);
    for (const screen of batchInventory.screens || []) {
      if (!screen.preview || !previewFiles[screen.preview]) continue;
      files[`${folder}/${screen.preview}`] = previewFiles[screen.preview];
    }
  }
  return files;
}

function inventoryNodeIds(inventory) {
  const screens = inventory && inventory.raw && inventory.raw.screens || inventory && inventory.screens || [];
  const components = inventory && inventory.raw && inventory.raw.components || inventory && inventory.components || [];
  return [...new Set([...screens, ...components].map((x) => x && x.nodeId).filter(Boolean))];
}

function selectPreviewCandidates(candidates, limit, groups) {
  const items = Array.isArray(candidates) ? candidates : [];
  const max = Math.max(0, Math.min(items.length, Number(limit) || 0));
  if (!max) return [];
  const groupByNodeId = new Map();
  for (const group of groups || []) for (const nodeId of group.members || []) groupByNodeId.set(nodeId, group.key);
  const selected = [];
  const remaining = items.map((item, index) => ({ item, index }));
  const groupCounts = new Map();
  const coveredGroups = new Set();
  const coveredFingerprints = new Set();
  const coveredViewports = new Set();
  const coveredThemes = new Set();
  const coveredStates = new Set();
  const groupKeyOf = (item) => groupByNodeId.get(item.nodeId) || item.semanticGroupKey || semanticScreenGroupKey(item);
  const bucket = (group, value) => `${group}::${value || 'unknown'}`;
  while (selected.length < max && remaining.length) {
    let bestIndex = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const { item, index } = remaining[i];
      const group = groupKeyOf(item);
      const fingerprint = item.composition && item.composition.fingerprint || item.nodeId;
      const viewport = item.viewportHint || 'unknown';
      const theme = item.themeHint || 'unknown';
      const state = item.stateHint || 'default';
      let score = 0;
      if (!coveredGroups.has(group)) score += 1200;
      if (!coveredFingerprints.has(bucket(group, fingerprint))) score += 520;
      if (!coveredStates.has(bucket(group, state))) score += 260;
      if (!coveredViewports.has(bucket(group, viewport))) score += 210;
      if (!coveredThemes.has(bucket(group, theme))) score += 180;
      if (state !== 'default') score += 80;
      if (['Modal', 'Drawer', 'States'].includes(item.pageTypeHint)) score += 50;
      score -= (groupCounts.get(group) || 0) * 65;
      score -= index / Math.max(1, items.length * 1000); // deterministic tie-breaker: source order
      if (score > bestScore) { bestScore = score; bestIndex = i; }
    }
    const [{ item }] = remaining.splice(bestIndex, 1);
    const group = groupKeyOf(item);
    const fingerprint = item.composition && item.composition.fingerprint || item.nodeId;
    const viewport = item.viewportHint || 'unknown';
    const theme = item.themeHint || 'unknown';
    const state = item.stateHint || 'default';
    const reasons = [];
    if (!coveredGroups.has(group)) reasons.push('new-semantic-family');
    if (!coveredFingerprints.has(bucket(group, fingerprint))) reasons.push('new-composition-state');
    if (!coveredViewports.has(bucket(group, viewport))) reasons.push(`viewport:${viewport}`);
    if (!coveredThemes.has(bucket(group, theme))) reasons.push(`theme:${theme}`);
    if (!coveredStates.has(bucket(group, state))) reasons.push(`state:${state}`);
    item.previewSelectionReason = reasons;
    selected.push(item);
    coveredGroups.add(group);
    coveredFingerprints.add(bucket(group, fingerprint));
    coveredViewports.add(bucket(group, viewport));
    coveredThemes.add(bucket(group, theme));
    coveredStates.add(bucket(group, state));
    groupCounts.set(group, (groupCounts.get(group) || 0) + 1);
  }
  return selected;
}

function summarizePreviewCoverage(candidates, selected, groups) {
  const groupByNodeId = new Map();
  for (const group of groups || []) for (const nodeId of group.members || []) groupByNodeId.set(nodeId, group.key);
  const groupOf = (item) => groupByNodeId.get(item.nodeId) || item.semanticGroupKey || semanticScreenGroupKey(item);
  const bucketSet = (items, value) => new Set((items || []).map((item) => `${groupOf(item)}::${value(item) || 'unknown'}`));
  const allGroups = new Set((candidates || []).map(groupOf));
  const selectedGroups = new Set((selected || []).map(groupOf));
  const allFingerprints = bucketSet(candidates, (item) => item.composition && item.composition.fingerprint || item.nodeId);
  const selectedFingerprints = bucketSet(selected, (item) => item.composition && item.composition.fingerprint || item.nodeId);
  return {
    strategy: 'semantic-diversity',
    candidates: (candidates || []).length,
    selected: (selected || []).length,
    omitted: Math.max(0, (candidates || []).length - (selected || []).length),
    semanticGroups: { covered: selectedGroups.size, total: allGroups.size },
    compositionStates: { covered: selectedFingerprints.size, total: allFingerprints.size },
    viewports: [...new Set((selected || []).map((item) => item.viewportHint || 'unknown'))],
    themes: [...new Set((selected || []).map((item) => item.themeHint || 'unknown'))]
  };
}

async function buildPreviewExports(inventory, settings) {
  const files = {};
  const candidates = inventory && inventory.screens || [];
  const requestedLimit = Number(settings && settings.aiPreviewLimit);
  const limit = Math.max(0, Math.min(80, Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : 36));
  // Do not let the first large family consume the whole preview budget. Large legacy pages
  // commonly put 20 list states first and the important modal/error/result states later.
  // A greedy diversity sampler covers semantic family, composition/state, viewport and theme
  // before adding another near-duplicate from an already well-covered family.
  const selected = selectPreviewCandidates(candidates, limit, inventory && inventory.groups || []);
  let completed = 0;
  let processed = 0;
  const failures = [];
  for (const item of selected) {
    try {
      const node = await figma.getNodeByIdAsync(item.nodeId);
      if (!node || typeof node.exportAsync !== 'function') {
        failures.push({ nodeId: item.nodeId, name: item.name, reason: '節點不存在或不支援 PNG 匯出' });
        continue;
      }
      const filename = `previews/${String(completed + 1).padStart(3, '0')}-${String(item.nodeId).replace(/[^a-zA-Z0-9_-]/g, '-')}-${kebabCase(item.name).slice(0, 60)}.png`;
      const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: 480 } });
      files[filename] = bytes;
      item.preview = filename;
      completed += 1;
    } catch (error) {
      failures.push({ nodeId: item.nodeId, name: item.name, reason: String(error && error.message || error || '未知錯誤') });
    } finally {
      processed += 1;
      progress('正在建立 AI 畫面預覽…', processed, selected.length);
    }
  }
  inventory.summary.previews = completed;
  inventory.summary.previewLimit = limit;
  inventory.summary.previewFailures = failures.length;
  inventory.summary.previewFailureSamples = failures.slice(0, 8);
  inventory.summary.previewCoverage = summarizePreviewCoverage(candidates, selected, inventory && inventory.groups || []);
  return files;
}

async function buildInventory(roots, scope) {
  const candidates = [];
  const components = [];
  const visited = new Set();
  for (let i = 0; i < roots.length; i += 1) {
    await walkRelevant(roots[i], candidates, components, visited, 0);
    progress('正在讀取設計結構…', i + 1, roots.length);
  }
  // Cross-reference this scan against whatever a PRIOR scan (of this page or a different
  // one) already migrated into the Hub, so re-scanning a second/third source page doesn't
  // silently produce duplicate screens/components in the organized library. See
  // findExistingMatch() for the matching rules.
  const hubIndex = await collectHubLibraryIndex(figma.currentPage.name);
  annotateExistingMatches(candidates, hubIndex);
  annotateExistingMatches(components, hubIndex);
  const rawScreens = candidates.filter((x) => x.kind === 'screen');
  const classifiedScreens = classifyScreenInventory(rawScreens);
  const reviewScreens = classifiedScreens.filter((x) => x.role === 'product-screen' || x.role === 'unknown');
  const supportingArtifacts = classifiedScreens.filter((x) => x.role === 'supporting-artifact');
  const containers = classifiedScreens.filter((x) => x.role === 'container');
  progress('正在核對本地元件實際使用關係…', 0, components.length);
  const usageEvidenceByRoot = await collectComponentUsageEvidence(components, reviewScreens);
  const componentById = new Map(components.map((component) => [component.nodeId, component]));
  for (const item of components) {
    const rootId = componentUsageRootId(item, componentById);
    const usageEvidence = usageEvidenceByRoot.get(rootId) || null;
    Object.assign(item, migrationScore(item, reviewScreens, usageEvidence));
    if (usageEvidence) item.usageEvidence = usageEvidence;
  }
  const reviewComponents = collapseComponentInventory(components);
  const groups = clusterScreens(reviewScreens);
  const reviewBatches = buildReviewBatches(groups, reviewScreens, reviewComponents);
  return {
    format: 'backoffice-design-inventory',
    version: INVENTORY_SCHEMA_VERSION,
    schemaVersion: INVENTORY_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    source: { fileName: figma.root.name, pageName: figma.currentPage.name, scope },
    constraints: { noExternalApi: true, dynamicPage: true, compressedLayerTree: true },
    summary: {
      roots: roots.length,
      screens: reviewScreens.length,
      components: reviewComponents.length,
      rawScreens: rawScreens.length,
      rawComponents: components.length,
      supportingArtifacts: supportingArtifacts.length,
      containers: containers.length,
      collapsedComponentVariants: Math.max(0, components.length - reviewComponents.length),
      reviewBatches: reviewBatches.length,
      instances: candidates.reduce((n, x) => n + (x.composition.instances || 0), 0),
      likelyDuplicateScreens: candidates.filter((x) => x.existingMatch).length,
      likelyDuplicateComponents: components.filter((x) => x.existingMatch).length,
      componentUsageDetection: usageEvidenceByRoot.size ? 'figma-main-component' : 'name-fallback'
    },
    groups,
    reviewBatches,
    screens: reviewScreens,
    components: reviewComponents,
    supportingArtifacts,
    containers,
    raw: { screens: classifiedScreens, components },
    namingHints: collectNamingHints(candidates)
  };
}

function buildReviewBatches(groups, screens, components) {
  const screenById = new Map((screens || []).map((s) => [s.nodeId, s]));
  const batches = (groups || []).map((group, index) => {
    const members = (group.members || []).map((id) => screenById.get(id)).filter(Boolean);
    return {
      batchId: `screen-family-${String(index + 1).padStart(2, '0')}`,
      suggestedCanonicalFamilyId: group.suggestedCanonicalId,
      screenNodeIds: members.map((m) => m.nodeId),
      viewports: [...new Set(members.map((m) => m.viewportHint))],
      themes: [...new Set(members.map((m) => m.themeHint))],
      states: [...new Set(members.map((m) => m.stateHint))],
      differenceType: group.differenceType
    };
  });
  if ((components || []).length) batches.push({
    batchId: 'component-candidates', type: 'components', componentNodeIds: components.map((c) => c.nodeId),
    note: '元件依 Component Set 折疊；AI 應根據使用情境與 sourceLayer 再決定 migrate/candidate。'
  });
  return batches;
}

// --- Cross-scan duplicate detection -----------------------------------------------------
// Scans the Hub's already-organized pages (excluding Intake/Guide and the page currently
// being scanned) and returns a lightweight index of previously migrated screens/components,
// so a later scan of a different source page can recognize "this was already organized" and
// avoid recommending it for migration a second time.
async function collectHubLibraryIndex(excludePageName, opts) {
  // v1.5.10：掃描 Intake 只需要 canonicalId 衝突檢查，不算組成指紋（每個元件都要走一遍圖層，是變慢的主因）
  const withFp = !(opts && opts.fingerprint === false);
  const index = [];
  for (const page of figma.root.children) {
    if (!isHubAssetPageName(page.name) || page.name === excludePageName) continue;
    try { await page.loadAsync(); } catch (_) { continue; }
    let children = [];
    try { children = page.children; } catch (_) { continue; }
    for (const child of children) collectHubIndexNode(child, page.name, index, 0, withFp);
  }
  return index;
}

function collectHubIndexNode(node, pageName, index, depth, withFp) {
  if (depth > 10) return;
  if (withFp === undefined) withFp = true;
  let meta;
  try { meta = readMetadata(node); } catch (_) { return; }
  if (meta && meta.canonicalId && (meta.kind === 'screen' || meta.kind === 'component')) {
    let fingerprint = '';
    if (withFp) { try { fingerprint = summarizeComposition(node).fingerprint; } catch (_) {} }
    let key = '';
    try { key = (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') ? (node.key || '') : ''; } catch (_) {}
    index.push({
      nodeId: node.id,
      page: pageName,
      canonicalId: meta.canonicalId,
      displayNameZh: meta.displayNameZh || '',
      displayNameEn: meta.displayNameEn || '',
      kind: meta.kind,
      viewport: meta.viewport || '',
      state: meta.state || '',
      key,
      normalizedName: normalizeName(meta.displayNameEn || meta.displayNameZh || node.name),
      fingerprint
    });
    return; // an already-tagged asset's own internals are implementation detail, not separate entries
  }
  let children = [];
  try { children = 'children' in node ? node.children : []; } catch (_) { return; }
  // 實例裡面不會有 Hub 資產，不往下走
  if (node.type === 'INSTANCE') return;
  for (const child of children) collectHubIndexNode(child, pageName, index, depth + 1, withFp);
}

function annotateExistingMatches(items, hubIndex) {
  for (const item of items) {
    const match = findExistingMatch(item, hubIndex);
    if (match) item.existingMatch = match;
  }
}

// Matching, strongest signal first:
//  1. Same Figma component `key` (own key for a COMPONENT/COMPONENT_SET, or the underlying
//     main component's key for an INSTANCE) — this is the same actual component being seen
//     again from a second page, not merely a similar-looking one.
//  2. Same normalized name AND identical composition fingerprint — very likely the exact
//     same screen/component copy-pasted onto (or re-scanned from) another page.
//  3. Same normalized name only — plausible but weaker; flagged for human/GPT confirmation
//     rather than treated as certain.
function findExistingMatch(item, hubIndex) {
  if (!hubIndex || !hubIndex.length) return null;
  const keyCandidates = [item.key, item.mainComponent && item.mainComponent.key].filter(Boolean);
  const normalized = normalizeName(item.name);
  let best = null;
  for (const entry of hubIndex) {
    if (entry.key && keyCandidates.includes(entry.key)) {
      return {
        canonicalId: entry.canonicalId, displayNameZh: entry.displayNameZh, displayNameEn: entry.displayNameEn,
        page: entry.page, confidence: 'key', reason: '與 Hub 內既有資產的 Figma key 相同，應為同一元件'
      };
    }
    if (normalized && entry.normalizedName && entry.normalizedName === normalized) {
      const structureMatch = Boolean(item.composition) && entry.fingerprint === item.composition.fingerprint;
      const candidate = {
        canonicalId: entry.canonicalId, displayNameZh: entry.displayNameZh, displayNameEn: entry.displayNameEn,
        page: entry.page, confidence: structureMatch ? 'name-structure' : 'name-only',
        reason: structureMatch ? '名稱與內部結構皆相符，很可能是重複擷取同一畫面/元件' : '名稱相似但結構不同，請確認是否為新版本或誤判'
      };
      if (!best || (candidate.confidence === 'name-structure' && best.confidence !== 'name-structure')) best = candidate;
    }
  }
  return best;
}

async function walkRelevant(node, candidates, components, visited, depth) {
  if (!node || visited.has(node.id) || depth > 12) return;
  visited.add(node.id);
  if (node.type !== 'PAGE' && TOP_LEVEL_TYPES.has(node.type)) {
    const record = await describeNode(node);
    if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') components.push(record);
    if (isScreenCandidate(node, depth)) candidates.push(record);
  }
  if (!('children' in node) || !CONTAINER_TYPES.has(node.type)) return;
  for (const child of node.children) {
    // GROUP is always transparent: legacy files frequently nest screens inside one or
    // more plain Groups (e.g. Section > Group > Group > Frame), and skipping those at
    // depth >= 2 would silently drop real screens/components from the inventory.
    if (depth < 2 || TOP_LEVEL_TYPES.has(child.type) || child.type === 'INSTANCE' || child.type === 'GROUP') {
      await walkRelevant(child, candidates, components, visited, depth + 1);
    }
  }
}

function isScreenCandidate(node, depth) {
  if (node.type === 'SECTION') return true;
  if (node.type === 'FRAME') {
    if (depth <= 2 && node.width >= 280 && node.height >= 180) return true;
    return isNestedAtomicScreenFrame(node);
  }
  return false;
}

function isNestedAtomicScreenFrame(node) {
  if (!node || node.type !== 'FRAME' || node.width < 280 || node.height < 480) return false;
  let current = node.parent;
  let distance = 0;
  while (current && current.type !== 'PAGE' && current.type !== 'DOCUMENT' && distance < 8) {
    // Once another FRAME sits between this node and the device Section, this is ordinary screen
    // internals (header/table/card/content), not another independently migratable screen.
    if (current.type === 'FRAME' || current.type === 'COMPONENT' || current.type === 'COMPONENT_SET' || current.type === 'INSTANCE') return false;
    if (current.type === 'SECTION' && hasExplicitViewportLabel(current.name)) return true;
    current = current.parent;
    distance += 1;
  }
  return false;
}

function hasExplicitViewportLabel(value) {
  const text = String(value || '').toLowerCase();
  return /(^|[^a-z])(desktop|pc|tablet|ipad|mobile|phone)([^a-z]|$)/i.test(text)
    || /電腦版|桌面版|平板版|手機版/.test(text);
}

async function describeNode(node) {
  const path = nodePath(node);
  const composition = summarizeComposition(node);
  const texts = collectTexts(node, 10, 80);
  const table = detectTable(node);
  const variableMetadata = getVariableMetadata(node);
  const base = {
    nodeId: node.id,
    type: node.type,
    kind: node.type === 'FRAME' || node.type === 'SECTION' ? 'screen' : 'component',
    name: node.name,
    parentPath: path,
    parentNodeId: node.parent && node.parent.id || '',
    parentType: node.parent && node.parent.type || '',
    x: round(node.x), y: round(node.y), width: round(node.width), height: round(node.height),
    viewportHint: inferViewport(node, node.type === 'COMPONENT' || node.type === 'COMPONENT_SET' ? 'component' : 'screen'),
    stateHint: inferStateFromNode(node),
    pageTypeHint: inferPageTypeFromNode(node, texts),
    autoLayout: getAutoLayout(node),
    composition,
    textSummary: texts,
    table,
    componentProperties: getComponentProperties(node),
    variantOptions: getVariantOptions(node),
    variableMetadata,
    themeHint: inferTheme(node, variableMetadata),
    pluginMetadata: readMetadata(node)
  };
  if (node.type === 'INSTANCE') {
    const main = await safeMainComponent(node);
    base.mainComponent = main ? { nodeId: main.id, name: main.name, remote: Boolean(main.remote), key: main.key || '' } : null;
  }
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
    base.remote = Boolean(node.remote);
    base.key = node.key || '';
    base.localDependencies = collectLocalDependencies(node);
  }
  return base;
}

async function safeMainComponent(instance) {
  try { return await instance.getMainComponentAsync(); } catch (_) { return null; }
}

function nodePath(node) {
  const names = [];
  let current = node;
  while (current && current.type !== 'DOCUMENT') {
    names.unshift(current.name || current.type);
    current = current.parent;
  }
  return names.join(' / ');
}

function round(value) { return Number.isFinite(value) ? Math.round(value * 100) / 100 : 0; }

function getAutoLayout(node) {
  if (!('layoutMode' in node)) return null;
  return {
    mode: node.layoutMode,
    primaryAxisSizingMode: node.primaryAxisSizingMode,
    counterAxisSizingMode: node.counterAxisSizingMode,
    itemSpacing: node.itemSpacing,
    padding: [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft]
  };
}

function summarizeComposition(node) {
  const counts = {};
  const instanceNames = {};
  let visited = 0;
  function visit(current, depth) {
    if (!current || visited >= 500 || depth > 5) return;
    visited += 1;
    counts[current.type] = (counts[current.type] || 0) + 1;
    if (current.type === 'INSTANCE') instanceNames[current.name] = (instanceNames[current.name] || 0) + 1;
    if ('children' in current) for (const child of current.children) visit(child, depth + 1);
  }
  visit(node, 0);
  return {
    nodeTypes: counts,
    instances: counts.INSTANCE || 0,
    topInstances: Object.entries(instanceNames).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name, count]) => ({ name, count })),
    fingerprint: Object.keys(counts).sort().map((k) => `${k}:${counts[k]}`).join('|')
  };
}

function collectTexts(node, limit, maxLength) {
  const result = [];
  function visit(current, depth) {
    if (result.length >= limit || depth > 5) return;
    if (current.type === 'TEXT') {
      const value = String(current.characters || '').replace(/\s+/g, ' ').trim();
      if (value) result.push(value.slice(0, maxLength));
    }
    if ('children' in current) for (const child of current.children) visit(child, depth + 1);
  }
  visit(node, 0);
  return [...new Set(result)];
}

function detectTable(node) {
  const name = String(node.name || '').toLowerCase();
  const texts = collectTexts(node, 40, 60);
  const likely = /table|列表|清單|list|grid/.test(name) || texts.length >= 12;
  if (!likely) return null;
  const actions = texts.filter((x) => /編輯|刪除|查看|詳情|edit|delete|view|more|action/i.test(x)).slice(0, 10);
  return { likely: true, columns: texts.slice(0, 12), actions: [...new Set(actions)] };
}

function getComponentProperties(node) {
  try {
    if (!('componentProperties' in node) || !node.componentProperties) return {};
    const output = {};
    for (const [key, value] of Object.entries(node.componentProperties)) {
      output[key] = { type: value.type, value: value.value };
    }
    return output;
  } catch (_) { return {}; }
}

function parseVariantAssignmentsFromName(value) {
  return String(value || '').split(',').map((part) => {
    const raw = part.trim();
    const splitAt = raw.indexOf('=');
    if (splitAt <= 0) return null;
    const name = raw.slice(0, splitAt).trim();
    const option = raw.slice(splitAt + 1).trim();
    return name && option ? { name, option, raw } : null;
  }).filter(Boolean);
}

// Strict read-only export: derive Variant properties from child Component names instead of
// touching the native property-definition schema. Reading that schema on large or legacy
// Libraries can make Figma normalize it and mark many masters as unpublished changes even
// though the plugin never assigned a value.
function getSafeVariantPropertySchemas(node) {
  try {
    const setNode = node && node.type === 'COMPONENT_SET'
      ? node
      : node && node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET'
        ? node.parent
        : null;
    if (!setNode || !('children' in setNode)) return [];
    const schemas = new Map();
    for (const child of setNode.children) {
      if (!child || child.type !== 'COMPONENT') continue;
      for (const assignment of parseVariantAssignmentsFromName(child.name)) {
        if (!schemas.has(assignment.name)) schemas.set(assignment.name, { name: assignment.name, type: 'VARIANT', defaultValue: assignment.option, variantOptions: [] });
        const schema = schemas.get(assignment.name);
        if (!schema.variantOptions.includes(assignment.option)) schema.variantOptions.push(assignment.option);
      }
    }
    return [...schemas.values()];
  } catch (_) { return []; }
}

function getVariantOptions(node) {
  try {
    if (node.type === 'COMPONENT_SET') return getSafeVariantPropertySchemas(node);
    if (node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET') {
      return String(node.name).split(',').map((part) => part.trim()).filter(Boolean);
    }
  } catch (_) {}
  return [];
}

function getComponentPropertyDefinitionsForExport(node) {
  const output = {};
  for (const schema of getSafeVariantPropertySchemas(node)) {
    output[schema.name] = {
      type: 'VARIANT',
      defaultValue: schema.defaultValue,
      variantOptions: [...schema.variantOptions]
    };
  }
  return output;
}

function figmaNodeUrl(fileKey, nodeId) {
  if (!fileKey || !nodeId) return '';
  return `https://www.figma.com/design/${fileKey}?node-id=${String(nodeId).replace(/:/g, '-')}`;
}

async function readNativeFigmaExportData(node, fileKey) {
  const nodeId = node && node.id || '';
  const base = {
    figmaType: node && node.type || '',
    componentKey: '',
    componentSetKey: '',
    // Safe export deliberately does not call getPublishStatusAsync(). In very large
    // libraries that API can make Figma recalculate the publish graph for every variant;
    // users then see a fresh "Review unpublished changes" cycle immediately after a
    // knowledge export. Publishing remains Figma's responsibility and source of truth.
    publishStatus: 'NOT_CHECKED',
    componentSetPublishStatus: 'NOT_CHECKED',
    publishStatusChecked: false,
    published: null,
    componentPropertyReadMode: 'variant-name-derived',
    figmaUrl: figmaNodeUrl(fileKey, nodeId),
    componentProperties: {},
    variantOptions: []
  };
  if (!node || !['COMPONENT', 'COMPONENT_SET'].includes(node.type)) return base;

  const parentSet = node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET' ? node.parent : null;
  if (node.type === 'COMPONENT') base.componentKey = node.key || '';
  if (node.type === 'COMPONENT_SET') base.componentSetKey = node.key || '';
  if (parentSet) base.componentSetKey = parentSet.key || '';
  const propertySource = parentSet || node;
  base.componentProperties = getComponentPropertyDefinitionsForExport(propertySource);
  base.variantOptions = getVariantOptions(propertySource);

  return base;
}

async function enrichKnowledgeRecordsWithNativeFigma(records, options) {
  const source = Array.isArray(records) ? records : [];
  const fileKey = figma.fileKey || '';
  const batchSize = Math.max(5, Math.min(50, Number(options && options.batchSize) || 25));
  const enriched = [];
  for (let start = 0; start < source.length; start += batchSize) {
    const batch = source.slice(start, start + batchSize);
    const rows = await Promise.all(batch.map(async (record) => {
      let node = null;
      try { node = await figma.getNodeByIdAsync(record.nodeId); } catch (_) {}
      const native = await readNativeFigmaExportData(node, fileKey);
      return { ...record, ...native };
    }));
    enriched.push(...rows);
    if (!options || options.progress !== false) progress('正在以嚴格唯讀模式讀取 Library Key 與 Variant 名稱…', Math.min(start + batch.length, source.length), source.length);
  }
  return enriched;
}

function buildLibraryReadiness(records, fileKey) {
  const components = (records || []).filter((record) => record.kind === 'component');
  const nativeComponents = components.filter((record) => ['COMPONENT', 'COMPONENT_SET'].includes(record.figmaType));
  const keyedComponents = nativeComponents.filter((record) => Boolean(record.componentKey || record.componentSetKey));
  return {
    mode: 'safe-key-index',
    publishStatusChecked: false,
    fileKeyAvailable: Boolean(fileKey),
    components: components.length,
    nativeComponents: nativeComponents.length,
    keyedComponents: keyedComponents.length,
    publishedComponents: null,
    callableComponents: null,
    nonNativeComponents: components.length - nativeComponents.length,
    missingComponentKeys: nativeComponents.length - keyedComponents.length,
    unpublishedComponents: null,
    publishStatusUnavailable: null
  };
}

function getVariableMetadata(node) {
  try {
    const aliases = [];
    const bound = node.boundVariables || {};
    for (const [field, value] of Object.entries(bound)) {
      const refs = Array.isArray(value) ? value : [value];
      for (const ref of refs) if (ref && ref.id) aliases.push({ field, variableId: ref.id });
    }
    return aliases;
  } catch (_) { return []; }
}

function inferTheme(node, vars) {
  // Nearest explicit label wins. A broad ancestor named "Light / Dark examples" must not
  // overwrite a child explicitly named "Dark Mobile".
  for (const name of nodeContextNames(node)) {
    const text = name.toLowerCase();
    const light = /light|淺色/.test(text);
    const dark = /dark|深色/.test(text);
    if (light || dark) return light && dark ? 'both' : dark ? 'dark' : 'light';
  }
  return (vars || []).length ? 'variables' : 'unknown';
}

function nodeContextNames(node) {
  const names = [];
  let current = node;
  let depth = 0;
  while (current && current.type !== 'DOCUMENT' && depth < 8) {
    if (current.name) names.push(current.name);
    current = current.parent;
    depth += 1;
  }
  return names;
}

function nodeContextText(node) {
  return nodeContextNames(node).join(' / ');
}

function inferViewport(node, kind) {
  for (const contextName of nodeContextNames(node)) {
    const name = contextName.toLowerCase();
    if (/mobile|手機|iphone|android/.test(name)) return 'mobile';
    if (/tablet|平板|ipad/.test(name)) return 'tablet';
    if (/desktop|桌面|\bpc\b|\bweb\b/.test(name)) return 'desktop';
  }
  // A 320px-wide component is not a mobile screen. Width is only weak evidence for actual
  // screen/container candidates; components remain device-agnostic unless their names or
  // ancestor names explicitly say otherwise.
  if (kind === 'component' || node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') return 'unknown';
  if (node.width < 600) return 'mobile';
  if (node.width < 1000) return 'tablet';
  if (node.width >= 1000) return 'desktop';
  return 'unknown';
}

function inferState(name) {
  const value = String(name || '').toLowerCase();
  const rules = [
    ['modal-open', /modal.?open|彈窗開啟|modal/], ['loading', /loading|載入/], ['empty', /empty|空狀態/],
    ['error', /error|錯誤/], ['disabled', /disabled|停用/], ['expanded', /expanded|展開/],
    ['collapsed', /collapsed|收合/], ['default', /default|預設/]
  ];
  const found = rules.find(([, regex]) => regex.test(value));
  return found ? found[0] : 'default';
}

function inferStateFromNode(node) {
  for (const name of nodeContextNames(node)) {
    const value = String(name || '').toLowerCase();
    const state = inferState(value);
    if (state !== 'default' || /\bdefault\b|預設/.test(value)) return state;
  }
  return 'default';
}

function inferPageType(name, texts) {
  const value = `${name} ${texts.join(' ')}`.toLowerCase();
  const rules = [
    ['Create', /create|新增|建立/], ['Edit', /edit|編輯/], ['Detail', /detail|詳情|詳細/],
    ['Dashboard', /dashboard|儀表板|總覽/], ['Modal', /modal|彈窗/], ['Drawer', /drawer|側欄/],
    ['States', /\bstates?\b|狀態/], ['Flow', /\bflow\b|流程/], ['List', /\blist\b|\btable\b|列表|清單/]
  ];
  const found = rules.find(([, regex]) => regex.test(value));
  return found ? found[0] : 'Other';
}

function inferPageTypeFromNode(node, texts) {
  const own = inferPageType(node && node.name || '', texts || []);
  if (own !== 'Other') return own;
  const contexts = nodeContextNames(node).slice(1);
  for (const name of contexts) {
    const inferred = inferPageType(name, []);
    if (inferred !== 'Other') return inferred;
  }
  return 'Other';
}

function collectLocalDependencies(node) {
  const result = [];
  function visit(current, depth) {
    if (depth > 6 || result.length >= 50) return;
    if (current.type === 'INSTANCE') result.push({ nodeId: current.id, name: current.name });
    if ('children' in current) for (const child of current.children) visit(child, depth + 1);
  }
  visit(node, 0);
  return result;
}

function componentUsageRootId(component, componentById) {
  if (!component) return '';
  if (component.type === 'COMPONENT' && component.parentType === 'COMPONENT_SET' && componentById && componentById.has(component.parentNodeId)) return component.parentNodeId;
  return component.nodeId || '';
}

function nearestTrackedAncestor(node, screenById, componentRootById) {
  let current = node && node.parent;
  let depth = 0;
  while (current && current.type !== 'DOCUMENT' && depth < 40) {
    if (screenById.has(current.id)) return { kind: 'screen', id: current.id };
    if (componentRootById.has(current.id)) return { kind: 'component', id: componentRootById.get(current.id) };
    current = current.parent;
    depth += 1;
  }
  return null;
}

async function collectComponentUsageEvidence(components, screens) {
  const componentById = new Map((components || []).map((item) => [item.nodeId, item]));
  const componentRootById = new Map();
  const roots = new Set();
  for (const item of components || []) {
    const rootId = componentUsageRootId(item, componentById);
    if (!rootId) continue;
    componentRootById.set(item.nodeId, rootId);
    roots.add(rootId);
  }
  const screenById = new Map((screens || []).map((screen) => [screen.nodeId, screen]));
  const internal = new Map([...roots].map((rootId) => [rootId, {
    available: false,
    directInstanceNodeIds: new Set(),
    screenNodeIds: new Set(),
    dependencyOwners: new Set(),
    dependencyInstanceNodeIds: new Set()
  }]));
  let supportedNodes = 0;
  let processedNodes = 0;
  for (const component of components || []) {
    processedNodes += 1;
    if (component.type !== 'COMPONENT') {
      progress('正在核對本地元件實際使用關係…', processedNodes, (components || []).length);
      continue;
    }
    let node = null;
    try { node = await figma.getNodeByIdAsync(component.nodeId); } catch (_) { node = null; }
    if (!node || typeof node.getInstancesAsync !== 'function') {
      progress('正在核對本地元件實際使用關係…', processedNodes, (components || []).length);
      continue;
    }
    supportedNodes += 1;
    const targetRoot = componentUsageRootId(component, componentById);
    const evidence = internal.get(targetRoot);
    if (!evidence) {
      progress('正在核對本地元件實際使用關係…', processedNodes, (components || []).length);
      continue;
    }
    evidence.available = true;
    let instances = [];
    try { instances = await node.getInstancesAsync(); } catch (_) { instances = []; }
    for (const instance of instances || []) {
      const owner = nearestTrackedAncestor(instance, screenById, componentRootById);
      if (!owner) continue;
      if (owner.kind === 'screen') {
        evidence.directInstanceNodeIds.add(instance.id);
        evidence.screenNodeIds.add(owner.id);
      } else if (owner.kind === 'component' && owner.id !== targetRoot) {
        evidence.dependencyOwners.add(owner.id);
        evidence.dependencyInstanceNodeIds.add(instance.id);
      }
    }
    progress('正在核對本地元件實際使用關係…', processedNodes, (components || []).length);
  }
  // If A is used by a product screen and A contains B, B is also a real dependency of every
  // screen using A. Propagate those screen contexts through nested component dependencies.
  for (let pass = 0; pass < roots.size; pass += 1) {
    let changed = false;
    for (const evidence of internal.values()) {
      for (const ownerId of evidence.dependencyOwners) {
        const owner = internal.get(ownerId);
        if (!owner) continue;
        for (const screenId of owner.screenNodeIds) {
          if (!evidence.screenNodeIds.has(screenId)) { evidence.screenNodeIds.add(screenId); changed = true; }
        }
      }
    }
    if (!changed) break;
  }
  const result = new Map();
  if (!supportedNodes) return result;
  for (const [rootId, evidence] of internal) {
    const screenRows = [...evidence.screenNodeIds].map((id) => screenById.get(id)).filter(Boolean);
    const usedByViewports = [...new Set(screenRows.map((screen) => screen.viewportHint || 'unknown'))];
    const usedByThemes = [...new Set(screenRows.map((screen) => screen.themeHint || 'unknown'))];
    const directInstanceCount = evidence.directInstanceNodeIds.size;
    const nestedDependencyCount = evidence.dependencyInstanceNodeIds.size;
    const usedByScreenCount = evidence.screenNodeIds.size;
    result.set(rootId, {
      source: 'figma-main-component',
      available: evidence.available,
      directInstanceCount,
      nestedDependencyCount,
      effectiveUsageCount: Math.max(directInstanceCount, usedByScreenCount),
      usedByScreenCount,
      usedByScreenNodeIds: [...evidence.screenNodeIds].slice(0, 60),
      usedByViewports,
      usedByThemes,
      usedByComponentCount: evidence.dependencyOwners.size,
      usedByComponentNodeIds: [...evidence.dependencyOwners].slice(0, 40)
    });
  }
  return result;
}

function migrationScore(component, screens, usageEvidence) {
  let score = 0;
  const reasons = [];
  const local = !component.remote;
  if (local) { score += 30; reasons.push('本地元件 +30'); }
  if (component.type === 'COMPONENT_SET') { score += 20; reasons.push('Component Set +20'); }
  const componentName = normalizeComponentUsageName(component.name);
  const nameUsage = screens.reduce((n, s) => n + (s.composition.topInstances || []).filter((i) => normalizeComponentUsageName(i.name) === componentName).reduce((a, i) => a + i.count, 0), 0);
  const hasStructuralUsage = Boolean(usageEvidence && usageEvidence.available);
  const usageCount = hasStructuralUsage ? Number(usageEvidence.effectiveUsageCount || 0) : nameUsage;
  const usedByScreenCount = hasStructuralUsage ? Number(usageEvidence.usedByScreenCount || 0) : 0;
  if (usageCount > 1 || usedByScreenCount > 1) { score += 20; reasons.push(`多畫面使用 +20（${Math.max(usageCount, usedByScreenCount)} 個畫面情境）`); }
  const viewports = hasStructuralUsage
    ? new Set(usageEvidence.usedByViewports || [])
    : new Set(screens.filter((s) => (s.composition.topInstances || []).some((i) => normalizeComponentUsageName(i.name) === componentName)).map((s) => s.viewportHint));
  if (viewports.size > 1) { score += 20; reasons.push('跨 RWD +20'); }
  if ((component.variantOptions || []).length) { score += 15; reasons.push('有 Variant +15'); }
  if (component.remote) { score -= 100; reasons.push('Remote/Vendor -100'); }
  if (usageCount <= 1 && !(usageEvidence && usageEvidence.usedByComponentCount > 0)) { score -= 15; reasons.push(hasStructuralUsage ? '產品畫面使用不足 -15' : '名稱比對僅使用一次 -15'); }
  if (usageEvidence && usageEvidence.usedByComponentCount > 0) reasons.push(`被 ${usageEvidence.usedByComponentCount} 個本地元件依賴`);
  if (/wrapper|container|包裝/i.test(component.name)) { score -= 15; reasons.push('Wrapper -15'); }
  return {
    migrationScore: score,
    migrationRecommendation: score >= 40 ? 'migrate' : score >= 10 ? 'candidate' : 'skip',
    migrationReasons: reasons,
    usageCount,
    usageCountMethod: hasStructuralUsage ? 'figma-main-component' : 'name-fallback'
  };
}

function normalizeComponentUsageName(value) {
  return normalizeName(String(value || '').replace(/^[^/]+\//, '').replace(/\b(instance|copy)\b/gi, ''));
}

// The raw inventory remains lossless, while the AI-facing inventory gets one record per
// reusable asset. Child COMPONENT variants are represented by their COMPONENT_SET instead of
// appearing as hundreds of independent migration candidates.
function collapseComponentInventory(components) {
  const byId = new Map((components || []).map((c) => [c.nodeId, c]));
  const childrenBySet = new Map();
  for (const item of components || []) {
    if (item.type !== 'COMPONENT' || item.parentType !== 'COMPONENT_SET') continue;
    if (!childrenBySet.has(item.parentNodeId)) childrenBySet.set(item.parentNodeId, []);
    childrenBySet.get(item.parentNodeId).push(item);
  }
  const result = [];
  for (const item of components || []) {
    if (item.type === 'COMPONENT' && item.parentType === 'COMPONENT_SET' && byId.has(item.parentNodeId)) continue;
    const children = childrenBySet.get(item.nodeId) || [];
    result.push({
      ...item,
      responsiveSupport: item.viewportHint === 'unknown' ? 'device-agnostic' : item.viewportHint,
      childVariantCount: children.length,
      childVariantNodeIds: children.map((c) => c.nodeId),
      childVariantNames: children.slice(0, 40).map((c) => c.name)
    });
  }
  return result;
}

function classifyScreenInventory(screens) {
  return (screens || []).map((screen) => {
    const descendants = screens.filter((other) => other.nodeId !== screen.nodeId && other.parentPath && screen.parentPath && other.parentPath.startsWith(`${screen.parentPath} / `));
    const text = `${screen.name || ''} ${screen.parentPath || ''}`.toLowerCase();
    const evidence = [];
    let role = 'product-screen';
    let confidence = 0.82;
    const supportPattern = /user\s*(story|flow)|使用者故事|使用者流程|規格|spec(?:ification)?|annotation|註解|說明稿|驗證邏輯|api\b|tooltip|教學指引|元件展示|component\s*(showcase|inventory)|states?\s*(showcase|demo)/i;
    if (supportPattern.test(text)) {
      role = 'supporting-artifact'; confidence = 0.94;
      evidence.push('名稱或路徑符合流程、規格、說明或元件展示');
    } else if (screen.type === 'SECTION' && descendants.length) {
      role = 'container'; confidence = 0.96;
      evidence.push(`包含 ${descendants.length} 個候選子畫面`);
    } else if (screen.type === 'SECTION') {
      role = 'unknown'; confidence = 0.55;
      evidence.push('獨立 Section，無足夠證據判定為正式產品畫面');
    } else {
      evidence.push('可視尺寸 Frame，且不符合容器或規格附件規則');
    }
    return { ...screen, role, roleConfidence: confidence, roleEvidence: evidence, needsHumanReview: confidence < 0.7 };
  });
}

function clusterScreens(items) {
  const screens = items.filter((x) => x.kind === 'screen');
  const groups = new Map();
  for (const screen of screens) {
    const key = semanticScreenGroupKey(screen);
    screen.semanticGroupKey = key;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(screen);
  }
  return [...groups.entries()].map(([key, members]) => ({
    key,
    members: members.map((x) => x.nodeId),
    suggestedCanonicalId: kebabCase(key),
    differenceType: compareMembers(members)
  }));
}

function semanticScreenGroupKey(screen) {
  const path = String(screen && screen.parentPath || '');
  const segments = path.split(/\s+\/\s+/).map((part) => part.trim()).filter(Boolean);
  const ownName = String(screen && screen.name || '').trim();
  if (segments.length && normalizePathToken(segments[segments.length - 1]) === normalizePathToken(ownName)) segments.pop();
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const segment = segments[i];
    if (isGenericScreenVariantLabel(segment) || isGenericOrganizerLabel(segment)) continue;
    const normalized = normalizeName(segment);
    if (normalized && !isGenericScreenVariantLabel(normalized) && !isGenericOrganizerLabel(normalized)) return normalized;
  }
  const own = normalizeName(ownName);
  return own || String(screen && screen.nodeId || 'unnamed-screen');
}

function normalizePathToken(value) {
  return String(value || '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
}

function isGenericScreenVariantLabel(value) {
  const text = normalizePathToken(value)
    .replace(/light|dark|淺色|深色/g, '')
    .replace(/desktop|tablet|mobile|iphone|android|ipad|\bpc\b|\bweb\b|桌面|平板|手機/g, '')
    .replace(/default|loading|empty|error|modal open|預設|載入|空狀態|錯誤|展開|收合/g, '')
    .replace(/[0-9#]+/g, '')
    .trim();
  return !text;
}

function isGenericOrganizerLabel(value) {
  const text = normalizePathToken(value);
  return /^(key screens?|screens?|frames?|pages?|畫面|設計稿|root|section|container)$/.test(text)
    || /^key screens?\b/.test(text);
}

function normalizeName(value) {
  return String(value || '').toLowerCase()
    .replace(/20\d{2}[\/_-]\d{1,2}[\/_-]\d{1,2}/g, '')
    .replace(/desktop|tablet|mobile|web|iphone|android|ipad|\bpc\b|桌面|平板|手機/g, '')
    .replace(/light|dark|淺色|深色/g, '')
    .replace(/default|loading|empty|error|modal.?open|預設|載入|空狀態|錯誤/g, '')
    .replace(/\b(v\d+|copy|final|old|new)\b/g, '')
    .replace(/[\/_,()\[\]-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function compareMembers(members) {
  if (members.length < 2) return 'different-screen';
  const fp = new Set(members.map((x) => x.composition.fingerprint));
  if (fp.size === 1) {
    const text = new Set(members.map((x) => JSON.stringify(x.textSummary)));
    return text.size === 1 ? 'exact-duplicate' : 'data-only';
  }
  const viewport = new Set(members.map((x) => x.viewportHint));
  if (viewport.size > 1) return 'schema-variant';
  const states = new Set(members.map((x) => x.stateHint));
  if (states.size > 1) return 'feature-variant';
  return members.some((x) => x.composition.instances > 10) ? 'extended-variant' : 'different-screen';
}

function collectNamingHints(items) {
  return [...new Set(items.map((x) => normalizeName(x.name)).filter(Boolean))].slice(0, 60);
}

function kebabCase(value) {
  return String(value || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, '-')
    .replace(/^-+|-+$/g, '').toLowerCase() || 'unnamed';
}

function inventoryToMarkdown(inv) {
  const lines = [
    '# AI Review Package', '',
    `- Scan ID：${inv.reviewContext && inv.reviewContext.scanId || 'legacy'}`,
    `- Inventory digest：${inv.reviewContext && inv.reviewContext.inventoryDigest || 'legacy'}`,
    `- 審查批次：${inv.reviewContext && inv.reviewContext.batchId && inv.reviewContext.batchId !== 'full' ? `${inv.reviewContext.batchIndex}/${inv.reviewContext.totalBatches}（${inv.reviewContext.batchId}）` : '完整資料包'}`,
    `- 來源檔案：${inv.source.fileName}`,
    `- Page：${inv.source.pageName}`,
    `- 產生時間：${inv.generatedAt}`,
    `- AI 審查 Screens：${inv.summary.screens}（原始掃描 ${inv.summary.rawScreens || inv.summary.screens}）`,
    `- AI 審查 Components：${inv.summary.components}（原始掃描 ${inv.summary.rawComponents || inv.summary.components}）`,
    `- 容器：${inv.summary.containers || 0}`,
    `- 流程／規格附件：${inv.summary.supportingArtifacts || 0}`,
    `- 已折疊 Component Set 子 Variant：${inv.summary.collapsedComponentVariants || 0}`,
    `- 語意審查批次：${inv.summary.reviewBatches || 0}`,
    `- 元件使用量判斷：${inv.summary.componentUsageDetection || 'name-fallback'}`,
    `- 縮圖覆蓋：${inv.summary.previewCoverage ? `${inv.summary.previewCoverage.selected}/${inv.summary.previewCoverage.candidates}；語意群組 ${inv.summary.previewCoverage.semanticGroups.covered}/${inv.summary.previewCoverage.semanticGroups.total}；結構狀態 ${inv.summary.previewCoverage.compositionStates.covered}/${inv.summary.previewCoverage.compositionStates.total}` : '尚未產生'}`,
    `- 疑似已在 Hub 整理過（Screens）：${inv.summary.likelyDuplicateScreens || 0}`,
    `- 疑似已在 Hub 整理過（Components）：${inv.summary.likelyDuplicateComponents || 0}`, '',
    '## Screen Inventory', ''
  ];
  for (const s of inv.screens) {
    lines.push(`### ${s.name}`, '', `- nodeId: \`${s.nodeId}\``, `- preview: ${s.preview || '—'}`, `- path: ${s.parentPath}`, `- role: ${s.role}（confidence ${s.roleConfidence}）`, `- role evidence: ${(s.roleEvidence || []).join('；') || '—'}`, `- viewport: ${s.viewportHint}`, `- theme: ${s.themeHint}`, `- state: ${s.stateHint}`, `- pageType: ${s.pageTypeHint}`, `- size: ${s.width} × ${s.height}`, `- composition: ${s.composition.fingerprint}`, `- text: ${s.textSummary.join(' ｜ ') || '—'}`);
    if (s.existingMatch) lines.push(`- ⚠️ existingMatch：canonicalId \`${s.existingMatch.canonicalId}\`（${s.existingMatch.page}，信心：${s.existingMatch.confidence}）— ${s.existingMatch.reason}`);
    lines.push('');
  }
  lines.push('## Supporting Artifacts（不會預設遷移為代表畫面）', '');
  for (const s of inv.supportingArtifacts || []) lines.push(`- ${s.name} — \`${s.nodeId}\` — ${(s.roleEvidence || []).join('；')}`);
  lines.push('', '## Containers（保留在 raw inventory，不交給 AI 當產品畫面）', '');
  for (const s of inv.containers || []) lines.push(`- ${s.name} — \`${s.nodeId}\` — ${(s.roleEvidence || []).join('；')}`);
  lines.push('');
  lines.push('## Local Components', '');
  for (const c of inv.components) {
    const usage = c.usageEvidence;
    lines.push(`### ${c.name}`, '', `- nodeId: \`${c.nodeId}\``, `- type: ${c.type}`, `- remote: ${Boolean(c.remote)}`, `- migrationScore: ${c.migrationScore}`, `- recommendation: ${c.migrationRecommendation}`, `- usageCount: ${c.usageCount || 0}（${c.usageCountMethod || 'name-fallback'}）`, `- usageEvidence: ${usage ? `directInstances=${usage.directInstanceCount}, nestedDependencies=${usage.nestedDependencyCount}, screens=${usage.usedByScreenCount}, components=${usage.usedByComponentCount}, viewports=${(usage.usedByViewports || []).join('/') || '—'}, themes=${(usage.usedByThemes || []).join('/') || '—'}` : '—'}`, `- reasons: ${(c.migrationReasons || []).join('；')}`);
    if (c.existingMatch) lines.push(`- ⚠️ existingMatch：canonicalId \`${c.existingMatch.canonicalId}\`（${c.existingMatch.page}，信心：${c.existingMatch.confidence}）— ${c.existingMatch.reason}`);
    lines.push('');
  }
  return lines.join('\n');
}

function buildReviewPromptBase(inventory) {
  const expectedScreens = (inventory.screens || []).length;
  const expectedComponents = (inventory.components || []).length;
  return `# Backoffice Design Hub AI Review v2\n\n你是後台產品設計系統資訊架構師。請根據附上的 ai-review-package.md 與 ai-review-package.json，辨識代表畫面、RWD、Theme、States、重複/舊版，以及值得遷移的本地元件。inventory 的 role/theme/viewport/pageType 都只是可驗證提示，不是答案；若證據衝突，請標記 needsHumanReview。raw、containers、supportingArtifacts 是追溯資料，除非 AI-facing screens 明顯漏判，否則不要把容器、User Flow、User Story、規格或元件展示區當成產品畫面。\n\n嚴格輸出規則：\n1. 只能輸出一個合法 JSON Object。\n2. 第一個字元必須是 {，最後一個字元必須是 }。\n3. 不得有前言、Markdown fence、citation、註解或尾隨逗號。\n4. nodeId 只能使用 inventory 中存在lac的值值。\n5. screens.action 只能是 keep|skip|variant|legacy|duplicate。\n6. components.action 只能是 migrate|candidate|skip。\n7. sourceLayer 只能是 internal-core|shared-pattern|feature|candidate|local|vendor-core。\n8. differenceType 只能是 exact-duplicate|data-only|schema-variant|feature-variant|extended-variant|different-screen。\n9. 每個 screen 必須明確填 theme（light|dark|both|unknown）、viewport、state、pageType、role、canonicalFamilyId、confidence 與 evidence；viewport 只能是 desktop|tablet|mobile|unknown。若節點同時展示多種裝置、不是單一原子畫面，請設 action=skip、role=supporting-artifact、viewport=unknown，不可自創 multi-device、responsive 或 all。不可只從寬度猜元件裝置，不可把 Tablet 的字串誤當 table/list。\n10. role 只能是 product-screen|supporting-artifact|container|unknown；state-showcase、component-showcase、screen-fragment、modal-content-showcase 等細分類一律正規化為 supporting-artifact，不可自創 role enum。\n11. canonicalFamilyId 表示相同功能畫面家族，Desktop/Tablet/Mobile、Light/Dark、各 state 共享同一 family；不同功能（例如新增與編輯）不可因為外觀相似而共用。\n12. 每個 component 都要填 confidence（0–1）、evidence（至少一條可驗證依據）與 needsHumanReview；evidence 可引用 inventory 的 migrationScore、重用次數、Figma key、Component Set 結構或 existingMatch，不可只重複 functionSummary。\n13. feature、每個 screens 項目、每個 components 項目都必須填 functionSummary；reason 只寫分類理由，兩者不可混用。\n14. reviewContext 必須逐字複製 inventory.reviewContext 的 scanId、inventoryDigest、batchId、batchIndex、totalBatches，不可自行改寫。\n15. 必須逐筆輸出本資料包 screens 的全部 ${expectedScreens} 筆與 components 的全部 ${expectedComponents} 筆；即使 action=skip 也不可省略。preview 只是視覺證據，不是審查範圍；沒有 preview 的項目仍必須依 JSON/MD metadata 判斷。不得只輸出有縮圖的項目。\n\n必要 schema：\n${JSON.stringify(reviewSchemaExample(inventory && inventory.reviewContext), null, 2)}\n\n判斷原則：同功能的 Desktop/Tablet/Mobile 是 variants；default/modal-open/loading/empty/error 是 states；Theme 必須以畫面或祖先標籤、variable mode 等明確證據判斷，無證據就填 unknown，不可硬猜。只有家族中已明確出現 light 與 dark 分流時，缺少某裝置的 dark 才能當成缺漏。vendor-core 不遷移 Master；優先 internal-core，其次 vendor-core，再 shared-pattern/feature，最後才 new custom UI。\n\n跨頁重複偵測：若物件帶有 existingMatch，請優先核對；key/name-structure 高信心可標 duplicate/skip 並沿用 existingMatch.canonicalId，name-only 需先核對，不可只憑名字合併。\n\n輸出前自我檢查：逐筆確認 screens 沒有使用 multi-device 或自創 role；逐筆確認 components 都有 confidence、非空 evidence 陣列與 needsHumanReview；確認 screens.length=${expectedScreens}、components.length=${expectedComponents}，且 nodeId 不重複。\n\nInventory 摘要：${JSON.stringify(inventory.summary)}`;
}

function buildReviewPrompt(inventory) {
  return buildReviewPromptBase(inventory).replace('存在lac的值值', '存在的值').replace(
    'ai-review-package.md 與 ai-review-package.json，',
    'ai-review-package.md、ai-review-package.json 與 previews/ 縮圖（若有）。先依 JSON 的 preview 路徑把節點與縮圖對上，再以視覺內容核對文字提示；'
  ).replace(
    'raw、containers、supportingArtifacts 是追溯資料',
    'semanticGroupKey 與 reviewBatches 是依父層路徑建立的功能分組提示，請先在同一批次內比較 RWD/Theme/state，再做跨批次合併。raw、containers、supportingArtifacts 是追溯資料'
  ).replace(
    'evidence 可引用 inventory 的 migrationScore、重用次數、Figma key、Component Set 結構或 existingMatch，不可只重複 functionSummary。',
    'evidence 可引用 inventory 的 migrationScore、usageEvidence、Figma key、Component Set 結構或 existingMatch，不可只重複 functionSummary。使用量判斷優先採用 usageEvidence（Figma mainComponent 與父 Component Set 關係）；只有 usageCountMethod=name-fallback 時才把名稱計數視為弱證據，不可只因名稱計數為 0 就否定具有正式流程與 variants 支持的元件。'
  ).replace(
    '\n\n必要 schema：',
    '\n14. 所有 action=keep|variant 的 screen，其 canonicalFamilyId|viewport|theme|state 組合必須唯一。若同一 Theme/裝置下有兩張同功能畫面，不可都填 default：先比較 preview、height、composition 與相鄰位置；篩選器或內容展開與收合請分別填 expanded/collapsed，彈窗開啟填 modal-open。需要表達組合情境時，state 可使用語意清楚的 kebab-case 自訂值，例如 add-success-modal-open、empty-search、price-range-filtered；不可因不在常用值清單就改回 default。若內容確實相同，僅保留代表畫面為 keep/variant，另一張改為 duplicate。\n\n必要 schema：'
  ).replace(
    '輸出前自我檢查：逐筆確認 screens 沒有使用 multi-device 或自創 role；逐筆確認 components 都有 confidence、非空 evidence 陣列與 needsHumanReview。',
    '輸出前自我檢查：逐筆確認 screens 沒有使用 multi-device 或自創 role；逐筆確認 components 都有 confidence、非空 evidence 陣列與 needsHumanReview；最後將所有 keep/variant 依 canonicalFamilyId|viewport|theme|state 分組，任何組合超過一筆都必須先修成不同 state 或將真正重複稿標成 duplicate，不可把衝突留給插件。'
  ).replace('theme（light|dark|both|unknown）', 'theme（light|dark|both|variables|unknown）');
}

function reviewSchemaExample(context) {
  const reviewContext = context || {};
  return {
    schemaVersion: 2,
    reviewContext: {
      scanId: reviewContext.scanId || 'scan-bdhm-12345678',
      inventoryDigest: reviewContext.inventoryDigest || 'bdhm-12345678',
      batchId: reviewContext.batchId || 'full',
      batchIndex: reviewContext.batchIndex ?? 1,
      totalBatches: reviewContext.totalBatches ?? 1
    },
    feature: { nameZh: '功能中文名', nameEn: 'English Name', canonicalId: 'kebab-case-id', moduleZh: '模組中文名', moduleEn: 'Module Name', pageType: 'List', functionSummary: '這個功能模組在後台系統中做什麼、給誰用（白話文，供 AI/工程/非技術人員閱讀）' },
    screens: [{ nodeId: '1:2', action: 'keep', role: 'product-screen', canonicalFamilyId: 'feature-list', viewport: 'desktop', theme: 'light', state: 'default', pageType: 'List', differenceType: 'different-screen', canonicalNodeId: '1:2', confidence: 0.92, evidence: ['畫面名稱含 Light PC', '版面是完整列表頁'], needsHumanReview: false, reason: '代表畫面', functionSummary: '這個畫面實際的功能與用途，例如「列出所有進行中活動，可篩選狀態並批次結算」' }],
    components: [{ nodeId: '3:4', action: 'migrate', nameZh: '元件中文名', nameEn: 'Component Name', canonicalId: 'component-id', sourceLayer: 'feature', confidence: 0.91, evidence: ['inventory 顯示跨 4 個事件畫面重用'], needsHumanReview: false, reason: '可重用', functionSummary: '這個元件做什麼用、在哪些畫面被使用，例如「顯示活動目前狀態的標籤，用於列表與詳情頁」' }],
    aliases: [], notes: []
  };
}

function normalizeReview(review) {
  if (!review || typeof review !== 'object' || Array.isArray(review)) return review;
  const feature = review.feature || {};
  const normalized = { ...review, schemaVersion: Number(review.schemaVersion) || 1, feature: { ...feature } };
  normalized.screens = Array.isArray(review.screens) ? review.screens.map((row) => ({
    ...row,
    role: normalizeScreenRole(row && row.role, row && row.action),
    canonicalFamilyId: row && (row.canonicalFamilyId || row.functionId) || '',
    functionId: row && (row.functionId || row.canonicalFamilyId) || '',
    viewport: normalizeReviewViewport(row && row.viewport),
    theme: row && row.theme || 'unknown',
    state: row && row.state || 'default',
    pageType: row && row.pageType || feature.pageType || 'Other',
    confidence: Number.isFinite(Number(row && row.confidence)) ? Number(row.confidence) : 0.7,
    evidence: Array.isArray(row && row.evidence) ? row.evidence.map(String) : [],
    needsHumanReview: Boolean(row && row.needsHumanReview)
  })) : review.screens;
  normalized.components = Array.isArray(review.components) ? review.components.map((row) => ({
    ...row,
    confidence: Number.isFinite(Number(row && row.confidence)) ? Number(row.confidence) : 0.7,
    evidence: normalizeComponentEvidence(row),
    needsHumanReview: typeof (row && row.needsHumanReview) === 'boolean' ? row.needsHumanReview : Boolean(row && row.action === 'candidate')
  })) : review.components;
  return normalized;
}

function normalizeScreenRole(value, action) {
  const role = String(value || '').trim().toLowerCase();
  if (SCREEN_ROLES.has(role)) return role;
  // GPT often invents useful sub-types for design-only material. Preserve the safe semantic
  // boundary: these are supporting artifacts, never silently upgrade them to product screens.
  if (/(showcase|fragment|flow|story|spec|documentation|annotation|modal-content|component-demo)/.test(role)) return 'supporting-artifact';
  if (/(container|section|group|wrapper)/.test(role)) return 'container';
  return ['keep', 'variant'].includes(action) ? 'unknown' : 'supporting-artifact';
}

function normalizeReviewViewport(value) {
  const viewport = String(value || '').trim().toLowerCase();
  if (['desktop', 'tablet', 'mobile', 'unknown'].includes(viewport)) return viewport;
  if (['pc', 'web', 'desktop-web'].includes(viewport)) return 'desktop';
  if (['ipad', 'pad'].includes(viewport)) return 'tablet';
  if (['phone', 'handset', 'app'].includes(viewport)) return 'mobile';
  // A showcase containing several devices is not an atomic screen variant. `unknown` is the
  // schema-safe value; action/role keep it out of the Migration Pack by default.
  if (['multi-device', 'multidevice', 'multiple', 'responsive', 'all', 'mixed'].includes(viewport)) return 'unknown';
  return viewport || 'unknown';
}

function normalizeComponentEvidence(row) {
  if (Array.isArray(row && row.evidence) && row.evidence.length) return row.evidence.map(String).filter(Boolean);
  if (Array.isArray(row && row.migrationReasons) && row.migrationReasons.length) return row.migrationReasons.map(String).filter(Boolean);
  // v1.1.0's generated component schema accidentally omitted evidence even though validation
  // required it. Treat its non-empty classification reason as compatibility evidence so an
  // otherwise complete Review can be used without another expensive AI pass.
  if (row && typeof row.reason === 'string' && row.reason.trim()) return [`分類依據：${row.reason.trim()}`];
  return [];
}

function auditReviewStructure(review, options) {
  options = options || {};
  const warnings = [];
  const errors = [];
  const rows = (review && review.screens || []).filter((r) => r && ['keep', 'variant'].includes(r.action));
  const tupleSeen = new Map();
  const families = new Map();
  const sourceFamilies = new Map();
  for (const row of rows) {
    const family = row.canonicalFamilyId || row.functionId || row.canonicalNodeId || '';
    if (!family) continue;
    const tuple = `${family}|${row.viewport || 'unknown'}|${row.theme || 'unknown'}|${row.state || 'default'}`;
    if (tupleSeen.has(tuple)) errors.push(`同一 family 的 variant 組合重複：${tuple}（${tupleSeen.get(tuple)}、${row.nodeId}）。若兩張畫面內容不同，請依實際互動改成 expanded/collapsed/modal-open 等不同 state；若內容相同，請保留代表畫面並將另一張改為 duplicate。`);
    else tupleSeen.set(tuple, row.nodeId);
    if (!families.has(family)) families.set(family, []);
    families.get(family).push(row);
    if (row.canonicalNodeId) {
      if (!sourceFamilies.has(row.canonicalNodeId)) sourceFamilies.set(row.canonicalNodeId, new Set());
      sourceFamilies.get(row.canonicalNodeId).add(family);
    }
  }
  for (const [source, ids] of sourceFamilies) if (ids.size > 1) warnings.push(`同一 canonicalNodeId ${source} 被分到多個 family：${[...ids].join('、')}`);
  // Missing-dark is meaningful only after an explicit light/dark split exists in the family.
  // A light-only product, unknown theme, or variable-driven component must never trigger it.
  if (options.checkMissingVariants !== false) {
    for (const [family, members] of families) {
      const themes = new Set(members.map((m) => m.theme));
      if (!themes.has('light') || !themes.has('dark')) continue;
      const lightDevices = new Set(members.filter((m) => m.theme === 'light').map((m) => m.viewport));
      const darkDevices = new Set(members.filter((m) => m.theme === 'dark').map((m) => m.viewport));
      for (const device of lightDevices) if (device !== 'unknown' && !darkDevices.has(device)) warnings.push(`family ${family} 已明確拆分 Light/Dark，但 ${device} 缺少 dark variant。`);
    }
  }
  return { errors, warnings };
}

function contextNodeIds(rows) {
  return (rows || []).map((item) => typeof item === 'string' ? item : item && item.nodeId).filter(Boolean);
}

function expectedReviewScope(context, batchId) {
  if (!context) return { screens: [], components: [], batch: null };
  if (batchId && batchId !== 'full') {
    const batch = (context.batches || []).find((item) => item.batchId === batchId);
    if (!batch) return { screens: [], components: [], batch: null };
    return { screens: batch.screenNodeIds || [], components: batch.componentNodeIds || [], batch };
  }
  return {
    screens: contextNodeIds(context.expectedScreens),
    components: contextNodeIds(context.expectedComponents),
    batch: null
  };
}

function reviewCoverage(review, context, batchId) {
  const expected = expectedReviewScope(context, batchId);
  const result = { expected, missingScreens: [], missingComponents: [], unexpectedScreens: [], unexpectedComponents: [], duplicateScreens: [], duplicateComponents: [] };
  for (const [key, rows] of [['Screens', review && review.screens || []], ['Components', review && review.components || []]]) {
    const kind = key.toLowerCase();
    const wanted = new Set(expected[kind]);
    const seen = new Set();
    for (const row of rows) {
      const id = row && row.nodeId;
      if (!id) continue;
      if (seen.has(id)) result[`duplicate${key}`].push(id);
      seen.add(id);
      if (!wanted.has(id)) result[`unexpected${key}`].push(id);
    }
    for (const id of wanted) if (!seen.has(id)) result[`missing${key}`].push(id);
  }
  result.complete = !result.missingScreens.length && !result.missingComponents.length && !result.unexpectedScreens.length && !result.unexpectedComponents.length && !result.duplicateScreens.length && !result.duplicateComponents.length;
  return result;
}

function compactIdSamples(ids) {
  const unique = [...new Set(ids || [])];
  return `${unique.slice(0, 8).join('、')}${unique.length > 8 ? `…另 ${unique.length - 8} 筆` : ''}`;
}

function coverageErrors(coverage) {
  const errors = [];
  if (coverage.missingScreens.length) errors.push(`GPT 回傳不完整：缺少 ${coverage.missingScreens.length} 個 screens（${compactIdSamples(coverage.missingScreens)}）。即使 action=skip 也必須逐筆回傳；不可只處理有縮圖的畫面。`);
  if (coverage.missingComponents.length) errors.push(`GPT 回傳不完整：缺少 ${coverage.missingComponents.length} 個 components（${compactIdSamples(coverage.missingComponents)}）。即使 action=skip 也必須逐筆回傳。`);
  if (coverage.unexpectedScreens.length) errors.push(`GPT 回傳包含不屬於本批的 screens：${compactIdSamples(coverage.unexpectedScreens)}。`);
  if (coverage.unexpectedComponents.length) errors.push(`GPT 回傳包含不屬於本批的 components：${compactIdSamples(coverage.unexpectedComponents)}。`);
  if (coverage.duplicateScreens.length) errors.push(`GPT 回傳重複列出 screen nodeId：${compactIdSamples(coverage.duplicateScreens)}。`);
  if (coverage.duplicateComponents.length) errors.push(`GPT 回傳重複列出 component nodeId：${compactIdSamples(coverage.duplicateComponents)}。`);
  return errors;
}

function reviewAccumulatorKey(scanId) {
  return `bdhm-review-batches:${scanId}`;
}

function mergeReviewBatchPayloads(payloads, context) {
  const rows = Object.values(payloads || {}).filter(Boolean);
  if (!rows.length) return null;
  const first = rows[0];
  const uniqueRelations = (values) => [...new Map(values.map((item) => [JSON.stringify(item), item])).values()];
  const screenById = new Map(rows.flatMap((item) => item.screens || []).map((item) => [item.nodeId, item]));
  const componentById = new Map(rows.flatMap((item) => item.components || []).map((item) => [item.nodeId, item]));
  return {
    schemaVersion: Math.max(...rows.map((item) => Number(item.schemaVersion) || 1)),
    reviewContext: {
      scanId: context.scanId,
      inventoryDigest: context.inventoryDigest,
      batchId: 'full',
      batchIndex: 0,
      totalBatches: (context.batches || []).length
    },
    feature: first.feature,
    screens: contextNodeIds(context.expectedScreens).map((id) => screenById.get(id)).filter(Boolean),
    components: contextNodeIds(context.expectedComponents).map((id) => componentById.get(id)).filter(Boolean),
    aliases: uniqueRelations(rows.flatMap((item) => item.aliases || [])),
    notes: [...new Set(rows.flatMap((item) => item.notes || []))]
  };
}

async function acceptReviewBatch(review, context) {
  const batchId = review && review.reviewContext && review.reviewContext.batchId;
  const key = reviewAccumulatorKey(context.scanId);
  const stored = await figma.clientStorage.getAsync(key) || { inventoryDigest: context.inventoryDigest, payloads: {} };
  const payloads = stored.inventoryDigest === context.inventoryDigest ? stored.payloads || {} : {};
  payloads[batchId] = review;
  await figma.clientStorage.setAsync(key, { inventoryDigest: context.inventoryDigest, payloads });
  const expectedBatchIds = (context.batches || []).map((item) => item.batchId);
  const completedBatchIds = expectedBatchIds.filter((id) => Boolean(payloads[id]));
  return {
    complete: expectedBatchIds.length > 0 && completedBatchIds.length === expectedBatchIds.length,
    completedBatchIds,
    expectedBatchIds,
    review: mergeReviewBatchPayloads(payloads, context)
  };
}

async function validateReview(review) {
  review = normalizeReview(review);
  const lastInventorySource = await figma.clientStorage.getAsync('bdhm-last-inventory-source');
  if (lastInventorySource && !review.source) review = { ...review, source: lastInventorySource };
  const errors = [];
  const warnings = [];
  const activeContext = await figma.clientStorage.getAsync('bdhm-last-inventory-review-context');
  const suppliedContext = review && review.reviewContext || null;
  const suppliedBatchId = suppliedContext && suppliedContext.batchId || 'full';
  let contextMismatch = false;
  let isReviewBatch = false;
  let coverageComplete = true;
  if (activeContext) {
    if (suppliedContext && suppliedContext.inventoryDigest && suppliedContext.inventoryDigest !== activeContext.inventoryDigest) {
      contextMismatch = true;
      errors.push(`這份 GPT 回傳屬於另一個掃描批次（${suppliedContext.inventoryDigest}），目前載入的是 ${activeContext.inventoryDigest}。請重新掃描與這份回傳相同的原始範圍，或貼入目前資料包的 GPT 回傳。`);
    } else if (suppliedContext && suppliedContext.scanId && suppliedContext.scanId !== activeContext.scanId) {
      contextMismatch = true;
      errors.push(`這份 GPT 回傳的 scanId（${suppliedContext.scanId}）與目前掃描（${activeContext.scanId}）不同。請勿混用兩個 AI Review Package。`);
    } else if (suppliedBatchId !== 'full') {
      const batchDescriptor = (activeContext.batches || []).find((item) => item.batchId === suppliedBatchId);
      isReviewBatch = Boolean(batchDescriptor);
      if (!isReviewBatch) errors.push(`找不到 GPT 回傳指定的批次 ${suppliedBatchId}；請確認使用的是目前資料包內的分批檔案。`);
      else {
        if (Number(suppliedContext.batchIndex) !== Number(batchDescriptor.batchIndex)) errors.push(`批次 ${suppliedBatchId} 的 batchIndex 不符：應為 ${batchDescriptor.batchIndex}，收到 ${suppliedContext.batchIndex}。`);
        if (Number(suppliedContext.totalBatches) !== Number(batchDescriptor.totalBatches)) errors.push(`批次 ${suppliedBatchId} 的 totalBatches 不符：應為 ${batchDescriptor.totalBatches}，收到 ${suppliedContext.totalBatches}。`);
      }
    } else if (suppliedContext) {
      if (Number(suppliedContext.batchIndex) !== 0) errors.push(`完整 Review 的 batchIndex 必須是 0，收到 ${suppliedContext.batchIndex}。`);
      if (Number(suppliedContext.totalBatches) !== Number(activeContext.totalBatches)) errors.push(`完整 Review 的 totalBatches 不符：應為 ${activeContext.totalBatches}，收到 ${suppliedContext.totalBatches}。`);
    }
    const actualIds = [...(review && review.screens || []), ...(review && review.components || [])].map((item) => item && item.nodeId).filter(Boolean);
    const expectedIds = new Set([...contextNodeIds(activeContext.expectedScreens), ...contextNodeIds(activeContext.expectedComponents)]);
    const overlap = actualIds.filter((id) => expectedIds.has(id)).length;
    if (!suppliedContext && actualIds.length && overlap === 0) {
      contextMismatch = true;
      errors.push(`這份舊版 GPT 回傳與目前掃描沒有任何共同 nodeId，判定為不同掃描批次。請先重新掃描它所對應的原始範圍；插件已停止逐筆列出不存在的 nodeId。`);
    } else if (!suppliedContext) {
      warnings.push('這份回傳沒有 reviewContext，已改用 nodeId 與目前 inventory 相容核對。下次請使用 v1.1.27 重新匯出的資料包，以取得掃描批次識別。');
    }
    if (!contextMismatch) {
      const coverage = reviewCoverage(review, activeContext, suppliedBatchId);
      coverageComplete = coverage.complete;
      errors.push(...coverageErrors(coverage));
    }
  }
  if (!review || typeof review !== 'object' || Array.isArray(review)) errors.push('根層必須是 JSON Object。');
  const feature = review && review.feature;
  for (const key of ['nameZh', 'nameEn', 'canonicalId', 'moduleZh', 'moduleEn', 'pageType', 'functionSummary']) {
    if (!feature || typeof feature[key] !== 'string' || !feature[key].trim()) errors.push(`feature.${key} 為必填字串。`);
  }
  if (!Array.isArray(review && review.screens)) errors.push('screens 必須是陣列。');
  if (!Array.isArray(review && review.components)) errors.push('components 必須是陣列。');
  if (!Array.isArray(review && review.aliases)) errors.push('aliases 必須是陣列。');
  if (!Array.isArray(review && review.notes)) errors.push('notes 必須是陣列。');
  const screenActions = new Set(['keep', 'skip', 'variant', 'legacy', 'duplicate']);
  const componentActions = new Set(['migrate', 'candidate', 'skip']);
  const sources = new Set(['internal-core', 'shared-pattern', 'feature', 'candidate', 'local', 'vendor-core']);
  const viewports = new Set(['desktop', 'tablet', 'mobile', 'unknown']);
  const themes = new Set(['light', 'dark', 'both', 'variables', 'unknown']);
  const allowedInventoryIds = await figma.clientStorage.getAsync('bdhm-last-inventory-node-ids');
  const allowedIds = new Set(Array.isArray(allowedInventoryIds) ? allowedInventoryIds : []);
  const missing = [];
  const lookupIds = contextMismatch ? [] : [...new Set([
    ...(review && review.screens || []).flatMap((row) => [row && row.nodeId, row && row.canonicalNodeId]),
    ...(review && review.components || []).map((row) => row && row.nodeId)
  ].filter(Boolean))];
  const resolvedNodes = new Map(await Promise.all(lookupIds.map(async (nodeId) => [nodeId, await figma.getNodeByIdAsync(nodeId)])));
  for (const [kind, rows] of [['screen', review && review.screens], ['component', review && review.components]]) {
    if (!Array.isArray(rows)) continue;
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const required = kind === 'screen'
        ? ['nodeId', 'action', 'viewport', 'state', 'differenceType', 'canonicalNodeId', 'reason', 'functionSummary']
        : ['nodeId', 'action', 'nameZh', 'nameEn', 'canonicalId', 'sourceLayer', 'reason', 'functionSummary'];
      if (!row || typeof row !== 'object') { errors.push(`${kind}s[${i}] 必須是 Object。`); continue; }
      for (const key of required) if (typeof row[key] !== 'string' || !row[key].trim()) errors.push(`${kind}s[${i}].${key} 為必填字串。`);
      if (typeof row.nodeId !== 'string' || !row.nodeId.trim()) continue;
      if (!contextMismatch && allowedIds.size && !allowedIds.has(row.nodeId)) errors.push(`${kind}s[${i}].nodeId「${row.nodeId}」不在最近一次掃描的 inventory。`);
      if (!contextMismatch && !resolvedNodes.get(row.nodeId)) missing.push(row.nodeId);
      if (kind === 'screen' && typeof row.canonicalNodeId === 'string' && row.canonicalNodeId.trim()) {
        if (!contextMismatch && allowedIds.size && !allowedIds.has(row.canonicalNodeId)) errors.push(`screens[${i}].canonicalNodeId「${row.canonicalNodeId}」不在最近一次掃描的 inventory。`);
        if (!contextMismatch && !resolvedNodes.get(row.canonicalNodeId)) missing.push(row.canonicalNodeId);
      }
      if (kind === 'screen' && !screenActions.has(row.action)) warnings.push(`未知 screen action：${row.action}`);
      if (kind === 'screen' && ['keep', 'variant'].includes(row.action) && row.role !== 'product-screen') warnings.push(`screen ${row.nodeId} 的 action=${row.action}，但 role=${row.role}；建立前請確認它不是容器或流程／規格附件。`);
      if (kind === 'screen' && !viewports.has(row.viewport)) errors.push(`screens[${i}].viewport 必須是 desktop|tablet|mobile|unknown。`);
      if (kind === 'screen' && !themes.has(row.theme)) errors.push(`screens[${i}].theme 必須是 light|dark|both|variables|unknown。`);
      if (kind === 'component' && !componentActions.has(row.action)) warnings.push(`未知 component action：${row.action}`);
      if (kind === 'component' && !sources.has(row.sourceLayer)) warnings.push(`未知 sourceLayer：${row.sourceLayer}`);
      if ((review.schemaVersion || 1) >= 2 && kind === 'screen') {
        for (const key of ['role', 'canonicalFamilyId', 'theme', 'pageType']) if (typeof row[key] !== 'string' || !row[key].trim()) errors.push(`screens[${i}].${key} 為 v2 必填字串。`);
        if (!SCREEN_ROLES.has(row.role)) errors.push(`screens[${i}].role 必須是 product-screen|supporting-artifact|container|unknown。`);
        if (!Number.isFinite(row.confidence) || row.confidence < 0 || row.confidence > 1) errors.push(`screens[${i}].confidence 必須是 0–1。`);
        if (!Array.isArray(row.evidence) || !row.evidence.length) errors.push(`screens[${i}].evidence 至少要有一條判斷證據。`);
      }
      if ((review.schemaVersion || 1) >= 2 && kind === 'component') {
        if (!Number.isFinite(row.confidence) || row.confidence < 0 || row.confidence > 1) errors.push(`components[${i}].confidence 必須是 0–1。`);
        if (row.action !== 'skip' && (!Array.isArray(row.evidence) || !row.evidence.length)) errors.push(`components[${i}].evidence 至少要有一條判斷證據。`);
      }
    }
  }
  // aliases 允許兩種形式：純字串（舊名稱），或關係物件 { type, nodeId, canonicalNodeId?, canonicalId?, reason? }。
  // 後者常見於 GPT 主動補充 duplicate/legacy 對應關係時；不強制字串，只在完全無法辨識時才視為錯誤。
  if (Array.isArray(review && review.aliases)) {
    review.aliases.forEach((entry, i) => {
      const isString = typeof entry === 'string';
      const isRelationObject = entry && typeof entry === 'object' && !Array.isArray(entry) &&
        (typeof entry.nodeId === 'string' || typeof entry.reason === 'string' || typeof entry.canonicalId === 'string' || typeof entry.canonicalNodeId === 'string');
      if (!isString && !isRelationObject) errors.push(`aliases[${i}] 必須是字串或含 nodeId/reason/canonicalId 的物件。`);
    });
  }
  if (Array.isArray(review && review.notes) && review.notes.some((x) => typeof x !== 'string')) errors.push('notes 只能包含字串。');
  if (missing.length) errors.push(`${missing.length} 個 nodeId 在目前檔案中失效。`);
  // Missing-variant analysis is a whole-inventory conclusion. If GPT omitted rows, reporting
  // "missing Dark" merely restates the truncation and sends the user in the wrong direction.
  const structural = auditReviewStructure(review, {
    checkMissingVariants: !isReviewBatch && coverageComplete && !contextMismatch
  });
  errors.push(...structural.errors);
  warnings.push(...structural.warnings);
  if ((review && review.schemaVersion || 1) < 2) warnings.push('這是 v1 Review；插件已自動補齊 v2 欄位。建議下次使用本版產生的新 Prompt，以取得明確 Theme、Family 與證據。');
  for (const row of review && review.screens || []) {
    // Skip/supporting/container rows are traceability records, not Migration Pack candidates;
    // unknown Theme on those rows is expected and should not drown out actionable warnings.
    const actionable = ['keep', 'variant'].includes(row.action) && row.role === 'product-screen';
    if (!actionable) continue;
    if (row.theme === 'unknown') warnings.push(`screen ${row.nodeId} 的 Theme 無明確證據，已保留為 unknown，不會據此推斷缺少 Dark。`);
    if (row.needsHumanReview) warnings.push(`screen ${row.nodeId} 已被 AI 標記為需人工確認，預設不會勾選。`);
    else if (row.confidence < 0.7) warnings.push(`screen ${row.nodeId} 信心較低，建議在建立 Migration Pack 前人工確認。`);
  }
  const reviewComponents = (review && review.components || []).filter((row) => row && row.action !== 'skip' && (row.needsHumanReview || row.confidence < 0.7));
  if (reviewComponents.length) warnings.push(`${reviewComponents.length} 個元件需要人工確認，已在整理預覽標記並預設不勾選。`);
  if (isReviewBatch && errors.length === 0) {
    const merged = await acceptReviewBatch(review, activeContext);
    if (!merged.complete) {
      send({
        type: 'review-validation', valid: false, partial: true, errors: [], warnings: [...new Set(warnings)],
        batchId: suppliedBatchId,
        completedBatches: merged.completedBatchIds.length,
        totalBatches: merged.expectedBatchIds.length,
        remainingBatchIds: merged.expectedBatchIds.filter((id) => !merged.completedBatchIds.includes(id)),
        summary: summarizeReview(review), review: null
      });
      return;
    }
    return validateReview(merged.review);
  }
  const packed = feature && feature.canonicalId ? await getPackedNodeIds(feature.canonicalId) : new Set();
  if (errors.length === 0) await figma.clientStorage.setAsync('bdhm-last-valid-review', review);
  send({ type: 'review-validation', valid: errors.length === 0, errors, warnings: [...new Set(warnings)], missingNodeIds: missing, summary: summarizeReview(review), packedNodeIds: [...packed], review });
}

function summarizeReview(review) {
  const count = (rows, key) => (rows || []).reduce((acc, row) => { const k = row[key] || 'unknown'; acc[k] = (acc[k] || 0) + 1; return acc; }, {});
  return {
    feature: review && review.feature || {},
    screens: (review && review.screens || []).length,
    components: (review && review.components || []).length,
    screenActions: count(review && review.screens, 'action'),
    componentActions: count(review && review.components, 'action')
  };
}

async function createMigrationPack(review, choices, settings, options) {
  settings = settings || {};
  options = options || {};
  review = normalizeReview(review);
  const feature = review.feature;
  const selectedScreens = new Set((choices && choices.screens) || []);
  const selectedComponents = new Set((choices && choices.components) || []);
  // Identity is planned over the complete requested set before any Section is created. Batch
  // boundaries are an implementation detail and can no longer change a family's id.
  const identityPlan = options.identityPlan || await buildMigrationIdentityPlan(feature, review, choices || {});
  const identityAudit = validateIdentityPlan(identityPlan);
  if (identityAudit.errors.length) throw new Error(`Migration identity 驗證失敗：${identityAudit.errors.join('；')}`);
  const section = figma.createSection();
  section.name = `📦 ${feature.nameZh} / ${feature.nameEn}${options.nameSuffix || ''}`;
  section.x = viewportCenter().x;
  section.y = viewportCenter().y;
  resizeSectionIfChanged(section, 2600, 1800);
  writeMetadata(section, {
    kind: 'migration-pack', canonicalId: feature.canonicalId, displayNameZh: feature.nameZh,
    displayNameEn: feature.nameEn, moduleZh: feature.moduleZh, moduleEn: feature.moduleEn,
    pageType: feature.pageType, aliases: normalizeAliasList(review.aliases),
    legacySource: `${figma.root.name} / ${figma.currentPage.name}`, createdAt: new Date().toISOString()
  });
  // Group screens by FUNCTION (the canonicalNodeId a representative screen and its RWD/state
  // variants already share) rather than by viewport first — see groupScreensByFunction's own
  // comment. This is what actually fixes both "越整理越下面" (the pre-1.0.19 default, which
  // bucketed by viewport so one function's variants scattered across up to 5 separate groups)
  // and 1.0.19's own replacement bug (column-wrap growing infinitely rightward instead): a real
  // function only ever has a handful of device/state variants, so grouping by function first and
  // giving each its own Section keeps every individual Section small and bounded on both axes,
  // and the 2D grid arrangement below then keeps the SET of function Sections bounded too.
  const functionGroups = groupScreensByFunction(review.screens || [], selectedScreens);
  const functionSections = [];
  const sectionByFunctionGroup = new Map();
  for (const group of functionGroups) {
    const label = await functionGroupLabel(group.groupId, group.items);
    const groupSection = figma.createSection();
    groupSection.name = label;
    groupSection.resizeWithoutConstraints(400, 400);
    // This Section is only a visual/grouping wrapper. Marking it explicitly is essential:
    // after the pack is pasted into Intake, scanIntake/collectOrganizable must descend into
    // it and return the real screen clones, not mistake this whole (often very tall) wrapper
    // for one giant product screen.
    writeMetadata(groupSection, {
      kind: 'function-section', canonicalFamilyId: group.groupId, functionId: group.groupId,
      displayNameZh: label, displayNameEn: label
    });
    section.appendChild(groupSection);
    sectionByFunctionGroup.set(group.groupId, groupSection);
    functionSections.push(groupSection);
  }
  // Components rarely share a canonicalNodeId-style function grouping the way screens do (each
  // one is usually its own standalone asset), so they keep one shared bucket Section — laid out
  // with the same bounded grid algorithm as everything else, just not split per-function.
  let componentsSection = null;
  if (selectedComponents.size) {
    componentsSection = figma.createSection();
    componentsSection.name = 'Components';
    componentsSection.resizeWithoutConstraints(400, 400);
    writeMetadata(componentsSection, { kind: 'component-group', displayNameZh: '元件', displayNameEn: 'Components' });
    section.appendChild(componentsSection);
  }
  // canonicalId must be unique per Hub node, or AI/MCP can't tell two entries apart even
  // though the MD export lists them as separate assets. Two real GPT review batches showed
  // why this needs two passes:
  //  1. Screens have no canonicalId field of their own in the schema, only a canonicalNodeId
  //     grouping a representative screen with its variants — every screen naively falls back
  //     to feature.canonicalId, which collides outright when one feature legitimately covers
  //     several distinct canonical screens (e.g. 未上架/已上架/待結算 event lists).
  //  2. Even within ONE canonicalNodeId group, GPT can legitimately nest several screens that
  //     share the exact same viewport+state (e.g. a Light and a Dark "Desktop / default"
  //     screen, or several functionally different screens all reviewed as one group) — there
  //     is no schema field for theme or "which functional variant", so viewport+state alone
  //     isn't always enough to keep them apart either. Components have the same problem: GPT
  //     can assign the SAME canonicalId to two clearly different component nodes (e.g. a
  //     published vs. an unpublished "more actions" dialog) with no distinguishing field at
  //     all.
  // buildScreenGroupBaseIds() handles case 1 (cross-group), resolveUniqueCanonicalIds()
  // handles case 2 for both screens and components (within-group/within-canonicalId),
  // preferring a readable viewport/state suffix and only falling back to the node's own name
  // when that still collides. The ORIGINAL id survives as canonicalFamilyId so AI/MCP can
  // still find "every variant of this asset" even though each one's canonicalId is unique.
  const screenCanonicalIds = identityPlan.screens;
  const componentCanonicalIds = identityPlan.components;
  let copied = 0;
  let fontSkipped = 0;
  let fontSubstituted = 0;
  // Every nodeId that actually made it into the pack — recorded into the "already built"
  // tracking below so re-running this feature later (a second manual click, or an auto-batch
  // run that includes items from an earlier session) knows to skip it instead of duplicating.
  const copiedNodeIds = [];
  // Shared across every screen AND component in this one Migration Pack — see
  // preloadFontsForSubtree's own comment. Without this, a font missing from this machine (the
  // common case — a purchased/trial font that only ever lived on the original designer's
  // computer) triggers a fresh failing figma.loadFontAsync() for every single item that uses
  // it. On a real batch of dozens of screens/components sharing one missing font, that alone
  // was enough to make the whole pack feel stuck.
  const fontCache = new Map();
  // A batch of dozens of screens/components can take a real amount of time (cloning, font
  // checks, writing metadata) — without any feedback the footer just sits on "就緒" the whole
  // time, which reads as "stuck" even when it's genuinely still working. Report progress as
  // each item finishes so the UI can show something moving instead of silence.
  const totalItems = selectedScreens.size + selectedComponents.size;
  let doneItems = 0;
  for (const item of review.screens || []) {
    if (!selectedScreens.has(item.nodeId)) continue;
    const source = await figma.getNodeByIdAsync(item.nodeId);
    if (!source || !('clone' in source)) { doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems); continue; }
    const clone = source.clone();
    // See preloadFontsWithOptionalSubstitution's own comment — cloning a scanned-in screen into
    // a new Section can hit the same "unloaded font" appendChild error as 套用整理. A font this
    // machine genuinely doesn't have can never be loaded, so skip that one item (report it)
    // rather than let a raw Figma error abort the whole pack.
    const fontResult = await preloadFontsWithOptionalSubstitution(clone, settings, fontCache);
    if (fontResult.stillMissing.length) {
      // clone() inserts the new node as a sibling right next to its source on the CURRENT
      // page. Leaving it there when we can't safely move it into the pack used to pile up an
      // untouched, unlabeled duplicate of every skipped screen directly on the source page —
      // on a batch where many/all items shared a missing font, that meant dozens of orphan
      // duplicates cluttering the file (and the layers panel visibly growing) while the
      // Migration Pack itself stayed empty. Remove the clone instead; nothing was ever moved.
      if (typeof clone.remove === 'function') { try { clone.remove(); } catch (_) { /* best effort */ } }
      fontSkipped += 1;
      doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems);
      continue;
    }
    if (fontResult.substituted.length) fontSubstituted += 1;
    const groupId = item.canonicalFamilyId || item.functionId || item.canonicalNodeId || item.nodeId;
    const target = sectionByFunctionGroup.get(groupId) || section;
    target.appendChild(clone);
    const resolved = screenCanonicalIds.get(item.nodeId);
    const resolvedItem = resolved ? { ...item, canonicalId: resolved.canonicalId, canonicalFamilyId: resolved.familyId } : item;
    writeMetadata(clone, metadataForReviewItem(feature, resolvedItem, review.aliases, 'screen'));
    copied += 1;
    copiedNodeIds.push(item.nodeId);
    doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems);
  }
  for (const item of review.components || []) {
    if (!selectedComponents.has(item.nodeId)) continue;
    const source = await figma.getNodeByIdAsync(item.nodeId);
    if (!source || !('clone' in source)) { doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems); continue; }
    const clone = source.clone();
    const fontResult = await preloadFontsWithOptionalSubstitution(clone, settings, fontCache);
    if (fontResult.stillMissing.length) {
      if (typeof clone.remove === 'function') { try { clone.remove(); } catch (_) { /* best effort */ } }
      fontSkipped += 1;
      doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems);
      continue;
    }
    if (fontResult.substituted.length) fontSubstituted += 1;
    (componentsSection || section).appendChild(clone);
    const resolved = componentCanonicalIds.get(item.nodeId);
    const resolvedItem = resolved ? { ...item, canonicalId: resolved.canonicalId, canonicalFamilyId: resolved.familyId } : item;
    writeMetadata(clone, metadataForReviewItem(feature, resolvedItem, review.aliases, 'component'));
    copied += 1;
    copiedNodeIds.push(item.nodeId);
    doneItems += 1; progress('正在建立 Migration Pack…', doneItems, totalItems);
  }
  // Within each function Section: Desktop → Tablet → Mobile (→ other/unclassified) as columns,
  // and — when a device has more than one State — Default → Empty → Loading → Error → Disabled
  // (→ others) stacked top-to-bottom inside that device's column. This ordering is unconditional
  // (independent of settings.layoutMode below, which only controls how the function Sections
  // THEMSELVES are arranged relative to each other).
  for (const groupSection of functionSections) layoutFunctionSection(groupSection, 80, 48);
  if (componentsSection) layoutChildren(componentsSection, 80, 48, LAYOUT_MAX_ROW_WIDTH, 'grid');
  // Between functions: bounded 2D Grid (or Vertical/Horizontal/原始位置 — see settings.layoutMode)
  // instead of one endless line — this is the actual fix for both "越整理越下面" and its 1.0.19
  // replacement bug "越整理越右邊". 'original' has no prior position to preserve for brand-new
  // Sections, so it falls back to Grid here (treatOriginalAsSkip is only set for RE-layout of
  // already-organized content — see relayoutHub/applyOrganization).
  const allGroupSections = componentsSection ? [...functionSections, componentsSection] : functionSections;
  arrangeSectionsByLayoutMode(section, allGroupSections, settings, { padding: 80 });
  figma.currentPage.selection = [section];
  figma.viewport.scrollAndZoomIntoView([section]);
  await addPackedNodeIds(feature.canonicalId, copiedNodeIds);
  const packedNodeIds = [...(await getPackedNodeIds(feature.canonicalId))];
  const result = { nodeId: section.id, copied, fontSkipped, fontSubstituted, packedNodeIds };
  if (!options.silent) {
    const fontSkipNote = fontSkipped ? `；另有 ${fontSkipped} 個項目因使用這台電腦未安裝的字型而略過，可在「設定」開啟「找不到字型時自動代換」` : '';
    const fontSubstituteNote = fontSubstituted ? `；${fontSubstituted} 個項目的字型已自動代換` : '';
    figma.notify(`Migration Pack 已建立，共複製 ${copied} 個節點${fontSkipNote}${fontSubstituteNote}。請複製後貼到 Hub 的 06_待整理 / Intake。`);
    send({ type: 'pack-created', ...result });
  }
  return result;
}

// Splits an already-checked selection into fixed-size chunks and calls createMigrationPack
// once per chunk, so a person doesn't have to manually check/uncheck subsets of a big review
// (e.g. 60 items) and repeatedly click "建立 Migration Pack" themselves. Two things make this
// safe to re-run: (1) each chunk becomes its OWN Migration Pack Section (never one giant pack
// that could hit the memory ceiling described in preloadFontsForSubtree's own comments), and
// (2) any nodeId already recorded as "packed" for this feature (from a previous manual click
// OR a previous batch run — including one from an earlier plugin session) is skipped up front,
// so re-selecting the same 60 items after only 25 succeeded last time just picks up where it
// left off instead of duplicating the first 25.
async function createMigrationPackBatches(review, choices, settings, batchSize) {
  review = normalizeReview(review);
  const feature = review.feature;
  const packed = await getPackedNodeIds(feature.canonicalId);
  const requestedScreens = (choices && choices.screens) || [];
  const requestedComponents = (choices && choices.components) || [];
  const screens = requestedScreens.filter((id) => !packed.has(id));
  const components = requestedComponents.filter((id) => !packed.has(id));
  const alreadyPacked = (requestedScreens.length + requestedComponents.length) - (screens.length + components.length);
  const combined = [...screens.map((id) => ({ id, kind: 'screen' })), ...components.map((id) => ({ id, kind: 'component' }))];
  if (!combined.length) {
    send({ type: 'pack-batches-created', batches: [], totalCopied: 0, totalFontSkipped: 0, totalFontSubstituted: 0, totalBatches: 0, alreadyPacked, packedNodeIds: [...packed] });
    return;
  }
  const size = Math.max(1, Math.min(200, Math.floor(Number(batchSize)) || 25));
  // Compute once from the whole requested run. Passing this exact Map into every chunk fixes
  // the v1.0.21 bug where the final tablet/mobile dark chunk was renamed as if it were a
  // one-screen feature and collided with a neighbouring family's light ids.
  const identityPlan = await buildMigrationIdentityPlan(feature, review, { screens, components });
  const identityAudit = validateIdentityPlan(identityPlan);
  if (identityAudit.errors.length) throw new Error(`分批建立前的 identity 驗證失敗：${identityAudit.errors.join('；')}`);
  const chunks = [];
  for (let i = 0; i < combined.length; i += size) chunks.push(combined.slice(i, i + size));
  const batches = [];
  let totalCopied = 0;
  let totalFontSkipped = 0;
  let totalFontSubstituted = 0;
  for (let b = 0; b < chunks.length; b += 1) {
    const chunk = chunks[b];
    const batchChoices = {
      screens: chunk.filter((x) => x.kind === 'screen').map((x) => x.id),
      components: chunk.filter((x) => x.kind === 'component').map((x) => x.id)
    };
    const nameSuffix = chunks.length > 1 ? ` · 分批 ${b + 1}/${chunks.length}` : '';
    // silent: true — one notify/pack-created per chunk would be noisy for a dozen batches;
    // a single summary is sent once every chunk is done instead.
    const result = await createMigrationPack(review, batchChoices, settings, { nameSuffix, silent: true, identityPlan });
    batches.push({ batch: b + 1, nodeId: result.nodeId, copied: result.copied, fontSkipped: result.fontSkipped, fontSubstituted: result.fontSubstituted });
    totalCopied += result.copied;
    totalFontSkipped += result.fontSkipped;
    totalFontSubstituted += result.fontSubstituted;
    send({ type: 'pack-batch-progress', batch: b + 1, totalBatches: chunks.length, copied: result.copied, fontSkipped: result.fontSkipped });
  }
  const packedNow = await getPackedNodeIds(feature.canonicalId);
  const fontSkipNote = totalFontSkipped ? `；另有 ${totalFontSkipped} 個項目因缺字型而略過` : '';
  const alreadyNote = alreadyPacked ? `；略過 ${alreadyPacked} 個先前已建立過的項目` : '';
  figma.notify(`已分 ${chunks.length} 批建立 Migration Pack，共複製 ${totalCopied} 個節點${fontSkipNote}${alreadyNote}。`);
  send({ type: 'pack-batches-created', batches, totalCopied, totalFontSkipped, totalFontSubstituted, totalBatches: chunks.length, alreadyPacked, packedNodeIds: [...packedNow] });
}

// Phase 1 (screens only): give every selected screen a "family base" id shared with the
// other variants under the same canonicalNodeId group — feature.canonicalId when the whole
// feature has exactly one representative screen (the common case, id stays clean), otherwise
// disambiguated per group using that group's representative node's own Figma name. Returns
// items shaped for resolveUniqueCanonicalIds (phase 2).
async function buildScreenGroupBaseIds(feature, screens, selectedScreens) {
  const included = screens.filter((s) => selectedScreens.has(s.nodeId));
  // v2 review owns its stable family id explicitly. Do not regenerate it from the number of
  // groups present in the current chunk.
  if (included.some((s) => s.canonicalFamilyId || s.functionId)) {
    return included.map((item) => ({
      nodeId: item.nodeId,
      canonicalId: kebabCase(item.canonicalFamilyId || item.functionId || feature.canonicalId),
      viewport: item.viewport,
      theme: item.theme,
      state: item.state,
      pageType: item.pageType
    }));
  }
  const groupIds = [...new Set(included.map((s) => s.canonicalNodeId || s.nodeId))];
  const groupBase = new Map();
  if (groupIds.length <= 1) {
    for (const groupId of groupIds) groupBase.set(groupId, feature.canonicalId);
  } else {
    const seenIds = new Set();
    for (const groupId of groupIds) {
      let suffix = kebabCase(groupId);
      try {
        const representative = await figma.getNodeByIdAsync(groupId);
        if (representative && representative.name) suffix = kebabCase(representative.name);
      } catch (_) { /* fall back to the nodeId-derived suffix computed above */ }
      let base = `${feature.canonicalId}-${suffix}`;
      // Guard against two representative screens whose names happen to kebab-case to the
      // same thing — fall back to the raw nodeId suffix rather than silently re-colliding.
      if (seenIds.has(base)) base = `${feature.canonicalId}-${kebabCase(groupId)}`;
      seenIds.add(base);
      groupBase.set(groupId, base);
    }
  }
  return included.map((item) => ({
    nodeId: item.nodeId,
    canonicalId: groupBase.get(item.canonicalNodeId || item.nodeId) || feature.canonicalId,
    viewport: item.viewport,
    theme: item.theme,
    state: item.state
  }));
}

// Phase 2 (screens and components): within items that share one "intended" canonicalId,
// guarantee every actual Hub node still ends up with a UNIQUE canonicalId, so a "duplicate
// canonicalId" export warning always means something genuinely needs attention rather than
// routine RWD/theme variant sharing. Prefers a readable viewport[-state] suffix; falls back
// to a suffix from the node's own Figma name (and finally a numeric counter) only when even
// viewport+state still collide — which happens when GPT groups content with no schema field
// to distinguish it (e.g. a Light vs. a Dark screen, or two different component variants).
// Items with a canonicalId no one else shares are left untouched. Returns
// Map<nodeId, { canonicalId, familyId }> — familyId is the original shared id, preserved so
// AI/MCP can still find every variant of one asset even though each canonicalId is unique.
async function resolveUniqueCanonicalIds(items) {
  const groups = new Map();
  for (const item of items) {
    const base = item.canonicalId || 'unnamed';
    if (!groups.has(base)) groups.set(base, []);
    groups.get(base).push(item);
  }
  const result = new Map();
  for (const [base, group] of groups) {
    if (group.length === 1) { result.set(group[0].nodeId, { canonicalId: base, familyId: base }); continue; }
    const used = new Set();
    for (const item of group) {
      const parts = [];
      if (item.viewport) parts.push(item.viewport);
      if (item.theme && !['unknown', 'none', 'variables'].includes(item.theme)) parts.push(item.theme);
      if (item.state && item.state !== 'default') parts.push(item.state);
      let candidate = parts.length ? `${base}-${parts.join('-')}` : base;
      if (used.has(candidate)) {
        let suffix = kebabCase(item.nodeId);
        try {
          const node = await figma.getNodeByIdAsync(item.nodeId);
          if (node && node.name) suffix = kebabCase(node.name);
        } catch (_) { /* fall back to the nodeId-derived suffix computed above */ }
        let disambiguated = `${candidate}-${suffix}`;
        let n = 2;
        while (used.has(disambiguated)) { disambiguated = `${candidate}-${suffix}-${n}`; n += 1; }
        candidate = disambiguated;
      }
      used.add(candidate);
      result.set(item.nodeId, { canonicalId: candidate, familyId: base });
    }
  }
  return result;
}

async function buildMigrationIdentityPlan(feature, review, choices) {
  const selectedScreens = new Set((choices && choices.screens) || []);
  const selectedComponents = new Set((choices && choices.components) || []);
  const screenBaseItems = await buildScreenGroupBaseIds(feature, review.screens || [], selectedScreens);
  const componentBaseItems = (review.components || [])
    .filter((c) => selectedComponents.has(c.nodeId))
    .map((c) => ({
      nodeId: c.nodeId,
      canonicalId: kebabCase(c.canonicalFamilyId || c.canonicalId || feature.canonicalId),
      viewport: c.viewport,
      theme: c.theme,
      state: c.state
    }));
  return {
    schemaVersion: 2,
    screens: await resolveUniqueCanonicalIds(screenBaseItems),
    components: await resolveUniqueCanonicalIds(componentBaseItems)
  };
}

function validateIdentityPlan(plan) {
  const errors = [];
  const warnings = [];
  const byId = new Map();
  for (const [kind, map] of [['screen', plan && plan.screens], ['component', plan && plan.components]]) {
    if (!(map instanceof Map)) continue;
    for (const [nodeId, identity] of map) {
      if (!identity || !identity.canonicalId || !identity.familyId) errors.push(`${kind} ${nodeId} 缺少 canonical identity。`);
      const id = identity && identity.canonicalId;
      if (!id) continue;
      if (byId.has(id)) errors.push(`canonicalId ${id} 同時指向 ${byId.get(id)} 與 ${kind} ${nodeId}。`);
      else byId.set(id, `${kind} ${nodeId}`);
    }
  }
  return { errors, warnings };
}

function viewportCenter() {
  const center = figma.viewport.center;
  return { x: Math.round(center.x - 1300), y: Math.round(center.y - 900) };
}

// Deterministic device/state ordering used everywhere function-grouped content needs a stable,
// reproducible sort — "群組內排序規則：功能 → Device → State → Version" from the layout spec.
// Anything not recognized sorts after every known value instead of throwing or landing first.
const VIEWPORT_ORDER = ['desktop', 'tablet', 'mobile'];
const STATE_ORDER = ['default', 'empty', 'loading', 'error', 'disabled'];
function viewportRank(viewport) {
  const i = VIEWPORT_ORDER.indexOf(String(viewport || '').toLowerCase());
  return i === -1 ? VIEWPORT_ORDER.length : i;
}
function stateRank(state) {
  const i = STATE_ORDER.indexOf(String(state || 'default').toLowerCase());
  return i === -1 ? STATE_ORDER.length : i;
}

// Groups included screens by FUNCTION — the same canonicalNodeId a representative screen and
// its RWD/state variants already share (GPT Review's own schema field for exactly this
// relationship — see buildScreenGroupBaseIds's own comment) — instead of bucketing everything by
// viewport first. A screen with no canonicalNodeId of its own (rare — a review row GPT treated
// as its own standalone representative) becomes a group of one, keyed by its own nodeId.
function groupScreensByFunction(screens, selectedScreens) {
  const included = screens.filter((s) => selectedScreens.has(s.nodeId));
  const groups = new Map();
  const order = [];
  for (const item of included) {
    const groupId = item.canonicalFamilyId || item.functionId || item.canonicalNodeId || item.nodeId;
    if (!groups.has(groupId)) { groups.set(groupId, []); order.push(groupId); }
    groups.get(groupId).push(item);
  }
  return order.map((groupId) => ({ groupId, items: groups.get(groupId) }));
}

// A raw Figma layer name like "event-management-list-desktop" (or "-tablet"/"-mobile", or a
// trailing state token) becomes the readable function-Section name "Event Management List" by
// stripping known viewport/state tokens off the end, then title-casing what remains. Falls back
// to the cleaned raw name (still title-cased) when nothing recognizable is found, and to
// "Untitled" only when there is truly nothing to work with.
const NAME_STRIP_TOKENS = new Set([...VIEWPORT_ORDER, ...STATE_ORDER, 'pc', 'web', 'app']);
function deriveFunctionLabel(rawName) {
  const cleaned = String(rawName || '').replace(/\[[^\]]*\]/g, '').trim();
  const parts = cleaned.split(/[\s/_-]+/).filter(Boolean);
  while (parts.length > 1 && NAME_STRIP_TOKENS.has(parts[parts.length - 1].toLowerCase())) parts.pop();
  const label = (parts.length ? parts : cleaned.split(/[\s/_-]+/).filter(Boolean)).join(' ');
  return label ? label.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Untitled';
}

// Picks a function-group Section's display name from its representative node's own Figma layer
// name (see deriveFunctionLabel) — falling back to the group's raw id if that node can no longer
// be resolved (e.g. deleted between scan and pack creation).
async function functionGroupLabel(groupId, items) {
  try {
    const node = await figma.getNodeByIdAsync(groupId);
    if (node && node.name) return deriveFunctionLabel(node.name);
  } catch (_) { /* fall through to the id-derived label below */ }
  const fallback = groupId || (items && items[0] && items[0].nodeId);
  return deriveFunctionLabel(fallback);
}

// Lays out one function-group Section's children in the fixed order the layout spec asks for:
// Desktop → Tablet → Mobile → other → unclassified as side-by-side columns, and — when a device
// has more than one State — Default → Empty → Loading → Error → Disabled → others stacked
// top-to-bottom inside that device's column. Reads viewport/state off each child's own metadata
// (written before this ever runs), so it works regardless of the order children were appended in.
function layoutFunctionSection(section, gap, padding) {
  gap = numberSetting(gap, 48);
  padding = numberSetting(padding, 48);
  const metaCache = new Map();
  const metaOf = (node) => {
    if (metaCache.has(node)) return metaCache.get(node);
    let meta = {};
    try { meta = readMetadata(node); } catch (_) { /* unclassified — sorts last */ }
    metaCache.set(node, meta);
    return meta;
  };
  const columns = new Map(); // viewportRank -> children[]
  for (const child of section.children) {
    const rank = viewportRank(metaOf(child).viewport);
    if (!columns.has(rank)) columns.set(rank, []);
    columns.get(rank).push(child);
  }
  const sortedRanks = [...columns.keys()].sort((a, b) => a - b);
  let x = padding;
  let maxRight = padding;
  let maxBottom = padding;
  for (const rank of sortedRanks) {
    const col = columns.get(rank).sort((a, b) => stateRank(metaOf(a).state) - stateRank(metaOf(b).state) || a.name.localeCompare(b.name));
    let y = padding;
    let colWidth = 0;
    for (const child of col) {
      try {
        const w = Number.isFinite(child.width) && child.width > 0 ? child.width : 100;
        const h = Number.isFinite(child.height) && child.height > 0 ? child.height : 100;
        moveIfChanged(child, x, y);
        y += h + gap;
        colWidth = Math.max(colWidth, w);
      } catch (_) { /* stale/removed node — leave it where it is and continue */ }
    }
    maxBottom = Math.max(maxBottom, y - gap);
    maxRight = Math.max(maxRight, x + colWidth);
    x += colWidth + gap;
  }
  try { resizeSectionIfChanged(section, Math.max(300, maxRight + padding), Math.max(200, maxBottom + padding)); } catch (_) {}
}

function metadataForReviewItem(feature, item, aliases, kind) {
  const familyId = item.canonicalFamilyId || item.functionId || item.canonicalId || feature.canonicalId;
  const viewport = item.viewport || 'unknown';
  const theme = item.theme || 'unknown';
  const state = item.state || 'default';
  return {
    schemaVersion: METADATA_SCHEMA_VERSION,
    kind,
    canonicalId: item.canonicalId || feature.canonicalId,
    // canonicalFamilyId records the shared id a group of variants was disambiguated FROM
    // (see resolveUniqueCanonicalIds) — canonicalId is always unique per Hub node, but AI/MCP
    // can still find "every variant of this asset" by matching on canonicalFamilyId.
    canonicalFamilyId: familyId,
    functionId: item.functionId || familyId,
    variantKey: `${viewport}|${theme}|${state}`,
    role: item.role || (kind === 'screen' ? 'product-screen' : 'component'),
    displayNameZh: item.nameZh || feature.nameZh,
    displayNameEn: item.nameEn || feature.nameEn,
    moduleZh: feature.moduleZh || feature.nameZh,
    moduleEn: feature.moduleEn || feature.nameEn,
    pageType: item.pageType || feature.pageType,
    viewport,
    theme,
    state,
    differenceType: item.differenceType || '',
    // Keep GPT's original disposition all the way into Intake. Earlier versions converted
    // duplicate/skip into a generic candidate status, which meant Intake could no longer
    // distinguish a known duplicate from a legitimate candidate without manual comparison.
    reviewAction: item.action || '',
    canonicalNodeId: item.canonicalNodeId || '',
    sourceLayerCandidate: item.action === 'legacy' ? 'deprecated' : item.sourceLayer || (kind === 'component' ? 'local' : 'feature'),
    status: item.action === 'legacy' ? 'legacy' : item.action === 'candidate' || item.action === 'duplicate' || item.action === 'skip' ? 'candidate' : 'approved',
    aiUsage: ['duplicate', 'skip', 'legacy'].includes(item.action) ? 'blocked' : item.action === 'candidate' || item.role === 'supporting-artifact' ? 'reference-only' : 'allowed',
    legacySource: `${figma.root.name} / ${figma.currentPage.name} / ${item.nodeId}`,
    sourceRef: { fileName: figma.root.name, pageName: figma.currentPage.name, nodeId: item.nodeId },
    aliases: normalizeAliasList(relevantAliasEntries(aliases, item)), aiReviewReason: item.reason || '',
    // functionSummary is the plain-language "what is this for" description (distinct from
    // aiReviewReason, which is only the migration/classification rationale) — falls back to
    // the feature-level summary so a screen/component never ends up with a totally blank
    // functional description just because GPT omitted the per-item one.
    functionSummary: (item.functionSummary && item.functionSummary.trim()) || (feature.functionSummary && feature.functionSummary.trim()) || '',
    migrationScore: item.migrationScore || '',
    confidence: Number.isFinite(Number(item.confidence)) ? Number(item.confidence) : 0.7,
    evidence: Array.isArray(item.evidence) ? item.evidence : [],
    needsHumanReview: Boolean(item.needsHumanReview),
    reviewStatus: item.needsHumanReview || Number(item.confidence) < 0.7 ? 'needs-review' : 'reviewed'
  };
}

// GPT sometimes enriches `aliases` beyond the plain "legacy display name" strings the schema
// asks for, returning relationship objects instead, e.g.
//   { type: 'component', nodeId: '4802:189104', canonicalId: 'input-select', reason: 'Dark theme duplicate' }
// That is genuinely useful (it is exactly the duplicate/legacy mapping legacy-naming-map.md
// wants) so rather than rejecting it, keep only the entries relevant to a given screen/component
// (matched by nodeId, canonicalNodeId, or a shared canonicalId) and turn each into a short
// human-readable string. Plain string aliases are treated as feature-wide and always kept.
function relevantAliasEntries(list, item) {
  if (!Array.isArray(list)) return [];
  return list.filter((entry) => {
    if (typeof entry === 'string') return true;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
    if (!item) return true;
    return entry.nodeId === item.nodeId || entry.canonicalNodeId === item.nodeId ||
      (item.canonicalId && entry.canonicalId === item.canonicalId);
  });
}

function normalizeAliasList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const entry of list) {
    let text = '';
    if (typeof entry === 'string') text = entry.trim();
    else if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      text = String(entry.reason || entry.canonicalId || entry.canonicalNodeId || entry.nodeId || '').trim();
    }
    if (text && !seen.has(text)) { seen.add(text); out.push(text); }
  }
  return out;
}

// v1.4.0（RQ-2026-12-03-07）：寫入前先比較。Figma 只要寫入（即使內容相同）就會把元件標成
// 「已修改」，讓 Hub 發布視窗累積大量假變更。所有 pluginData／description／名稱的寫入都走下面
// 這些 *IfChanged 函式；WRITE_STATS 以「節點」計算實際寫入與跳過，供各動作回報。
const WRITE_STATS = { written: new Set(), seen: new Set() };
function resetWriteStats() { WRITE_STATS.written = new Set(); WRITE_STATS.seen = new Set(); }
function writeStatsSummary() {
  const written = WRITE_STATS.written.size;
  const skipped = [...WRITE_STATS.seen].filter((id) => !WRITE_STATS.written.has(id)).length;
  return { written, skipped, text: `實際寫入 ${written} 個節點／跳過 ${skipped} 個未變更` };
}
function noteNodeWrite(node, changed) {
  const id = node && node.id ? node.id : String(node);
  WRITE_STATS.seen.add(id);
  if (changed) WRITE_STATS.written.add(id);
  return changed;
}
function setPluginDataIfChanged(node, key, value) {
  // undefined 視為「空」：目前是空字串（或舊版留下的 "undefined"）就不寫，否則每次都會被判定為有變更
  const current = node.getPluginData(key);
  if (value === undefined) {
    const emptyNow = current === '' || current === 'undefined';
    if (!emptyNow) node.setPluginData(key, '');
    return noteNodeWrite(node, !emptyNow);
  }
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  const changed = current !== text;
  if (changed) node.setPluginData(key, text);
  return noteNodeWrite(node, changed);
}
function setDescriptionIfChanged(node, text) {
  const current = typeof node.description === 'string' ? node.description : '';
  const changed = current !== text;
  if (changed) node.description = text;
  return noteNodeWrite(node, changed);
}
function setNameIfChanged(node, name) {
  const changed = node.name !== name;
  if (changed) node.name = name;
  return noteNodeWrite(node, changed);
}
function moveIfChanged(node, x, y) {
  let changed = false;
  if (typeof x === 'number' && Math.abs(node.x - x) > 0.01) { node.x = x; changed = true; }
  if (typeof y === 'number' && Math.abs(node.y - y) > 0.01) { node.y = y; changed = true; }
  return noteNodeWrite(node, changed);
}
function resizeSectionIfChanged(node, w, h) {
  const changed = Math.abs(node.width - w) > 0.01 || Math.abs(node.height - h) > 0.01;
  if (changed) node.resizeWithoutConstraints(w, h);
  return noteNodeWrite(node, changed);
}
function writeMetadata(node, metadata) {
  let changed = false;
  for (const [key, value] of Object.entries(metadata)) changed = setPluginDataIfChanged(node, key, value) || changed;
  changed = setPluginDataIfChanged(node, 'metadataVersion', String(METADATA_SCHEMA_VERSION)) || changed;
  return noteNodeWrite(node, changed);
}

// Figma's official MCP tools (get_metadata / get_design_context) never expose pluginData —
// it is private to whichever plugin wrote it — so canonicalId/functionSummary living only in
// writeMetadata() is invisible to an AI reading the file through Figma MCP. Two channels ARE
// visible to that kind of read and need no cooperation from this plugin's own MD export:
//  1. The node's own `name` — see the `[canonicalId] ...` prefix applied in applyOrganization().
//  2. `.description` on COMPONENT/COMPONENT_SET — a first-class Figma property (shown in the
//     Assets panel and Dev Mode, and part of the REST API's component metadata), which is
//     exactly where "what does this component do" belongs for a human or an AI inspecting the
//     component directly, without needing the MD 智庫 open at all.
// This only applies to components: FRAME/SECTION (screens) have no native `.description`.
function buildComponentDescription(item) {
  const summary = (item.functionSummary && String(item.functionSummary).trim())
    || '⚠️ 尚未填寫功能說明，請在「整理預覽」的功能說明欄位補上，或直接編輯此 Description。';
  return [
    `[${item.canonicalId}] ${item.displayNameZh} / ${item.displayNameEn}`,
    '',
    `功能說明：${summary}`,
    '',
    `sourceLayer: ${item.sourceLayer || 'feature'} ｜ status: ${item.status || 'candidate'} ｜ aiUsage: ${item.aiUsage || 'unassigned'} ｜ family: ${item.canonicalFamilyId || item.canonicalId}`
  ].join('\n');
}

function readMetadata(node) {
  const keys = ['schemaVersion', 'kind', 'role', 'canonicalId', 'canonicalFamilyId', 'functionId', 'variantKey', 'displayNameZh', 'displayNameEn', 'moduleZh', 'moduleEn', 'pageType', 'viewport', 'viewportScope', 'theme', 'state', 'differenceType', 'reviewAction', 'canonicalNodeId', 'sourceLayerCandidate', 'sourceLayer', 'status', 'aiUsage', 'legacySource', 'sourceRef', 'aliases', 'functionSummary', 'aiReviewReason', 'migrationScore', 'themeStrategy', 'themeSupport', 'confidence', 'evidence', 'needsHumanReview', 'reviewStatus'];
  const out = {};
  for (const key of keys) {
    const value = node.getPluginData(key);
    if (!value) continue;
    try { out[key] = JSON.parse(value); } catch (_) { out[key] = value; }
  }
  return out;
}

// Real Migration Packs and Hub modules can hold many (and often large) screens/components —
// a single unbroken row (or an unbounded single column of rows) quickly grows to an absurd
// width or height, and the previous version made things worse by resizing the section to a
// HARDCODED size afterwards regardless of that actual size, leaving content spilling far
// outside its own container (the "2600 × 26067", cramped/overlapping layouts reported after
// 套用整理). arrangeGrid wraps into a real bounded grid instead — bounded on BOTH axes, unlike
// a naive "wrap by width, grow down forever" or "wrap by height, grow right forever" scheme —
// and every caller resizes its container to fit the content that was actually placed.
const LAYOUT_MAX_ROW_WIDTH = 2400;
// The default "Auto" row-width cap for arranging a set of Sections (function-group Sections
// inside a Migration Pack, or module Sections on a Hub page) rather than raw screens/components
// inside one Section — see resolveGridLimits. Sized generously for Sections that already hold a
// handful of real device-size screens, per the layout spec's own recommended 6000–10000 range.
const GRID_AUTO_MAX_ROW_WIDTH = 9000;

// Places `nodes` left-to-right, wrapping to a new row when either limit is hit (never both are
// meaningful at once — see resolveGridLimits/normalizeLayoutMode, which decide which one, if
// any, applies): `maxRowWidth` (a plain width cap — the original default behavior) or
// `maxPerRow` (a fixed item count per row — used for e.g. layoutMode 'vertical', which sets
// maxPerRow: 1 to stack one item per row). Leaving BOTH undefined never wraps at all — a single
// unbounded row — which is exactly layoutMode 'horizontal', the explicit legacy opt-in for
// "保留目前舊版橫向排法". Returns the bounding {width, height} so the caller can resize its own
// container to fit, instead of a hardcoded size.
function nodeVisualMetrics(node) {
  const width = Number.isFinite(node.width) && node.width > 0 ? node.width : 100;
  const height = Number.isFinite(node.height) && node.height > 0 ? node.height : 100;
  let left = 0; let top = 0; let right = width; let bottom = height;
  try {
    // `absoluteRenderBounds` includes visible content outside the normal box (including an
    // absolutely positioned / "Ignore auto layout" child when the parent does not clip it).
    // Compare it with the regular absolute box to get local overflow offsets without walking
    // the asset's entire descendant tree.
    const box = node.absoluteBoundingBox;
    const rendered = node.absoluteRenderBounds;
    if (box && rendered && [box.x, box.y, rendered.x, rendered.y, rendered.width, rendered.height].every(Number.isFinite)) {
      left = Math.min(0, rendered.x - box.x);
      top = Math.min(0, rendered.y - box.y);
      right = Math.max(width, rendered.x - box.x + rendered.width);
      bottom = Math.max(height, rendered.y - box.y + rendered.height);
    }
  } catch (_) { /* use the regular node box */ }
  return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
}

function arrangeGrid(nodes, options) {
  options = options || {};
  const gapX = numberSetting(options.gapX, 48);
  const gapY = numberSetting(options.gapY, 48);
  const padding = numberSetting(options.padding, 0);
  const maxRowWidth = typeof options.maxRowWidth === 'number' ? options.maxRowWidth : undefined;
  const maxPerRow = typeof options.maxPerRow === 'number' ? options.maxPerRow : undefined;
  let x = padding;
  let y = padding;
  let rowHeight = 0;
  let count = 0;
  let maxRight = padding;
  for (const child of nodes) {
    // A child's underlying node can become stale mid-batch (deleted by a concurrent editor, or
    // already removed by the time this runs) — Figma then throws "the node with id ... does not
    // exist" on the very next property access. Skip that one child instead of aborting the whole
    // layout pass, which used to surface as a raw crash dialog.
    try {
      // A width/height that isn't a plain finite number (undefined on some node shapes right
      // after clone(), or NaN from an earlier bad read) must never be allowed to poison `x`/`y`/
      // `rowHeight` — once one of those becomes NaN, EVERY remaining comparison in this loop
      // silently evaluates false and every following child gets stacked on top of the last good
      // position instead of laid out, which is exactly the "screens overlapping in a diagonal
      // stack" symptom a real batch hit. Fall back to a small sane placeholder size instead so
      // one odd node degrades gracefully rather than wrecking the whole group.
      const metrics = options.useVisualBounds ? nodeVisualMetrics(child) : {
        left: 0, top: 0,
        width: Number.isFinite(child.width) && child.width > 0 ? child.width : 100,
        height: Number.isFinite(child.height) && child.height > 0 ? child.height : 100
      };
      const w = metrics.width;
      const h = metrics.height;
      // Never wrap the very first item of a row, so a single oversized/over-count child still
      // gets placed instead of wrapping into an infinitely-empty new row.
      const wrapByWidth = typeof maxRowWidth === 'number' && x > padding && x + w > padding + maxRowWidth;
      const wrapByCount = typeof maxPerRow === 'number' && count >= maxPerRow;
      if (count > 0 && (wrapByWidth || wrapByCount)) { x = padding; y += rowHeight + gapY; rowHeight = 0; count = 0; }
      // Shift the regular node origin when visible content extends above/left of it, so the
      // complete rendered asset begins at the requested padding and stays inside its Section.
      moveIfChanged(child, x - metrics.left, y - metrics.top);
      x += w + gapX; rowHeight = Math.max(rowHeight, h); count += 1;
      maxRight = Math.max(maxRight, x - gapX);
    } catch (_) { /* stale/removed node — leave it where it is and continue */ }
  }
  return { width: maxRight + padding, height: y + rowHeight + padding };
}

// 'grid' (recommended default) | 'vertical' | 'horizontal' | 'original' — the plugin-wide
// "Layout Mode" setting. Anything unrecognized falls back to `fallback` (normally 'grid').
function normalizeLayoutMode(value, fallback) {
  const v = String(value || '').toLowerCase();
  return ['grid', 'vertical', 'horizontal', 'original'].includes(v) ? v : (fallback || 'grid');
}

// Resolves the Grid sub-settings (「每列最多群組」/「最大列寬」, recommended default Auto) into
// arrangeGrid options. An explicit max-per-row wins when set; otherwise an explicit max-row-width
// is used; otherwise ("Auto") the plugin picks GRID_AUTO_MAX_ROW_WIDTH itself rather than leaving
// the row completely unbounded, which is exactly the "long single line" layout this replaces.
function resolveGridLimits(settings) {
  settings = settings || {};
  const isAuto = (v) => v === undefined || v === null || v === '' || String(v).toLowerCase() === 'auto';
  if (!isAuto(settings.gridMaxPerRow)) {
    const n = Math.max(1, Math.floor(Number(settings.gridMaxPerRow)) || 0);
    if (n > 0) return { maxPerRow: n };
  }
  if (!isAuto(settings.gridMaxRowWidth)) {
    const n = Math.max(300, Number(settings.gridMaxRowWidth) || 0);
    if (n > 0) return { maxRowWidth: n };
  }
  return { maxRowWidth: GRID_AUTO_MAX_ROW_WIDTH };
}

// Arranges a set of Sections (function-group Sections inside a Migration Pack, or module
// Sections on a Hub page) according to settings.layoutMode:
//   grid       — bounded 2D grid, auto-wrap (default/recommended)
//   vertical   — one group per row, top-to-bottom (few functions, each with many screens)
//   horizontal — a single unbounded row (legacy "舊版橫向排法", explicit opt-in only)
//   original   — no repositioning at all, only when re-arranging content that already has a
//                position (options.treatOriginalAsSkip) — brand-new Sections have no "original"
//                position to preserve, so creation callers fall through to Grid instead.
// Resizes `outerSection` to fit and returns the computed {width, height}, or null when nothing
// was (re)arranged.
function arrangeSectionsByLayoutMode(outerSection, childSections, settings, options) {
  options = options || {};
  settings = settings || {};
  const padding = numberSetting(options.padding, 80);
  const gapX = numberSetting(settings.sectionGapX, 400);
  const gapY = numberSetting(settings.sectionGapY, 240);
  const mode = normalizeLayoutMode(settings.layoutMode, 'grid');
  if (mode === 'original' && options.treatOriginalAsSkip) return null;
  let limits;
  if (mode === 'vertical') limits = { maxPerRow: 1 };
  else if (mode === 'horizontal') limits = {};
  else limits = resolveGridLimits(settings); // 'grid', or 'original' when creating brand-new content
  const size = arrangeGrid(childSections, { gapX, gapY, padding, ...limits });
  try { resizeSectionIfChanged(outerSection, Math.max(600, size.width), Math.max(600, size.height)); } catch (_) {}
  return size;
}

// Lays out a Section's direct children according to settings/gaps.layoutMode (see
// arrangeSectionsByLayoutMode for the 4 modes) — used both for raw screens/components packed
// inside one Section (sizeLimit defaults to LAYOUT_MAX_ROW_WIDTH, matching the original
// behavior) and, via the same `mode` dispatch, anywhere else a plain Section needs its children
// wrapped into a bounded grid. `mode` used to be a 'vertical'/'horizontal' "direction" toggle —
// it is now one of the same 4 layoutMode values as everywhere else in the plugin.
function layoutChildren(section, gap, padding, sizeLimit, mode) {
  padding = numberSetting(padding, 48);
  mode = normalizeLayoutMode(mode, 'grid');
  if (mode === 'original') return;
  let limits;
  if (mode === 'vertical') limits = { maxPerRow: 1 };
  else if (mode === 'horizontal') limits = {};
  else limits = { maxRowWidth: Math.max(numberSetting(sizeLimit, LAYOUT_MAX_ROW_WIDTH), 300) };
  const size = arrangeGrid(section.children, { gapX: gap, gapY: gap, padding, ...limits });
  try { resizeSectionIfChanged(section, Math.max(450, size.width), Math.max(240, size.height)); } catch (_) {}
}

async function initializeHub() {
  const existing = new Map(figma.root.children.map((p) => [p.name, p]));
  let created = 0;
  for (const [name, role] of HUB_PAGES) {
    if (existing.has(name)) continue;
    const page = figma.createPage();
    page.name = name;
    page.setPluginData('hubRole', role);
    created += 1;
  }
  const guide = figma.root.children.find((p) => p.name === HUB_PAGES[0][0]);
  if (guide) {
    await guide.loadAsync();
    if (guide.children.length === 0) await createGuide(guide);
  }
  figma.notify(created ? `Hub 已初始化，新增 ${created} 個 Pages。` : 'Hub Pages 已完整，沒有重複建立。');
  send({ type: 'hub-initialized', created, pages: figma.root.children.map((p) => p.name) });
}

// Inter (this plugin's default UI font) has no Traditional Chinese/CJK glyphs — using it for
// Chinese-language text renders every Chinese character as blank, leaving only punctuation,
// numbers and English visible. Try CJK-capable fonts commonly available on macOS/Windows
// first, and only fall back to Inter (still fine for the odd Latin-only label) if none load.
async function loadTextFont() {
  const candidates = [
    { family: 'PingFang TC', style: 'Regular' },
    { family: 'Noto Sans TC', style: 'Regular' },
    { family: 'Microsoft JhengHei', style: 'Regular' },
    { family: 'Inter', style: 'Regular' }
  ];
  for (const font of candidates) {
    try { await figma.loadFontAsync(font); return font; } catch (_) { /* try next candidate */ }
  }
  return { family: 'Inter', style: 'Regular' };
}

// Figma requires every font actually used by a TEXT node to be loaded via figma.loadFontAsync()
// before that node (or any ancestor containing it) is reparented in a way that could trigger a
// re-layout/re-measure — appendChild() into a Hub Section/Page is exactly that operation, and so
// is copying a node into a Migration Pack. A scanned-in source screen almost always uses whatever
// custom/paid font the original designer picked (not this plugin's own CJK fallback fonts from
// loadTextFont() above), and this plugin never has that font loaded going in — so moving such a
// screen throws Figma's own "in appendChild: unloaded font ..." error and aborts that item. Walk
// the subtree about to be moved/copied and pre-load every distinct font it actually uses first.
function collectFontsInSubtree(root, fonts, depth) {
  fonts = fonts || new Map();
  if (!root || depth > 40) return fonts;
  if (root.type === 'TEXT') {
    try {
      // getStyledTextSegments reads which fonts are used WITHOUT requiring them to already be
      // loaded, and does it in one call per node instead of walking every character.
      const segments = root.getStyledTextSegments(['fontName']);
      for (const seg of segments) {
        const f = seg.fontName;
        if (f && f.family) fonts.set(`${f.family}::${f.style}`, f);
      }
    } catch (_) { /* unreadable text node — best effort, not fatal to the move */ }
  }
  if ('children' in root) for (const child of root.children) collectFontsInSubtree(child, fonts, (depth || 0) + 1);
  return fonts;
}

// `cache` is an OPTIONAL Map<"family::style", boolean> shared across an entire batch
// (createMigrationPack's/applyOrganization's whole loop, not just one screen). Without it,
// a font this machine genuinely doesn't have gets a fresh failing figma.loadFontAsync()
// attempt for EVERY screen/component that happens to use it — on a real batch of dozens of
// items sharing one missing brand font, that is dozens of redundant slow failing calls, which
// is exactly what made Figma feel stuck/laggy on a large Migration Pack. Passing one shared
// Map in lets every font's outcome (loaded or genuinely missing) be resolved once and reused
// for the rest of the batch. A fresh Map() is used when the caller doesn't share one, so
// single-subtree callers (and existing tests) behave exactly as before.
async function preloadFontsForSubtree(root, cache) {
  cache = cache || new Map();
  const fonts = collectFontsInSubtree(root, new Map(), 0);
  const failed = [];
  for (const font of fonts.values()) {
    const key = `${font.family}::${font.style}`;
    if (cache.has(key)) { if (!cache.get(key)) failed.push(font); continue; }
    try { await figma.loadFontAsync(font); cache.set(key, true); }
    catch (_) { cache.set(key, false); failed.push(font); }
  }
  return failed; // fonts that could not be loaded at all (e.g. not installed on this machine) — best effort, the caller's own appendChild will surface the real error if one of these was actually required
}

// Only used when settings.autoSubstituteMissingFonts is explicitly turned on (its own checkbox
// in 設定) — preloadFontsForSubtree() can only load a font that actually EXISTS somewhere this
// plugin can reach; a demo/trial font (e.g. a Fontspring "DEMO" weight) that was only ever
// installed on the original designer's machine will keep failing no matter how many times this
// is retried. Swaps any TEXT range using such a font to one this plugin HAS successfully loaded,
// so the move can proceed instead of being permanently blocked. This only ever touches the copy
// already living in Intake/Hub (Migration Pack already detached it from the untouched source
// screen) — but it does change how that copy's text visually renders, which is why it stays
// opt-in and every substitution is reported back rather than done silently.
function substituteMissingFontsInSubtree(root, failedKeys, fallbackFont, depth) {
  if (!root || (depth || 0) > 60) return;
  if (root.type === 'TEXT') {
    try {
      const segments = root.getStyledTextSegments(['fontName']);
      for (const seg of segments) {
        const f = seg.fontName;
        if (f && failedKeys.has(`${f.family}::${f.style}`)) root.setRangeFontName(seg.start, seg.end, fallbackFont);
      }
    } catch (_) { /* best effort — left as-is, still surfaces as stillMissing below */ }
  }
  if ('children' in root) for (const child of root.children) substituteMissingFontsInSubtree(child, failedKeys, fallbackFont, (depth || 0) + 1);
}

// The one call site both applyOrganization and createMigrationPack should use: preloads every
// font the subtree needs, and — only if the caller's settings opt in — substitutes anything that
// genuinely couldn't be loaded with a font this plugin guarantees is available (loadTextFont()'s
// own CJK-safe fallback chain), so the caller never has to special-case "loaded" vs "substituted"
// itself. `stillMissing` is empty whenever the move/copy can safely proceed.
async function preloadFontsWithOptionalSubstitution(root, settings, cache) {
  const failed = await preloadFontsForSubtree(root, cache);
  if (!failed.length) return { stillMissing: [], substituted: [] };
  if (!settings || !settings.autoSubstituteMissingFonts) return { stillMissing: failed, substituted: [] };
  const fallback = await loadTextFont();
  const failedKeys = new Set(failed.map((f) => `${f.family}::${f.style}`));
  substituteMissingFontsInSubtree(root, failedKeys, fallback, 0);
  return { stillMissing: [], substituted: failed.map((f) => `${f.family} ${f.style}`) };
}

async function createGuide(page) {
  await page.loadAsync();
  const section = figma.createSection();
  section.name = 'Backoffice Design Hub 使用說明';
  page.appendChild(section);
  const text = figma.createText();
  const font = await loadTextFont();
  text.fontName = font;
  text.characters = 'Backoffice Design Hub\n\n1. 將來源檔建立的 Migration Pack 貼到 06_待整理 / Intake。\n2. 執行「掃描 Intake」，確認分類、命名、family、裝置、Theme、State 與功能說明。\n3. 執行「套用整理」。\n4. 匯出 Hub 智庫供人、AI / MCP / 工程使用。\n5. 到「重用稽核」執行「來源與 Hub 對帳」，只處理錯誤與警告。\n\n原則：不刪來源、不重建 Vendor Library、不把 Light/Dark 複製成兩套元件。\n\n找一個資產怎麼找：\n圖層名稱固定是「[canonicalId] 中文 / English Name」，元件額外把說明寫進 Figma 原生 Description；完整索引以 hub-manifest.json 為機器真相來源，review-queue.md 只列待處理問題。資產多時可用「資產總覽」搜尋、依家族分組、一鍵定位。\n\n之後要補或改功能說明：重新掃描該資產所在批次的 Intake → 在整理預覽填寫 → 套用整理 → 重新匯出 Hub 智庫。';
  text.fontSize = 20;
  text.resize(980, 620);
  section.appendChild(text);
  resizeSectionIfChanged(section, 1080, 720);
  text.x = 50; text.y = 50;
}

async function scanIntake(scope) {
  let roots = [];
  if (scope === 'selection' && figma.currentPage.selection.length) roots = [...figma.currentPage.selection];
  else {
    const intake = figma.root.children.find((p) => p.name === '06_待整理 / Intake');
    if (!intake) throw new Error('找不到 06_待整理 / Intake，請先初始化 Hub。');
    await intake.loadAsync();
    roots = [...intake.children];
  }
  const items = [];
  for (const root of roots) collectOrganizable(root, items, 0);
  const enriched = items.map(classifyHubItem);
  // Catch a canonicalId that already belongs to a DIFFERENT asset already living in the Hub
  // before this batch gets applied — earlier than the canonicalId check at MD-export time,
  // and specifically useful when an Intake batch was migrated from a source page whose
  // components overlap with an earlier page's migration.
  progress('正在核對 Hub 既有的 canonicalId…', 0, 1);
  const hubIndex = await collectHubLibraryIndex(undefined, { fingerprint: false });
  annotateCanonicalConflicts(enriched, hubIndex);
  send({ type: 'intake-result', items: enriched, summary: summarizeIntake(enriched) });
}

// createMigrationPack() guarantees canonicalId is unique per Hub node at creation time (see
// resolveUniqueCanonicalIds), so a repeated canonicalId here is no longer routine RWD/theme
// variant sharing — it means something genuinely needs attention (e.g. the same page/variant
// migrated twice, or a Migration Pack built before that fix was applied).
function annotateCanonicalConflicts(items, hubIndex) {
  const byCanonical = new Map();
  for (const entry of hubIndex) {
    if (!byCanonical.has(entry.canonicalId)) byCanonical.set(entry.canonicalId, []);
    byCanonical.get(entry.canonicalId).push(entry);
  }
  for (const item of items) {
    const existing = (byCanonical.get(item.canonicalId) || []).filter((e) => e.nodeId !== item.nodeId);
    if (existing.length) {
      item.existingCanonicalConflict = {
        page: existing[0].page, nodeId: existing[0].nodeId,
        reason: `canonicalId「${item.canonicalId}」已存在於 Hub（${existing[0].page}），套用前請確認是否為重複資產`
      };
    }
  }
}

function collectOrganizable(node, output, depth) {
  if (depth > 20) return;
  if (node.type === 'PAGE') {
    if ('children' in node) for (const child of node.children) collectOrganizable(child, output, depth + 1);
    return;
  }
  const meta = readMetadata(node);
  let parentMeta = {};
  try { if (node.parent) parentMeta = readMetadata(node.parent); } catch (_) {}
  const packGroup = node.type === 'SECTION' && (/^Screens \/ (Desktop|Tablet|Mobile|States)$/.test(node.name) || node.name === 'Components');
  // Wrapper containers (the Migration Pack section itself, its Screens/Components sub-groups,
  // function groups, and previously-created Hub module/function sections) are transparent:
  // descend through them looking for the real assets, but never treat the wrapper as an item
  // to move on its own. The parent migration-pack fallback repairs packs created by v1.1.7 and
  // earlier, whose function Sections did not yet carry an explicit wrapper kind.
  const isPackChildSection = node.type === 'SECTION' && parentMeta.kind === 'migration-pack';
  const isWrapper = packGroup || isPackChildSection || ['migration-pack', 'module-section', 'function-section', 'variant-group', 'component-group'].includes(meta.kind);
  if (isWrapper) {
    if ('children' in node) for (const child of node.children) collectOrganizable(child, output, depth + 1);
    return;
  }
  const isOrganizableType = ['SECTION', 'FRAME', 'COMPONENT', 'COMPONENT_SET'].includes(node.type);
  if (meta.kind === 'screen' || meta.kind === 'component' || isOrganizableType) {
    // Once a node is recognised as an organizable asset (a screen, a component, or a plain
    // top-level container), stop descending into it — its own internal Frames/Sections are
    // implementation detail, not separate assets, and must not be pulled out individually
    // (that would violate "只搬移頂層容器，不修改內部 UI").
    output.push({ node, meta });
    return;
  }
  // Anything else (typically a plain GROUP used only for layout) is transparent too.
  if ('children' in node) for (const child of node.children) collectOrganizable(child, output, depth + 1);
}

function classifyHubItem(entry) {
  const { node, meta } = entry;
  const name = node.name || '';
  const sourceLayer = meta.sourceLayerCandidate || meta.sourceLayer || inferSourceLayer(node, name);
  const status = sourceLayer === 'deprecated' ? 'deprecated' : sourceLayer === 'candidate' || sourceLayer === 'local' ? 'candidate' : meta.status || 'approved';
  const destination = destinationFor(sourceLayer, meta.kind || (node.type.includes('COMPONENT') ? 'component' : 'screen'), name);
  const nameParts = splitDisplayName(name);
  const variableMetadata = getVariableMetadata(node);
  const inferredTheme = inferTheme(node, variableMetadata);
  const item = {
    nodeId: node.id,
    originalName: name,
    displayNameZh: meta.displayNameZh || nameParts.zh,
    displayNameEn: meta.displayNameEn || nameParts.en,
    moduleZh: meta.moduleZh || meta.displayNameZh || nameParts.zh,
    moduleEn: meta.moduleEn || meta.displayNameEn || nameParts.en,
    canonicalId: meta.canonicalId || kebabCase(nameParts.en || name),
    canonicalFamilyId: meta.canonicalFamilyId || meta.canonicalId || kebabCase(nameParts.en || name),
    functionId: meta.functionId || meta.canonicalFamilyId || meta.canonicalId || kebabCase(nameParts.en || name),
    variantKey: meta.variantKey || `${meta.viewport || inferViewport(node, meta.kind === 'component' ? 'component' : 'screen')}|${meta.theme || inferredTheme}|${meta.state || inferState(name)}`,
    aliases: meta.aliases || [name],
    functionSummary: meta.functionSummary || '',
    kind: meta.kind || (node.type.includes('COMPONENT') ? 'component' : 'screen'),
    sourceLayer,
    status,
    pageType: meta.pageType || inferPageTypeFromNode(node, []),
    viewport: meta.viewport || inferViewport(node, meta.kind === 'component' ? 'component' : 'screen'),
    viewportScope: meta.viewportScope || ((meta.viewport && meta.viewport !== 'unknown') ? 'single-device' : 'unconfirmed'),
    theme: meta.theme || inferredTheme,
    state: meta.state || inferStateFromNode(node),
    destination,
    themeStrategy: meta.themeStrategy || (variableMetadata.length ? 'variables' : 'manual'),
    themeSupport: meta.themeSupport || inferredTheme,
    role: meta.role || (meta.kind === 'screen' ? 'product-screen' : 'component'),
    confidence: meta.confidence == null ? 0.7 : Number(meta.confidence),
    evidence: Array.isArray(meta.evidence) ? meta.evidence : [],
    needsHumanReview: Boolean(meta.needsHumanReview),
    reviewStatus: meta.reviewStatus || (meta.needsHumanReview ? 'needs-review' : 'reviewed'),
    sourceRef: meta.sourceRef || null,
    legacySource: meta.legacySource || '',
    canonicalNodeId: meta.canonicalNodeId || '',
    differenceType: meta.differenceType || '',
    reviewAction: meta.reviewAction || '',
    // Known duplicates/skips are opt-out by default. They remain visible and locatable so the
    // user can inspect or deliberately restore them, but cannot silently enter the Hub again.
    selected: status !== 'deprecated' && !['duplicate', 'skip'].includes(meta.reviewAction || '') && !/^\[DUP\]\s*/i.test(name)
  };
  item.aiUsage = ['allowed', 'reference-only', 'blocked'].includes(meta.aiUsage) ? meta.aiUsage : recommendedAiUsage(item);
  return item;
}

function inferSourceLayer(node, name) {
  if (/deprecated|淘汰|legacy|舊版/i.test(name)) return 'deprecated';
  if (/candidate|候選/i.test(name)) return 'candidate';
  if (/sidebar|navigation|topbar|breadcrumb/i.test(name) && node.type.includes('COMPONENT')) return 'internal-core';
  if (/filter|search|toolbar|empty.?state|pagination/i.test(name)) return 'shared-pattern';
  return node.type.includes('COMPONENT') ? 'feature' : 'feature';
}

function destinationFor(sourceLayer, kind, name) {
  if (sourceLayer === 'internal-core') return '01_內部正式元件 / Internal Components';
  if (sourceLayer === 'shared-pattern') return '03_共用模式 / Shared Patterns';
  if (sourceLayer === 'candidate' || sourceLayer === 'local') return '07_候選 / Candidate';
  if (sourceLayer === 'deprecated') return '99_淘汰 / Deprecated';
  if (kind === 'screen' && /template|模板/i.test(name || '')) return '02_頁面模板 / Page Templates';
  return kind === 'screen' ? '05_代表畫面 / Reference Screens' : '04_功能元件 / Feature Components';
}

function recommendedAiUsage(item) {
  const sourceLayer = item && (item.sourceLayer || item.sourceLayerCandidate) || '';
  const status = item && item.status || '';
  const role = item && item.role || '';
  const action = item && item.reviewAction || '';
  if (['deprecated'].includes(sourceLayer) || ['legacy', 'deprecated'].includes(status) || ['duplicate', 'skip', 'legacy'].includes(action)) return 'blocked';
  if (sourceLayer === 'candidate' || status === 'candidate' || ['supporting-artifact', 'container', 'unknown'].includes(role)) return 'reference-only';
  return 'allowed';
}

function splitDisplayName(name) {
  // Strip the "📦 " Migration Pack marker and a leading "[canonicalId] " prefix (written by
  // applyOrganization, see node.name below) before guessing zh/en from a raw Figma name — this
  // is only ever a fallback for an asset pasted straight into Intake with no pluginData yet,
  // so it must not accidentally treat the canonicalId prefix as part of the Chinese name.
  const parts = String(name).replace(/^📦\s*/, '').replace(/^\[[^\]]*\]\s*/, '').split(/\s+\/\s+/);
  return { zh: parts[0] || name, en: parts[1] || parts[0] || name };
}

function summarizeIntake(items) {
  const byDestination = {};
  for (const item of items) byDestination[item.destination] = (byDestination[item.destination] || 0) + 1;
  return { total: items.length, byDestination };
}

// A permanent Hub page uses a bounded visual hierarchy:
//   Page -> canonical-family Section -> Theme × Device Section -> real assets.
// Module information remains in metadata and the exported MD/manifest, but there is no giant
// outer module Section on canvas. A single enclosing module grew as tall as every function it
// contained and recreated the very endless-scroll problem it was meant to solve.
function functionFamilyIdFor(item) {
  return kebabCase(item && (item.canonicalFamilyId || item.functionId || item.canonicalId || item.nodeId) || 'uncategorized');
}

function stripVariantSuffix(value) {
  let text = String(value || '').replace(/^\[[^\]]*\]\s*/, '').trim();
  const suffix = /(?:\s*[-–—_/·]\s*|\s+)(?:desktop|tablet|mobile|pc|web|app|light|dark|default|empty|loading|error|disabled|expanded|collapsed|modal[- ]?open|電腦版?|平板版?|手機版?|淺色|深色|預設|空狀態|載入中|錯誤|停用|展開|收合|彈窗開啟)$/i;
  while (suffix.test(text)) text = text.replace(suffix, '').trim();
  return text;
}

function functionSectionLabelFor(item) {
  const familyId = functionFamilyIdFor(item);
  const zh = stripVariantSuffix(item && (item.displayNameZh || item.originalName)) || familyId;
  const en = stripVariantSuffix(item && item.displayNameEn) || deriveFunctionLabel(familyId);
  const label = zh.toLocaleLowerCase() === en.toLocaleLowerCase() ? zh : `${zh} / ${en}`;
  return `[${familyId}] ${label}`;
}

function markFunctionSection(section, item) {
  const familyId = functionFamilyIdFor(item);
  // A wrapper must never retain a canonicalId accidentally written by v1.1.7 when Intake
  // mistook the whole wrapper for one product screen; otherwise MD export counts both the
  // wrapper and its real children as assets.
  for (const key of ['canonicalId', 'variantKey', 'viewport', 'theme', 'state', 'differenceType', 'canonicalNodeId', 'role', 'sourceRef', 'legacySource']) {
    try { setPluginDataIfChanged(section, key, ''); } catch (_) {}
  }
  setPluginDataIfChanged(section, 'functionFamilyId', familyId);
  writeMetadata(section, {
    schemaVersion: METADATA_SCHEMA_VERSION,
    kind: 'function-section', canonicalFamilyId: familyId, functionId: item && item.functionId || familyId,
    displayNameZh: stripVariantSuffix(item && (item.displayNameZh || item.originalName)) || familyId,
    displayNameEn: stripVariantSuffix(item && item.displayNameEn) || deriveFunctionLabel(familyId),
    moduleZh: item && item.moduleZh || '', moduleEn: item && item.moduleEn || ''
  });
  setNameIfChanged(section, functionSectionLabelFor(item));
  return section;
}

function ensureHubFunctionSection(moduleSection, item) {
  const familyId = functionFamilyIdFor(item);
  const existing = moduleSection.children.find((node) => {
    if (node.type !== 'SECTION') return false;
    let meta = {};
    try { meta = readMetadata(node); } catch (_) {}
    return node.getPluginData('functionFamilyId') === familyId ||
      (meta.kind === 'function-section' && functionFamilyIdFor(meta) === familyId);
  });
  if (existing) {
    if (existing.getPluginData('functionFamilyId') !== familyId) existing.setPluginData('functionFamilyId', familyId);
    return existing;
  }
  const section = figma.createSection();
  resizeSectionIfChanged(section, 600, 400);
  markFunctionSection(section, item);
  moduleSection.appendChild(section);
  return section;
}

function ensurePageFunctionSection(page, item) {
  const familyId = functionFamilyIdFor(item);
  const existing = findPageFunctionSection(page, familyId);
  if (existing) {
    if (existing.name !== functionSectionLabelFor(item)) existing.name = functionSectionLabelFor(item);
    return existing;
  }
  const section = figma.createSection();
  resizeSectionIfChanged(section, 600, 400);
  markFunctionSection(section, item);
  page.appendChild(section);
  return section;
}

function findPageFunctionSection(page, familyId) {
  return page.children.find((node) => {
    if (node.type !== 'SECTION') return false;
    let meta = {};
    try { meta = readMetadata(node); } catch (_) {}
    return meta.kind === 'function-section' && functionFamilyIdFor(meta) === familyId;
  });
}

async function moveWithFonts(node, target, settings, fontCache) {
  // Fast path: most already-organized Hub assets can be reparented without touching their text.
  // Walking every TEXT descendant first made a large re-layout needlessly scan the whole design
  // tree. Only pay that cost when Figma actually rejects appendChild (usually an unloaded font).
  try {
    target.appendChild(node);
    return true;
  } catch (_) { /* retry after loading the subtree's fonts below */ }
  try {
    const result = await preloadFontsWithOptionalSubstitution(node, settings || {}, fontCache);
    if (result.stillMissing.length) return false;
    target.appendChild(node);
    return true;
  } catch (_) { return false; }
}

function directTaggedAssets(section) {
  if (!section || !('children' in section)) return [];
  return section.children.filter((child) => {
    try { const meta = readMetadata(child); return meta.kind === 'screen' || meta.kind === 'component'; } catch (_) { return false; }
  });
}

function isLegacyPackedFunctionWrapper(node) {
  if (!node || node.type !== 'SECTION') return false;
  let meta = {};
  try { meta = readMetadata(node); } catch (_) {}
  if (meta.kind === 'function-section') return true;
  return directTaggedAssets(node).length > 0;
}

// Removes only generated wrapper Sections that are completely empty after their real assets
// were moved out of Intake. Any wrapper that still contains an unselected/needs-review asset is
// kept. This is safe cleanup of empty packaging, not deletion of design content.
function pruneEmptyGeneratedWrappers(root) {
  let removed = 0;
  const visit = (node, parentKind) => {
    if (!node || !('children' in node)) return;
    let meta = {};
    try { meta = readMetadata(node); } catch (_) {}
    // A tagged screen/component is a leaf as far as the Hub index is concerned. Its internal
    // design tree can contain thousands of Frames/Sections; descending into all of those just
    // to find generated wrappers caused large files to freeze or hit Figma's plugin timeout.
    // We only inspect the asset node itself (to remove an actually empty SECTION), never its UI.
    const isAsset = meta.kind === 'screen' || meta.kind === 'component';
    if (!isAsset) {
      // Generated wrappers are Sections. Skipping non-SECTION children here is both safe and the
      // key performance bound: cleanup cost now scales with Hub groups, not every layer in every
      // product screen.
      for (const child of [...node.children]) {
        if (child.type === 'SECTION') visit(child, meta.kind || parentKind || '');
      }
    }
    if (node.type !== 'SECTION' || node.children.length) return;
    // `orphanLegacyAsset` is the double-empty-box visible after v1.1.8 repaired a wrapper whose
    // real children had already been moved elsewhere: the old wrapper had been written as a
    // screen, but unlike a genuine cloned asset it has no sourceRef/legacySource evidence.
    const orphanLegacyAsset = (meta.kind === 'screen' || meta.kind === 'component') && !meta.sourceRef && !meta.legacySource;
    // A SECTION recorded as a screen/component but containing literally no nodes cannot provide
    // a visual or reusable asset in the Hub. The source design is untouched; only its empty Hub
    // copy is removed. This matches the same nodes whose thumbnail export says "no visible layers".
    const emptyIndexedSection = (meta.kind === 'screen' || meta.kind === 'component') && node.type === 'SECTION';
    const generatedWrapper = ['migration-pack', 'module-section', 'function-section', 'variant-group', 'component-group'].includes(meta.kind) || parentKind === 'migration-pack' || orphanLegacyAsset || emptyIndexedSection;
    if (!generatedWrapper || typeof node.remove !== 'function') return;
    try { node.remove(); removed += 1; } catch (_) {}
  };
  for (const child of [...(root && root.children || [])]) visit(child, '');
  return removed;
}

const THEME_ORDER = ['light', 'dark', 'adaptive', 'unknown'];
function themeBucket(theme) {
  const value = String(theme || 'unknown').toLowerCase();
  if (value === 'light' || value === 'dark') return value;
  if (value === 'both' || value === 'variables' || value === 'adaptive') return 'adaptive';
  return 'unknown';
}
function themeRank(theme) {
  const index = THEME_ORDER.indexOf(themeBucket(theme));
  return index === -1 ? THEME_ORDER.length : index;
}
function viewportBucket(viewport) {
  const value = String(viewport || 'unknown').toLowerCase();
  return VIEWPORT_ORDER.includes(value) ? value : 'unknown';
}
function variantGroupKey(viewport, theme) {
  return `${viewportBucket(viewport)}|${themeBucket(theme)}`;
}
function variantGroupLabel(viewport, theme) {
  const device = { desktop: 'Desktop / 電腦', tablet: 'Tablet / 平板', mobile: 'Mobile / 手機', unknown: 'Device Unknown / 裝置待確認' }[viewportBucket(viewport)];
  const mode = { light: 'Light / 淺色', dark: 'Dark / 深色', adaptive: 'Adaptive / 自適應', unknown: 'Theme Unknown / 主題待確認' }[themeBucket(theme)];
  return `${mode} · ${device}`;
}
function markVariantGroup(section, viewport, theme) {
  const key = variantGroupKey(viewport, theme);
  for (const pluginKey of ['canonicalId', 'canonicalFamilyId', 'functionId', 'variantKey', 'state', 'sourceRef', 'legacySource']) {
    try { setPluginDataIfChanged(section, pluginKey, ''); } catch (_) {}
  }
  setPluginDataIfChanged(section, 'variantGroupKey', key);
  writeMetadata(section, { schemaVersion: METADATA_SCHEMA_VERSION, kind: 'variant-group', viewport: viewportBucket(viewport), theme: themeBucket(theme) });
  setNameIfChanged(section, variantGroupLabel(viewport, theme));
  return section;
}
function familyAssets(section) {
  const assets = [];
  for (const child of [...(section.children || [])]) {
    let meta = {};
    try { meta = readMetadata(child); } catch (_) {}
    if (meta.kind === 'screen' || meta.kind === 'component') assets.push(child);
    else if (meta.kind === 'variant-group' && 'children' in child) {
      for (const asset of child.children) {
        try {
          const assetMeta = readMetadata(asset);
          if (assetMeta.kind === 'screen' || assetMeta.kind === 'component') assets.push(asset);
        } catch (_) {}
      }
    }
  }
  return assets;
}
function ensureVariantGroup(functionSection, viewport, theme) {
  const key = variantGroupKey(viewport, theme);
  const existing = functionSection.children.find((child) => {
    if (child.type !== 'SECTION') return false;
    try { return readMetadata(child).kind === 'variant-group' && child.getPluginData('variantGroupKey') === key; } catch (_) { return false; }
  });
  if (existing) return markVariantGroup(existing, viewport, theme);
  const group = figma.createSection();
  resizeSectionIfChanged(group, 360, 260);
  markVariantGroup(group, viewport, theme);
  functionSection.appendChild(group);
  return group;
}

// The permanent index uses a fixed matrix so the reader always knows where to look:
// columns = Desktop, Tablet, Mobile, Unknown; rows = Light, Dark, Adaptive, Unknown.
// Each non-empty matrix cell is a real child Section holding that device/theme's States.
async function layoutPermanentFunctionSection(section, screenGap, settings, fontCache) {
  try {
    const sectionMeta = readMetadata(section);
    setNameIfChanged(section, functionSectionLabelFor({ nodeId: section.id, originalName: section.name, ...sectionMeta }));
  } catch (_) {}
  const assets = familyAssets(section);
  const assetMetadata = new Map();
  for (const asset of assets) {
    try { assetMetadata.set(asset, readMetadata(asset)); } catch (_) { assetMetadata.set(asset, {}); }
  }
  // Full product screens benefit from a stable, reserved Desktop → Tablet → Mobile matrix.
  // Atomic components usually have viewport/theme=unknown and can be only a few pixels wide;
  // reserving all three screen-sized device columns for them creates several thousand pixels
  // of empty space. Component-only families therefore use the same semantic grouping but a
  // compact, content-sized matrix containing only columns/rows that actually exist.
  const compactComponentFamily = assets.length > 0 && assets.every((asset) => assetMetadata.get(asset).kind === 'component');
  const groups = new Map();
  for (const asset of assets) {
    const meta = assetMetadata.get(asset) || {};
    const key = variantGroupKey(meta.viewport, meta.theme);
    let group = groups.get(key);
    if (!group) {
      group = ensureVariantGroup(section, meta.viewport, meta.theme);
      groups.set(key, group);
    }
    if (asset.parent !== group) await moveWithFonts(asset, group, settings || {}, fontCache || new Map());
  }
  pruneEmptyGeneratedWrappers(section);

  const gap = Math.min(numberSetting(screenGap, 160), 120);
  const orderedGroups = [...section.children].filter((child) => {
    try { return child.type === 'SECTION' && readMetadata(child).kind === 'variant-group'; } catch (_) { return false; }
  });
  for (const group of orderedGroups) {
    const children = [...group.children].sort((a, b) => {
      let am = {}; let bm = {};
      try { am = readMetadata(a); } catch (_) {}
      try { bm = readMetadata(b); } catch (_) {}
      return stateRank(am.state) - stateRank(bm.state) || a.name.localeCompare(b.name);
    });
    const innerPadding = compactComponentFamily ? 28 : 40;
    const innerGap = compactComponentFamily ? Math.max(40, Math.min(gap, 72)) : gap;
    const size = arrangeGrid(children, {
      gapX: innerGap, gapY: innerGap, padding: innerPadding,
      maxPerRow: compactComponentFamily ? 6 : 4,
      useVisualBounds: true
    });
    try {
      resizeSectionIfChanged(group, 
        Math.max(compactComponentFamily ? 240 : 360, size.width),
        Math.max(compactComponentFamily ? 180 : 240, size.height)
      );
    } catch (_) {}
  }

  const allViewports = ['desktop', 'tablet', 'mobile', 'unknown'];
  const allThemes = ['light', 'dark', 'adaptive', 'unknown'];
  const populatedViewports = new Set();
  const populatedThemes = new Set();
  for (const group of orderedGroups) {
    let meta = {};
    try { meta = readMetadata(group); } catch (_) {}
    populatedViewports.add(viewportBucket(meta.viewport));
    populatedThemes.add(themeBucket(meta.theme));
  }
  const viewports = compactComponentFamily
    ? allViewports.filter((value) => populatedViewports.has(value))
    : allViewports;
  const themes = compactComponentFamily
    ? allThemes.filter((value) => populatedThemes.has(value))
    : allThemes;
  // Reserve stable device slots even when one function lacks a variant. Tablet therefore stays
  // in the second column and Mobile in the third instead of sliding left/right per family.
  const minimumColumnWidths = compactComponentFamily
    ? { desktop: 240, tablet: 240, mobile: 240, unknown: 240 }
    : { desktop: 1520, tablet: 848, mobile: 470, unknown: 520 };
  const columnWidths = new Map(viewports.map((value) => [value, minimumColumnWidths[value]]));
  const rowHeights = new Map(themes.map((value) => [value, 0]));
  for (const group of orderedGroups) {
    let meta = {};
    try { meta = readMetadata(group); } catch (_) {}
    const viewport = viewportBucket(meta.viewport);
    const theme = themeBucket(meta.theme);
    columnWidths.set(viewport, Math.max(columnWidths.get(viewport) || 0, Number(group.width) || 360));
    rowHeights.set(theme, Math.max(rowHeights.get(theme) || 0, Number(group.height) || 240));
  }
  const padding = compactComponentFamily ? 40 : 56;
  const columnGap = compactComponentFamily ? Math.max(72, Math.min(gap, 96)) : Math.max(120, gap);
  const rowGap = compactComponentFamily ? Math.max(88, Math.min(gap, 110)) : Math.max(150, gap);
  const xByViewport = new Map();
  const yByTheme = new Map();
  const hasUnknownViewport = populatedViewports.has('unknown');
  let x = padding;
  for (const viewport of viewports) {
    xByViewport.set(viewport, x);
    // Screen families reserve known device slots for cross-family consistency. Component
    // families contain only populated columns, so even an unknown-only atom begins at the
    // left padding instead of after three enormous blank screen columns.
    if (compactComponentFamily || viewport !== 'unknown' || hasUnknownViewport) x += columnWidths.get(viewport) + columnGap;
  }
  let y = padding;
  for (const theme of themes) {
    yByTheme.set(theme, y);
    if (rowHeights.get(theme)) y += rowHeights.get(theme) + rowGap;
  }
  let maxRight = padding;
  let maxBottom = padding;
  for (const group of orderedGroups) {
    let meta = {};
    try { meta = readMetadata(group); } catch (_) {}
    moveIfChanged(group, xByViewport.get(viewportBucket(meta.viewport)), yByTheme.get(themeBucket(meta.theme)));
    maxRight = Math.max(maxRight, group.x + (Number(group.width) || 360));
    maxBottom = Math.max(maxBottom, group.y + (Number(group.height) || 240));
  }
  try {
    resizeSectionIfChanged(section, 
      Math.max(compactComponentFamily ? 320 : 520, maxRight + padding),
      Math.max(compactComponentFamily ? 260 : 360, maxBottom + padding)
    );
  } catch (_) {}
}

async function organizeHubModuleSection(moduleSection, gaps, settings, fontCache) {
  const children = [...moduleSection.children];
  for (const child of children) {
    let meta = {};
    try { meta = readMetadata(child); } catch (_) {}
    if (meta.kind === 'function-section' || meta.kind === 'component-group') continue;
    if (meta.kind !== 'screen' && meta.kind !== 'component') continue;
    const target = ensureHubFunctionSection(moduleSection, { nodeId: child.id, originalName: child.name, ...meta });
    if (child.parent === target) continue;
    try {
      const fontResult = await preloadFontsWithOptionalSubstitution(child, settings || {}, fontCache);
      if (fontResult.stillMissing.length) continue;
      target.appendChild(child);
    } catch (_) { /* leave this one asset directly in the module; the outer grid still keeps it reachable */ }
  }
  const direct = [...moduleSection.children];
  for (const child of direct) {
    let meta = {};
    try { meta = readMetadata(child); } catch (_) {}
    if (child.type === 'SECTION' && (meta.kind === 'function-section' || meta.kind === 'component-group')) {
      await layoutPermanentFunctionSection(child, gaps.screen, settings, fontCache);
    }
  }
  arrangeSectionsByLayoutMode(moduleSection, direct.filter(isTopLevelMovable), {
    layoutMode: gaps.mode,
    sectionGapX: gaps.section,
    sectionGapY: gaps.row,
    gridMaxPerRow: gaps.gridMaxPerRow,
    gridMaxRowWidth: gaps.gridMaxRowWidth
  }, { padding: 80 });
}

// Repairs the exact bad structure produced when an older plugin treated a Migration Pack's
// function wrapper as a product screen. It also adopts legitimate top-level SECTION assets
// created by the older `node.type === SECTION ? page : module` special case. This runs only on
// final asset pages, never Intake, and only changes wrapper hierarchy/coordinates.
async function adoptLegacyTopLevelAssets(page, gaps, settings, fontCache) {
  let repaired = 0;
  const topLevel = [...page.children];
  for (const node of topLevel) {
    let meta = {};
    try { meta = readMetadata(node); } catch (_) {}
    if (meta.kind !== 'screen' && meta.kind !== 'component') continue;
    const nestedAssets = directTaggedAssets(node);
    const sourceMeta = nestedAssets.length ? readMetadata(nestedAssets[0]) : meta;
    const item = { nodeId: node.id, originalName: node.name, ...sourceMeta };
    const moduleSection = ensureBilingualSection(page, item.moduleZh || item.displayNameZh, item.moduleEn || item.displayNameEn);
    try {
      const fontResult = await preloadFontsWithOptionalSubstitution(node, settings || {}, fontCache);
      if (fontResult.stillMissing.length) continue;
      if (nestedAssets.length && isLegacyPackedFunctionWrapper(node)) {
        markFunctionSection(node, item);
        moduleSection.appendChild(node);
      } else {
        ensureHubFunctionSection(moduleSection, item).appendChild(node);
      }
      repaired += 1;
    } catch (_) { /* leave it at top level rather than risking data loss */ }
  }
  return repaired;
}

// Converts v1.1.8's nested Page -> module -> function hierarchy into a flatter permanent
// canvas: Page -> function -> Theme × Device group. Module labels remain in metadata and MD,
// so classification is not lost, but no single gray module box can grow to tens of thousands
// of pixels and trap every later function beneath it.
async function flattenHubPageToFunctions(page, gaps, settings, fontCache) {
  let changed = pruneEmptyGeneratedWrappers(page);
  const initial = [...page.children];
  for (const moduleSection of initial) {
    let moduleMeta = {};
    try { moduleMeta = readMetadata(moduleSection); } catch (_) {}
    if (moduleSection.type !== 'SECTION' || moduleMeta.kind !== 'module-section') continue;
    for (const child of [...moduleSection.children]) {
      let childMeta = {};
      try { childMeta = readMetadata(child); } catch (_) {}
      if (childMeta.kind === 'function-section') {
        if (await moveWithFonts(child, page, settings, fontCache)) changed += 1;
      } else if (childMeta.kind === 'component-group') {
        for (const asset of [...child.children]) {
          let assetMeta = {};
          try { assetMeta = readMetadata(asset); } catch (_) {}
          if (assetMeta.kind !== 'screen' && assetMeta.kind !== 'component') continue;
          const target = ensurePageFunctionSection(page, { nodeId: asset.id, originalName: asset.name, ...assetMeta });
          if (await moveWithFonts(asset, target, settings, fontCache)) changed += 1;
        }
      } else if (childMeta.kind === 'screen' || childMeta.kind === 'component') {
        const nested = directTaggedAssets(child);
        if (nested.length && isLegacyPackedFunctionWrapper(child)) {
          const item = { nodeId: child.id, originalName: child.name, ...readMetadata(nested[0]) };
          markFunctionSection(child, item);
          if (await moveWithFonts(child, page, settings, fontCache)) changed += 1;
        } else {
          const target = ensurePageFunctionSection(page, { nodeId: child.id, originalName: child.name, ...childMeta });
          if (await moveWithFonts(child, target, settings, fontCache)) changed += 1;
        }
      }
    }
  }

  // Repair any old top-level asset/wrapper left by v1.1.7 before module Sections existed.
  for (const node of [...page.children]) {
    let meta = {};
    try { meta = readMetadata(node); } catch (_) {}
    if (meta.kind !== 'screen' && meta.kind !== 'component') continue;
    const nested = directTaggedAssets(node);
    if (nested.length && isLegacyPackedFunctionWrapper(node)) {
      markFunctionSection(node, { nodeId: node.id, originalName: node.name, ...readMetadata(nested[0]) });
      changed += 1;
    } else {
      const target = ensurePageFunctionSection(page, { nodeId: node.id, originalName: node.name, ...meta });
      if (await moveWithFonts(node, target, settings, fontCache)) changed += 1;
    }
  }

  // Merge duplicate wrappers for the same family, which can exist when new data was added
  // before an older nested module structure had been flattened.
  const byFamily = new Map();
  for (const section of [...page.children]) {
    let meta = {};
    try { meta = readMetadata(section); } catch (_) {}
    if (section.type !== 'SECTION' || meta.kind !== 'function-section') continue;
    const familyId = functionFamilyIdFor(meta);
    if (!byFamily.has(familyId)) { byFamily.set(familyId, section); continue; }
    const keeper = byFamily.get(familyId);
    for (const asset of [...section.children]) {
      if (await moveWithFonts(asset, keeper, settings, fontCache)) changed += 1;
    }
  }
  changed += pruneEmptyGeneratedWrappers(page);
  const functions = [];
  for (const section of page.children) {
    let meta = {};
    try { meta = readMetadata(section); } catch (_) {}
    if (section.type === 'SECTION' && meta.kind === 'function-section') functions.push(section);
  }
  let completed = 0;
  for (const section of functions) {
    await layoutPermanentFunctionSection(section, gaps.screen, settings, fontCache);
    completed += 1;
    if (completed % 4 === 0) {
      progress(`正在整理 ${page.name} 的功能分組…`, completed, functions.length);
      await cooperativeYield();
    }
  }
  return changed;
}

function validateOrganizationItems(items) {
  const errors = [];
  const conflicts = [];
  const selected = (items || []).map((item, index) => ({ ...item, __index: index })).filter((x) => x.selected);
  const ids = new Map();
  const tuples = new Map();
  for (const item of selected) {
    if (!item.canonicalId) errors.push(`${item.originalName || item.nodeId} 缺少 canonicalId。`);
    else if (kebabCase(item.canonicalId) !== item.canonicalId) errors.push(`${item.canonicalId} 不是標準 kebab-case；請先修正再套用。`);
    if (item.existingCanonicalConflict) errors.push(`${item.canonicalId} 已存在於 ${item.existingCanonicalConflict.page}；請先改成唯一 id，或取消勾選重複項。`);
    if (item.canonicalId) {
      if (ids.has(item.canonicalId)) errors.push(`本批有兩筆共用 canonicalId「${item.canonicalId}」：${ids.get(item.canonicalId)}、${item.nodeId}。`);
      else ids.set(item.canonicalId, item.nodeId);
    }
    const tuple = `${item.kind || 'unknown'}|${item.canonicalFamilyId || item.canonicalId || ''}|${item.viewport || 'unknown'}|${item.theme || 'unknown'}|${item.state || 'default'}`;
    if (!/\|unknown(?:\||$)/.test(tuple)) {
      if (!tuples.has(tuple)) tuples.set(tuple, []);
      tuples.get(tuple).push({
        index: item.__index,
        nodeId: item.nodeId,
        name: item.originalName || item.displayNameZh || item.canonicalId || item.nodeId,
        safeDuplicate: isMarkedDuplicateItemData(item)
      });
    }
  }
  // One concise error per conflicting tuple. The earlier implementation emitted the same
  // sentence once for every item after the first, producing an unreadable wall of repeated
  // errors and still not saying which rows needed editing.
  for (const [tuple, rows] of tuples) {
    if (rows.length < 2) continue;
    errors.push(`本批同一家族的 variant 組合重複：${tuple}（${rows.map((row) => `${row.name} [${row.nodeId}]`).join('、')}）。請為不同操作情境保留各自的 State；內容相同的項目請取消勾選。`);
    conflicts.push({ type: 'variant-tuple', tuple, rows });
  }
  return { valid: errors.length === 0, errors, conflicts };
}

function isMarkedDuplicateItemData(item) {
  return Boolean(item) && (/^\[DUP\]\s*/i.test(String(item.originalName || item.name || '')) || item.reviewAction === 'duplicate');
}

function isMarkedDuplicateIntakeItem(node) {
  if (!node) return false;
  let meta = {};
  try { meta = readMetadata(node); } catch (_) {}
  return isMarkedDuplicateItemData({ originalName: node.name || '', reviewAction: meta.reviewAction || '' });
}

// Destructive by design, but intentionally narrow: only explicit [DUP] nodes or nodes whose
// original GPT action was `duplicate`, and only while they still live in Intake. No arbitrary
// node id can be deleted through this message.
async function deleteIntakeNodes(nodeIds) {
  const uniqueIds = [...new Set((nodeIds || []).filter(Boolean))];
  const deleted = [];
  const skipped = [];
  for (const nodeId of uniqueIds) {
    const node = await figma.getNodeByIdAsync(nodeId);
    if (!node) { skipped.push({ nodeId, reason: '節點已不存在' }); continue; }
    const page = ownerPage(node);
    if (!page || page.name !== '06_待整理 / Intake') { skipped.push({ nodeId, name: node.name || '', reason: '只允許刪除仍位於 Intake 的節點' }); continue; }
    if (!isMarkedDuplicateIntakeItem(node)) { skipped.push({ nodeId, name: node.name || '', reason: '未標記 [DUP]，且原始 Review 不是 duplicate' }); continue; }
    const name = node.name || '';
    try { node.remove(); deleted.push({ nodeId, name }); }
    catch (error) { skipped.push({ nodeId, name, reason: friendlyError(error) }); }
  }
  const intakePage = figma.root.children.find((page) => page.name === '06_待整理 / Intake');
  const wrappersRemoved = intakePage ? pruneEmptyGeneratedWrappers(intakePage) : 0;
  if (deleted.length || wrappersRemoved) invalidateAssetRecordCache();
  figma.notify(`已刪除 ${deleted.length} 個明確標記的 Intake 副本${skipped.length ? `；略過 ${skipped.length} 個不符合安全條件的節點` : ''}。`, { timeout: 5000, error: !deleted.length && Boolean(skipped.length) });
  send({ type: 'intake-nodes-deleted', deleted, skipped, wrappersRemoved });
}

async function applyOrganization(items, settings) {
  const preflight = validateOrganizationItems(items);
  if (!preflight.valid) throw new Error(`套用前驗證未通過：${preflight.errors.join('；')}`);
  const gaps = {
    screen: numberSetting(settings.screenGap, 160), row: numberSetting(settings.rowGap, 240),
    section: numberSetting(settings.sectionGap, 400), column: numberSetting(settings.columnGap, 220),
    // 'grid' (default): permanent function-family Sections are balanced across both axes.
    mode: normalizeLayoutMode(settings.layoutMode, 'grid'),
    gridMaxPerRow: settings.gridMaxPerRow, gridMaxRowWidth: settings.gridMaxRowWidth
  };
  const pages = new Map(figma.root.children.map((p) => [p.name, p]));
  resetWriteStats();
  let moved = 0;
  let unchangedPlacement = 0;
  const skipped = [];
  const substituted = [];
  const touched = new Set();
  const touchedSectionsByPage = new Map();
  let lastPlacedSection = null;
  // Shared across the whole batch — see preloadFontsForSubtree's own comment. Without this, a
  // font missing from this machine gets re-attempted (and re-fails) for every single item in
  // the batch that happens to use it, which is what made a large 套用整理 batch feel stuck.
  const fontCache = new Map();
  const selectedItems = items.filter((x) => x.selected);
  const totalItems = selectedItems.length;
  let doneItems = 0;
  for (const item of selectedItems) {
    // One item's node can be gone by the time we get to it — already deleted in Figma,
    // reused from a stale "掃描 Intake" result after an earlier "套用整理" already moved it,
    // or removed by a concurrent editor on a shared file. Report and move on instead of
    // throwing a raw Figma error that aborts every remaining item in the batch.
    try {
      const node = await figma.getNodeByIdAsync(item.nodeId);
      const page = pages.get(item.destination);
      if (!node) { skipped.push({ nodeId: item.nodeId, name: item.originalName || item.displayNameZh || '', reason: '節點已不存在（可能已被搬移或刪除，或整理清單已過期）' }); continue; }
      if (!page || !('appendChild' in page)) { skipped.push({ nodeId: item.nodeId, name: item.originalName || item.displayNameZh || '', reason: `目的 Page「${item.destination}」不存在` }); continue; }
      if (!isTopLevelMovable(node)) { skipped.push({ nodeId: item.nodeId, name: item.originalName || item.displayNameZh || '', reason: `節點類型 ${node.type} 不可搬移` }); continue; }
      await page.loadAsync();
      // Must happen before any mutation below, and before appendChild — see
      // preloadFontsWithOptionalSubstitution's own comment. A font genuinely not installed on
      // this machine (e.g. a demo/trial font only ever present on the original designer's
      // computer) can never be loaded no matter how many times this is retried; report it as a
      // clear, actionable skip reason up front rather than letting Figma's own cryptic
      // "unloaded font" appendChild error surface instead.
      const fontResult = await preloadFontsWithOptionalSubstitution(node, settings, fontCache);
      if (fontResult.stillMissing.length) {
        const names = fontResult.stillMissing.map((f) => `${f.family} ${f.style}`).join('、');
        skipped.push({ nodeId: item.nodeId, name: item.originalName || item.displayNameZh || '', reason: `使用了這台電腦目前沒有安裝的字型（${names}），無法搬移。可在「設定」開啟「找不到字型時自動代換」讓插件改用系統字型完成搬移，或先在這台電腦安裝該字型後重新整理。` });
        continue;
      }
      if (fontResult.substituted.length) substituted.push({ nodeId: item.nodeId, name: item.displayNameZh || item.originalName || '', fonts: fontResult.substituted });
      // canonicalId prefix makes the Hub node's own layer name self-describing to anything
      // that only reads Figma structure (Figma MCP's get_metadata/get_design_context, Dev
      // Mode, another designer's layer panel) without needing this plugin's pluginData or the
      // exported MD 智庫 open — it is the ONE Figma-native channel that always applies to both
      // screens and components (unlike `.description`, which only exists on components).
      setNameIfChanged(node, `[${item.canonicalId}] ${item.displayNameZh} / ${item.displayNameEn}`);
      writeMetadata(node, {
        schemaVersion: METADATA_SCHEMA_VERSION,
        kind: item.kind, role: item.role || (item.kind === 'screen' ? 'product-screen' : 'component'), canonicalId: item.canonicalId, canonicalFamilyId: item.canonicalFamilyId || item.canonicalId,
        functionId: item.functionId || item.canonicalFamilyId || item.canonicalId,
        variantKey: `${item.viewport || 'unknown'}|${item.theme || 'unknown'}|${item.state || 'default'}`,
        displayNameZh: item.displayNameZh,
        displayNameEn: item.displayNameEn, moduleZh: item.moduleZh || item.displayNameZh, moduleEn: item.moduleEn || item.displayNameEn,
        sourceLayer: item.sourceLayer, status: item.status,
        aiUsage: ['allowed', 'reference-only', 'blocked'].includes(item.aiUsage) ? item.aiUsage : recommendedAiUsage(item),
        aliases: item.aliases || [], pageType: item.pageType, viewport: item.viewport,
        viewportScope: item.viewportScope || (item.viewport && item.viewport !== 'unknown' ? 'single-device' : 'unconfirmed'), state: item.state,
        theme: item.theme || item.themeSupport || 'unknown',
        sourceRef: item.sourceRef || null, legacySource: item.legacySource || '',
        canonicalNodeId: item.canonicalNodeId || '', differenceType: item.differenceType || '',
        reviewAction: item.reviewAction || '',
        functionSummary: item.functionSummary || '',
        themeStrategy: item.themeStrategy, themeSupport: item.themeSupport,
        confidence: item.confidence == null ? 0.7 : item.confidence,
        evidence: item.evidence || [], needsHumanReview: Boolean(item.needsHumanReview),
        reviewStatus: item.needsHumanReview || Number(item.confidence) < 0.7 ? 'needs-review' : 'reviewed',
        variantPropertyRecommendations: ['State', 'Size', 'Type', 'Layout', 'Theme', 'Density', 'Orientation', 'Emphasis'],
        variantValueRecommendations: ['default', 'hover', 'focus', 'active', 'selected', 'disabled', 'loading', 'error', 'empty', 'expanded', 'collapsed', 'light', 'dark', 'sm', 'md', 'lg']
      });
      // Native `.description` only exists on COMPONENT/COMPONENT_SET — writing it there gives
      // any tool inspecting the component directly (Dev Mode, Assets panel, Figma MCP reading
      // component metadata) the function/definition text without going through pluginData.
      if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
        try { setDescriptionIfChanged(node, buildComponentDescription(item)); } catch (_) { /* some component contexts (e.g. inside a remote library) may reject writes — non-fatal */ }
      }
      const target = ensurePageFunctionSection(page, item);
      lastPlacedSection = target;
      // v1.4.0：已經在目標 Family Section 裡就不重新 appendChild（會改變順序＝寫入），
      // 也不把這個 Section 列入增量排版，重複套用同一份 Review 時寫入數為 0。
      // 增量排版會把節點再放進 Family Section 內的「裝置 × Theme」子 Section，所以要看祖先而非直接父層。
      let insideTarget = false;
      for (let p = node.parent; p && p.type !== 'PAGE' && p.type !== 'DOCUMENT'; p = p.parent) { if (p === target) { insideTarget = true; break; } }
      if (!insideTarget) {
        target.appendChild(node);
        noteNodeWrite(node, true);
        touched.add(page);
        if (!touchedSectionsByPage.has(page)) touchedSectionsByPage.set(page, new Set());
        touchedSectionsByPage.get(page).add(target);
        moved += 1;
      } else {
        unchangedPlacement += 1;
      }
    } catch (error) {
      skipped.push({ nodeId: item.nodeId, name: item.originalName || item.displayNameZh || '', reason: friendlyError(error) });
    } finally {
      // Runs after every iteration regardless of which `continue`/branch above was hit, so a
      // large batch always gets steady feedback instead of the footer sitting on 就緒 the
      // whole time it's working.
      doneItems += 1;
      progress('正在套用整理…', doneItems, totalItems);
    }
  }
  // Incremental by default: only the families receiving nodes in this batch are regrouped and
  // positioned. Full legacy repair/full-page layout remain explicit user actions through the
  // existing 「重新排版目前／所有 Hub Page」 buttons.
  for (const page of touched) {
    await layoutTouchedFunctionSections(page, [...(touchedSectionsByPage.get(page) || [])], gaps, settings, fontCache);
    await cooperativeYield();
  }
  const intakePage = pages.get('06_待整理 / Intake');
  // v1.1.44：06 頁沒被載入過時直接讀 children 會丟錯（例如從 07_候選 用「掃描目前選取」整理）。
  let wrappersRemoved = 0;
  if (intakePage) { try { await intakePage.loadAsync(); wrappersRemoved = pruneEmptyGeneratedWrappers(intakePage); } catch (_) { wrappersRemoved = 0; } }
  const skipNote = skipped.length ? `；另有 ${skipped.length} 個項目因節點已不存在或無法搬移而略過，請重新「掃描 Intake」確認` : '';
  const substituteNote = substituted.length ? `；${substituted.length} 個項目因原本使用的字型未安裝而自動代換成系統字型` : '';
  const wrapperNote = wrappersRemoved ? `；清理 ${wrappersRemoved} 個已空的 Pack 外框` : '';
  let directory = null;
  let directoryWarning = '';
  let directoryDeferred = false;
  const knownAssetCount = assetRecordCache && Array.isArray(assetRecordCache.records) ? assetRecordCache.records.length : null;
  invalidateAssetRecordCache();
  // Directory updates are incremental in v1.1.27. Only a known small batch may update the
  // current Page snapshot inline; large or unknown files defer to the manual current-Page action.
  const directoryRequested = settings.autoUpdateDirectoryAfterApply === true;
  const directorySafeNow = directoryRequested && moved <= 10 && knownAssetCount !== null && knownAssetCount <= 250;
  if (directorySafeNow) {
    try { directory = await updateFileDirectoryIndex({ notifyUi: false, forceRefresh: true }); }
    catch (error) { directoryWarning = friendlyError(error); }
  } else if (moved > 0) {
    directoryDeferred = true;
  }
  const ws = writeStatsSummary();
  figma.notify(`整理完成，已移動 ${moved} 個頂層節點（${ws.text}）${skipNote}${substituteNote}${wrapperNote}${directory ? '；已增量更新目前 Page 的功能目錄' : ''}${directoryDeferred ? '；已略過功能地圖更新，請稍後在目前 Page 執行增量更新' : ''}${directoryWarning ? '；功能目錄更新失敗，可稍後手動重試' : ''}。`, (skipped.length || substituted.length || directoryWarning || directoryDeferred) ? { timeout: 7000, error: moved === 0 } : undefined);
  if (lastPlacedSection) {
    try {
      const owner = ownerPage(lastPlacedSection);
      if (owner && owner !== figma.currentPage) await figma.setCurrentPageAsync(owner);
      figma.currentPage.selection = [lastPlacedSection];
      figma.viewport.scrollAndZoomIntoView([lastPlacedSection]);
    } catch (_) {}
  }
  send({ type: 'organization-applied', moved, unchangedPlacement, written: ws.written, unchanged: ws.skipped, writeSummary: ws.text, skipped, substituted, wrappersRemoved, directory, directoryWarning, directoryDeferred, incremental: true, touchedFamilies: [...touchedSectionsByPage.values()].reduce((sum, set) => sum + set.size, 0) });
}

// Pages that make sense to re-layout: everything applyOrganization can ever place something
// into (HUB_ASSET_PAGE_NAMES), plus Intake itself (items can sit there a while before being
// organized) — but never 00_說明 / Guide, whose content is fixed instructional material, not
// migrated assets.
const RELAYOUTABLE_PAGE_NAMES = new Set(HUB_PAGES.filter(([, role]) => role !== 'guide').map(([name]) => name));

// Re-applies the current layout settings (in particular settings.layoutMode — see
// arrangeSectionsByLayoutMode's own comment) to whatever is ALREADY sitting in the Hub, without
// moving anything between pages or touching any grouping/metadata. This is what lets someone who
// organized a batch back when the Hub page only ever grew straight down (or, after 1.0.19, right
// forever) switch it over to a newer layout retroactively, instead of that fix only applying to
// future batches. layoutMode 'original' means exactly what it says here — do nothing, since this
// function's whole job is repositioning already-organized content.
async function relayoutHub(scope, settings) {
  const mode = normalizeLayoutMode(settings.layoutMode, 'grid');
  const gaps = {
    screen: numberSetting(settings.screenGap, 160), row: numberSetting(settings.rowGap, 240),
    section: numberSetting(settings.sectionGap, 400), column: numberSetting(settings.columnGap, 220),
    mode, gridMaxPerRow: settings.gridMaxPerRow, gridMaxRowWidth: settings.gridMaxRowWidth
  };
  const targetPages = scope === 'all'
    ? figma.root.children.filter((p) => p.name === '06_待整理 / Intake' || isHubAssetPageName(p.name))
    : [figma.currentPage];
  let pagesTouched = 0;
  let sectionsTouched = 0;
  let legacyRepaired = 0;
  const pageErrors = [];
  const fontCache = new Map();
  let pageIndex = 0;
  for (const page of targetPages) {
    pageIndex += 1;
    progress(`正在重新排版 ${page.name}…`, pageIndex - 1, targetPages.length);
    try { await page.loadAsync(); } catch (_) { continue; }
    try {
      if (mode !== 'original') {
        if (page.name === '06_待整理 / Intake') {
          legacyRepaired += pruneEmptyGeneratedWrappers(page);
        } else if (isHubAssetPageName(page.name)) {
          legacyRepaired += await flattenHubPageToFunctions(page, gaps, settings, fontCache);
          sectionsTouched += page.children.filter((node) => {
            try { return node.type === 'SECTION' && readMetadata(node).kind === 'function-section'; } catch (_) { return false; }
          }).length;
        }
      }
      layoutHubPage(page, gaps, { treatOriginalAsSkip: true });
      pagesTouched += 1;
    } catch (error) {
      pageErrors.push({ page: page.name, reason: friendlyError(error) });
    }
    progress(`正在重新排版 ${page.name}…`, pageIndex, targetPages.length);
    await cooperativeYield();
  }
  // Selecting every Section on a large page and zooming to all of them is itself expensive.
  // Focus a single function; explicit Show All / Previous / Next / Last controls remain.
  if (mode !== 'original' && targetPages.includes(figma.currentPage)) {
    try {
      const first = figma.currentPage.children.find((node) => {
        try { return node.type === 'SECTION' && readMetadata(node).kind === 'function-section'; } catch (_) { return false; }
      });
      if (first) {
        figma.currentPage.selection = [first];
        figma.viewport.scrollAndZoomIntoView([first]);
      }
    } catch (_) {}
  }
  const repairNote = legacyRepaired ? `，並修復 ${legacyRepaired} 個舊版錯誤外框` : '';
  const errorNote = pageErrors.length ? `；${pageErrors.length} 個 Page 未完成，請查看插件結果` : '';
  figma.notify(mode === 'original' ? `排版方式目前設為「原始位置」，不會變動任何座標。` : `已依代表畫面固定矩陣／元件緊湊分組重新排列 ${pagesTouched} 個 Page、${sectionsTouched} 個功能 Section${repairNote}${errorNote}。`);
  send({ type: 'hub-relayouted', pages: pagesTouched, sections: sectionsTouched, legacyRepaired, pageErrors });
}

function ensureBilingualSection(page, nameZh, nameEn) {
  const zh = nameZh || '未分類';
  const en = nameEn || 'Uncategorized';
  const name = `${zh} / ${en}`;
  // Match by a stable moduleId (derived from the English/kebab name) in addition to exact
  // display-name equality, so a later re-run that only tweaks casing/spacing of the same
  // module name reuses the existing section instead of fragmenting the Hub into duplicates.
  const moduleId = kebabCase(en || zh);
  const existing = page.children.find((node) => node.type === 'SECTION' && (node.getPluginData('moduleId') === moduleId || node.name === name));
  if (existing) {
    if (existing.name !== name) existing.name = name;
    if (existing.getPluginData('moduleId') !== moduleId) existing.setPluginData('moduleId', moduleId);
    return existing;
  }
  const section = figma.createSection();
  section.name = name;
  resizeSectionIfChanged(section, 800, 600);
  page.appendChild(section);
  section.setPluginData('moduleId', moduleId);
  writeMetadata(section, { kind: 'module-section', displayNameZh: zh, displayNameEn: en });
  return section;
}

function isTopLevelMovable(node) {
  return ['SECTION', 'FRAME', 'COMPONENT', 'COMPONENT_SET'].includes(node.type);
}

function numberSetting(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// Long Hub files need occasional task-boundary yields so Figma can repaint the plugin UI and
// process document work instead of treating one monolithic pass as an unresponsive plugin.
function cooperativeYield() {
  return typeof setTimeout === 'function'
    ? new Promise((resolve) => setTimeout(resolve, 0))
    : Promise.resolve();
}

function estimateRegularGrid(nodes, columns, gapX, gapY) {
  const dimension = (node, key) => {
    try { const value = node[key]; return Number.isFinite(value) && value > 0 ? value : 100; } catch (_) { return 100; }
  };
  let totalHeight = 0;
  let maxWidth = 0;
  for (let start = 0; start < nodes.length; start += columns) {
    const row = nodes.slice(start, start + columns);
    const width = row.reduce((sum, node) => sum + dimension(node, 'width'), 0) + Math.max(0, row.length - 1) * gapX;
    const height = row.reduce((max, node) => Math.max(max, dimension(node, 'height')), 0);
    maxWidth = Math.max(maxWidth, width);
    totalHeight += height + (start + columns < nodes.length ? gapY : 0);
  }
  return { width: Math.max(1, maxWidth), height: Math.max(1, totalHeight) };
}

// Chooses a column count from the ACTUAL Section dimensions, targeting a comfortably wide
// desktop canvas rather than a fixed 9000px row width. As more functions arrive, both width and
// height grow together; the same page no longer adds one new function beneath the previous one
// forever. An explicit user max-per-row still wins.
function balancedColumns(nodes, gaps) {
  const explicit = gaps && gaps.gridMaxPerRow;
  if (explicit !== undefined && explicit !== null && explicit !== '' && String(explicit).toLowerCase() !== 'auto') {
    return Math.max(1, Math.floor(Number(explicit)) || 1);
  }
  if (!nodes.length) return 1;
  const targetAspect = 1.45;
  let best = 1;
  let bestScore = Infinity;
  for (let columns = 1; columns <= Math.min(12, nodes.length); columns += 1) {
    const size = estimateRegularGrid(nodes, columns, gaps.column, gaps.row);
    const score = Math.abs(Math.log((size.width / size.height) / targetAspect));
    if (score < bestScore) { best = columns; bestScore = score; }
  }
  return best;
}

// Arranges top-level function-family Sections. Auto Grid balances the whole canvas from actual
// item dimensions; it no longer relies on one fixed maximum row width, which made any Section
// wider than that cap become a one-item row and recreated an endless vertical page.
function layoutHubPage(page, gaps, options) {
  const nodes = page.children.filter(isTopLevelMovable).sort((a, b) => {
    const am = readMetadata(a); const bm = readMetadata(b);
    return PAGE_TYPE_ORDER.indexOf(am.pageType || 'Other') - PAGE_TYPE_ORDER.indexOf(bm.pageType || 'Other') || a.name.localeCompare(b.name);
  });
  const mode = normalizeLayoutMode(gaps.mode, 'grid');
  if (mode === 'original' && options && options.treatOriginalAsSkip) return;
  let limits;
  if (mode === 'vertical') limits = { maxPerRow: 1 };
  else if (mode === 'horizontal') limits = {};
  else if (gaps.gridMaxRowWidth !== undefined && gaps.gridMaxRowWidth !== null && gaps.gridMaxRowWidth !== '' && String(gaps.gridMaxRowWidth).toLowerCase() !== 'auto') limits = resolveGridLimits(gaps);
  else limits = { maxPerRow: balancedColumns(nodes, gaps) };
  arrangeGrid(nodes, { gapX: gaps.column, gapY: gaps.row, padding: 0, ...limits });
}

// Layout only the families changed by the current Intake batch. Rebuilding every family on a
// large destination page after each apply was the primary source of long Figma freezes.
async function layoutTouchedFunctionSections(page, sections, gaps, settings, fontCache) {
  const touched = [...new Set((sections || []).filter((section) => section && section.parent === page))];
  if (!touched.length) return;
  let done = 0;
  for (const section of touched) {
    await layoutPermanentFunctionSection(section, gaps.screen, settings, fontCache);
    done += 1;
    progress(`增量排版 ${page.name}…`, done, touched.length);
    if (done % 2 === 0) await cooperativeYield();
  }

  const touchedSet = new Set(touched);
  const untouched = page.children.filter((node) => isTopLevelMovable(node) && !touchedSet.has(node));
  const baseX = untouched.length ? Math.min(...untouched.map((node) => Number(node.x) || 0)) : 0;
  const baseY = untouched.length
    ? Math.max(...untouched.map((node) => (Number(node.y) || 0) + (Number(node.height) || 0))) + gaps.section
    : 0;
  const ordered = touched.sort((a, b) => {
    const am = readMetadata(a); const bm = readMetadata(b);
    return PAGE_TYPE_ORDER.indexOf(am.pageType || 'Other') - PAGE_TYPE_ORDER.indexOf(bm.pageType || 'Other') || a.name.localeCompare(b.name);
  });
  let limits;
  if (gaps.mode === 'vertical') limits = { maxPerRow: 1 };
  else if (gaps.mode === 'horizontal') limits = {};
  else if (gaps.gridMaxPerRow !== undefined && gaps.gridMaxPerRow !== null && gaps.gridMaxPerRow !== '' && String(gaps.gridMaxPerRow).toLowerCase() !== 'auto') limits = { maxPerRow: Math.max(1, Math.floor(Number(gaps.gridMaxPerRow)) || 1) };
  else if (gaps.gridMaxRowWidth !== undefined && gaps.gridMaxRowWidth !== null && gaps.gridMaxRowWidth !== '' && String(gaps.gridMaxRowWidth).toLowerCase() !== 'auto') limits = { maxRowWidth: Math.max(300, Number(gaps.gridMaxRowWidth) || GRID_AUTO_MAX_ROW_WIDTH) };
  else limits = { maxPerRow: balancedColumns(ordered, gaps) };
  arrangeGrid(ordered, { gapX: gaps.column, gapY: gaps.row, padding: 0, ...limits });
  for (const section of ordered) {
    section.x += baseX;
    section.y += baseY;
  }
}

async function navigateHub(direction) {
  await figma.currentPage.loadAsync();
  const all = figma.currentPage.children.filter(isTopLevelMovable).sort((a, b) => a.y - b.y || a.x - b.x || a.name.localeCompare(b.name));
  const functions = all.filter((node) => {
    try { return node.type === 'SECTION' && readMetadata(node).kind === 'function-section'; } catch (_) { return false; }
  });
  const targets = functions.length ? functions : all;
  if (!targets.length) throw new Error('目前 Page 沒有可定位的功能區。');
  if (direction === 'all') {
    // Four extreme nodes define the useful canvas bounds without selecting hundreds of large
    // Sections, which can make Figma's viewport calculation slow or crash the plugin.
    const left = [...targets].sort((a, b) => a.x - b.x)[0];
    const top = [...targets].sort((a, b) => a.y - b.y)[0];
    const right = [...targets].sort((a, b) => (b.x + (Number(b.width) || 0)) - (a.x + (Number(a.width) || 0)))[0];
    const bottom = [...targets].sort((a, b) => (b.y + (Number(b.height) || 0)) - (a.y + (Number(a.height) || 0)))[0];
    const bounds = [...new Set([left, top, right, bottom].filter(Boolean))];
    figma.currentPage.selection = bounds;
    figma.viewport.scrollAndZoomIntoView(bounds);
    send({ type: 'hub-navigated', direction, index: 0, total: targets.length, name: '全部內容' });
    return;
  }
  let current = null;
  const selected = figma.currentPage.selection && figma.currentPage.selection[0];
  if (selected) {
    let cursor = selected;
    while (cursor && cursor.parent !== figma.currentPage) cursor = cursor.parent;
    if (targets.includes(cursor)) current = cursor;
  }
  let index = current ? targets.indexOf(current) : -1;
  if (direction === 'last') index = targets.length - 1;
  else if (direction === 'previous') index = index <= 0 ? targets.length - 1 : index - 1;
  else index = index < 0 || index >= targets.length - 1 ? 0 : index + 1;
  const target = targets[index];
  figma.currentPage.selection = [target];
  figma.viewport.scrollAndZoomIntoView([target]);
  send({ type: 'hub-navigated', direction, index: index + 1, total: targets.length, name: target.name });
}

async function paginateCurrentHubPage(requestedMax) {
  const sourcePage = figma.currentPage;
  if (!isHubAssetPageName(sourcePage.name) || sourcePage.name === '99_淘汰 / Deprecated') throw new Error('請先切到要分頁的正式 Hub 資產 Page。');
  await sourcePage.loadAsync();
  const maxPerPage = Math.max(30, Math.min(150, Math.floor(Number(requestedMax) || 100)));
  const nodes = sourcePage.children.filter(isTopLevelMovable).sort((a, b) => a.y - b.y || a.x - b.x || a.name.localeCompare(b.name));
  if (nodes.length <= maxPerPage) {
    send({ type: 'hub-page-paginated', moved: 0, remaining: nodes.length, maxPerPage, sourcePage: sourcePage.name, message: `目前只有 ${nodes.length} 個頂層功能區，不需要分頁。` });
    return;
  }
  const overflow = nodes.length - maxPerPage;
  const moveCount = Math.min(maxPerPage, overflow);
  const moving = nodes.slice(-moveCount);
  const baseName = sourcePage.name.replace(/ · 分頁 \d+$/, '');
  const pageNumbers = figma.root.children.map((page) => {
    const match = page.name.match(new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} · 分頁 (\\d+)$`));
    return match ? Number(match[1]) : 1;
  });
  const nextNumber = Math.max(1, ...pageNumbers) + 1;
  const targetPage = figma.createPage();
  targetPage.name = `${baseName} · 分頁 ${nextNumber}`;
  let moved = 0;
  const skipped = [];
  const fontCache = new Map();
  for (const node of moving) {
    try {
      try {
        targetPage.appendChild(node);
      } catch (firstError) {
        // Cross-Page reparenting may require fonts used deep inside a function Section to be
        // loaded. Only pay that traversal cost after Figma actually reports a font problem.
        if (!/font|字型/i.test(friendlyError(firstError))) throw firstError;
        const failed = await preloadFontsForSubtree(node, fontCache);
        if (failed.length) throw new Error(`缺少字型：${failed.slice(0, 3).map((font) => `${font.family} ${font.style}`).join('、')}`);
        targetPage.appendChild(node);
      }
      moved += 1;
      if (moved % 10 === 0) {
        progress(`正在分頁 ${sourcePage.name}…`, moved, moving.length);
        await cooperativeYield();
      }
    } catch (error) {
      skipped.push({ nodeId: node.id, nodeName: node.name, reason: friendlyError(error) });
      // Leave nodes that Figma refuses to reparent in the source Page.
    }
  }
  if (!moved) {
    try { targetPage.remove(); } catch (_) {}
    send({ type: 'hub-page-paginated', moved: 0, remaining: nodes.length, maxPerPage, sourcePage: sourcePage.name, message: 'Figma 沒有允許任何頂層功能區移到新 Page；內容已保留原位。請確認選取項目不是鎖定或遠端元件。' });
    return;
  }
  const targetNodes = targetPage.children.filter(isTopLevelMovable);
  arrangeGrid(targetNodes, { gapX: 120, gapY: 120, padding: 0, maxPerRow: Math.max(2, Math.ceil(Math.sqrt(Math.max(1, targetNodes.length)))) });
  invalidateAssetRecordCache();
  await invalidateDirectoryPageSnapshots([sourcePage.name, targetPage.name]);
  // Stay on the source Page so a very large page can be split repeatedly without asking the
  // user to navigate back after every batch. The new shard remains available in the Pages list.
  if (figma.currentPage !== sourcePage) await figma.setCurrentPageAsync(sourcePage);
  const remainingNodes = sourcePage.children.filter(isTopLevelMovable);
  if (remainingNodes.length) {
    figma.currentPage.selection = [remainingNodes[0]];
    try { figma.viewport.scrollAndZoomIntoView([remainingNodes[0]]); } catch (_) {}
  }
  send({ type: 'hub-page-paginated', moved, skipped, remaining: remainingNodes.length, maxPerPage, sourcePage: sourcePage.name, targetPage: targetPage.name, message: `已將 ${moved} 個頂層功能區移到 ${targetPage.name}。` });
}

// Shared by exportKnowledgeBase() (MD 智庫) and scanAssetIndex() (in-plugin 資產總覽 browser) —
// one full walk of every Page for every already-tagged screen/component, so both features are
// always looking at exactly the same set of assets instead of two subtly different definitions
// of "what's organized so far" drifting apart.
async function collectAllAssetRecords(options) {
  options = options || {};
  if (options.useCache && !options.force && assetRecordCache && Array.isArray(assetRecordCache.records)) return assetRecordCache.records;
  const records = [];
  // Guide contains only the generated directory itself and never contains indexed assets.
  // Skipping it avoids loading an increasingly long Text node on every rebuild.
  const pages = figma.root.children.filter((page) => page.name !== '00_說明 / Guide');
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index];
    if (options.progress) send({ type: 'asset-scan-progress', done: index, total: pages.length, pageName: page.name, purpose: options.purpose || 'scan' });
    await page.loadAsync();
    for (const node of page.children) collectKnowledgeRecords(page, node, records, 0);
  }
  if (options.cacheResult) {
    assetRecordCache = { records, updatedAt: Date.now(), fileName: figma.root.name };
    const byPage = {};
    for (const record of records) {
      const pageName = record.page || '未分類 Page';
      if (!byPage[pageName]) byPage[pageName] = [];
      byPage[pageName].push(record);
    }
    const now = Date.now(); const pageScannedAt = {};
    for (const name of Object.keys(byPage)) pageScannedAt[name] = now;
    await figma.clientStorage.setAsync(DIRECTORY_PAGE_CACHE_KEY, { fileName: figma.root.name, pages: byPage, pageScannedAt, updatedAt: now });
  }
  if (options.progress) send({ type: 'asset-scan-progress', done: pages.length, total: pages.length, pageName: '', purpose: options.purpose || 'scan', complete: true });
  return records;
}

function governanceIssueLabel(code) {
  return ({
    'missing-canonical-id': '缺 canonicalId',
    'missing-family-id': '缺 family',
    'missing-function-summary': '缺功能說明',
    'missing-ai-usage': 'AI 使用資格未標記',
    'unknown-viewport': '裝置待確認',
    'unknown-theme': 'Theme 待確認',
    'candidate-status': '候選資產',
    'needs-human-review': '需要人工確認',
    'marked-duplicate': '已標記副本',
    'still-in-intake': '仍在 Intake',
    'duplicate-canonical-id': 'canonicalId 重複',
    'duplicate-variant-tuple': 'Variant 組合重複',
    'canonical-theme-conflict': 'Theme 與命名衝突',
    'source-in-multiple-families': '來源對應多個 family',
    'missing-dark-variant': 'Light/Dark 裝置不完整'
  })[code] || code;
}

function analyzeAssetGovernance(records) {
  const source = (records || []).filter(Boolean);
  const issueMaps = new Map(source.map((record) => [record.nodeId, new Map()]));
  const add = (nodeId, code, severity, message) => {
    if (!nodeId || !issueMaps.has(nodeId)) return;
    const map = issueMaps.get(nodeId);
    if (!map.has(code)) map.set(code, { code, severity: severity || 'warning', label: governanceIssueLabel(code), message: message || governanceIssueLabel(code) });
  };
  for (const record of source) {
    if (!record.canonicalId) add(record.nodeId, 'missing-canonical-id', 'error');
    if (!record.canonicalFamilyId && !record.canonicalId) add(record.nodeId, 'missing-family-id', 'error');
    if (!record.functionSummary || !String(record.functionSummary).trim()) add(record.nodeId, 'missing-function-summary', 'warning');
    if (!['allowed', 'reference-only', 'blocked'].includes(record.aiUsage)) add(record.nodeId, 'missing-ai-usage', 'warning');
    const confirmedOpenViewport = ['multi-device', 'device-agnostic'].includes(record.viewportScope);
    if (record.kind === 'screen' && (!record.viewport || record.viewport === 'unknown') && !confirmedOpenViewport) add(record.nodeId, 'unknown-viewport', 'warning');
    if (record.kind === 'screen' && (!record.theme || record.theme === 'unknown')) add(record.nodeId, 'unknown-theme', 'warning');
    if (record.status === 'candidate') add(record.nodeId, 'candidate-status', 'warning');
    if (record.needsHumanReview || record.reviewStatus === 'needs-review') add(record.nodeId, 'needs-human-review', 'warning');
    if (record.reviewAction === 'duplicate' || record.reviewAction === 'skip' || /^\s*\[DUP\]/i.test(record.nodeName || '')) add(record.nodeId, 'marked-duplicate', 'error');
    if (record.page === '06_待整理 / Intake') add(record.nodeId, 'still-in-intake', 'warning');
  }
  const audit = auditHubRecords(source);
  for (const issue of audit.issues || []) {
    const nodeIds = issue.nodeIds || (issue.nodeId ? [issue.nodeId] : []);
    for (const nodeId of nodeIds) add(nodeId, issue.rule, issue.severity, issue.message);
    if (!nodeIds.length && issue.familyId) {
      for (const record of source) if ((record.canonicalFamilyId || record.canonicalId) === issue.familyId) add(record.nodeId, issue.rule, issue.severity, issue.message);
    }
  }
  const enriched = source.map((record) => ({ ...record, governanceIssues: [...(issueMaps.get(record.nodeId) || new Map()).values()] }));
  const affected = enriched.filter((record) => record.governanceIssues.length);
  const errors = affected.filter((record) => record.governanceIssues.some((issue) => issue.severity === 'error'));
  const issueCounts = {};
  for (const record of affected) for (const issue of record.governanceIssues) issueCounts[issue.code] = (issueCounts[issue.code] || 0) + 1;
  return {
    records: enriched,
    audit,
    summary: { assets: enriched.length, healthy: enriched.length - affected.length, affected: affected.length, errors: errors.length, issueCounts }
  };
}

function buildFileDirectoryModel(records) {
  const governance = analyzeAssetGovernance((records || []).filter((record) => record && record.page !== '00_說明 / Guide'));
  const source = governance.records;
  const pages = new Map();
  for (const record of source) {
    const pageName = record.page || '未分類 Page';
    const moduleZh = record.moduleZh || record.displayNameZh || '未分類';
    const moduleEn = record.moduleEn || record.displayNameEn || 'Uncategorized';
    const moduleKey = `${moduleZh}\u0000${moduleEn}`;
    const familyId = record.canonicalFamilyId || record.canonicalId || kebabCase(record.nodeName || 'unknown-family');
    if (!pages.has(pageName)) pages.set(pageName, new Map());
    const modules = pages.get(pageName);
    if (!modules.has(moduleKey)) modules.set(moduleKey, { moduleZh, moduleEn, families: new Map() });
    const module = modules.get(moduleKey);
    if (!module.families.has(familyId)) module.families.set(familyId, []);
    module.families.get(familyId).push(record);
  }
  const pageRank = new Map(HUB_PAGES.map(([name], index) => [name, index]));
  const sortedPages = [...pages.entries()].sort((a, b) => (pageRank.get(a[0]) ?? 999) - (pageRank.get(b[0]) ?? 999) || a[0].localeCompare(b[0]));
  const pageModels = sortedPages.map(([pageName, modules]) => ({
    pageName,
    modules: [...modules.values()].sort((a, b) => a.moduleZh.localeCompare(b.moduleZh) || a.moduleEn.localeCompare(b.moduleEn)).map((module) => ({
      moduleZh: module.moduleZh,
      moduleEn: module.moduleEn,
      families: [...module.families.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([familyId, members]) => {
        const head = members.find((member) => member.functionSummary) || members[0] || {};
        const unique = (key, rank) => [...new Set(members.map((member) => member[key] || 'unknown'))].sort(rank || undefined);
        const issues = [];
        const issueKeys = new Set();
        for (const member of members) for (const issue of member.governanceIssues || []) if (!issueKeys.has(issue.code)) { issueKeys.add(issue.code); issues.push(issue); }
        return {
          familyId,
          labelZh: head.displayNameZh || head.nodeName || familyId,
          labelEn: head.displayNameEn || '',
          functionSummary: head.functionSummary || '',
          representativeNodeId: head.nodeId || '',
          variants: members.length,
          devices: unique('viewport', (a, b) => viewportRank(a) - viewportRank(b)),
          themes: unique('theme'),
          states: unique('state', (a, b) => stateRank(a) - stateRank(b)),
          statuses: unique('status'),
          aiUsages: unique('aiUsage'),
          kinds: unique('kind'),
          issues
        };
      })
    }))
  }));
  return { source, governance, pages: pageModels, families: pageModels.flatMap((page) => page.modules.flatMap((module) => module.families)) };
}

function buildFileDirectoryIndexFromModel(model, fileName, fileProfile) {
  const source = model.source;
  const profile = fileProfile || { fileCode: 'unassigned', fileRole: 'reference-screens', scopeSummary: '' };
  const lines = [
    '# Backoffice Design Hub 人工閱覽功能地圖',
    '',
    `- 檔案：${fileName || 'Untitled'}`,
    `- 索引身份：${profile.fileCode || 'unassigned'} / ${profile.fileRole || 'reference-screens'}`,
    ...(profile.scopeSummary ? [`- 收錄範圍：${profile.scopeSummary}`] : []),
    `- 更新：${new Date().toISOString()}`,
    `- 功能：${model.families.length} 個 family；資產：${source.length} 筆`,
    `- 治理狀態：${model.governance.summary.healthy} 筆正常；${model.governance.summary.affected} 筆待處理；${model.governance.summary.errors} 筆含結構錯誤`,
    '- 使用方式：先找模組與功能；點「↗ 開啟代表畫面」直接定位。裝置、Theme、State 的逐筆細節請在插件「資產總覽」展開查看。',
    ''
  ];
  for (const page of model.pages) {
    const pageAssetCount = page.modules.reduce((sum, module) => sum + module.families.reduce((n, family) => n + family.variants, 0), 0);
    const pageFamilyCount = page.modules.reduce((sum, module) => sum + module.families.length, 0);
    lines.push(`## ${page.pageName}（${pageFamilyCount} 個功能／${pageAssetCount} 筆資產）`, '');
    for (const module of page.modules) {
      const moduleAssets = module.families.reduce((sum, family) => sum + family.variants, 0);
      lines.push(`### ${module.moduleZh} / ${module.moduleEn}（${module.families.length} 個功能／${moduleAssets} 筆）`, '');
      for (const family of module.families) {
        const label = `${family.labelZh}${family.labelEn ? ` / ${family.labelEn}` : ''}`;
        const coverage = [`裝置 ${family.devices.join('、')}`, `Theme ${family.themes.join('、')}`, `State ${family.states.join('、')}`].join(' ｜ ');
        const governanceText = family.issues.length ? `⚠ 待處理：${family.issues.map((issue) => issue.label).join('、')}` : '✓ 資料完整';
        lines.push(`- ${label}（${family.variants} 個 variants）`);
        if (family.functionSummary) lines.push(`  - 用途：${family.functionSummary}`);
        lines.push(`  - AI 使用資格：${family.aiUsages.join('、')}`);
        lines.push(`  - ${coverage}`);
        lines.push(`  - ${governanceText}`);
        lines.push(`  - ↗ 開啟代表畫面`);
      }
      lines.push('');
    }
  }
  if (!source.length) lines.push('目前尚無已建立 metadata 的資產。', '');
  return lines.join('\n').trim() + '\n';
}

function buildFileDirectoryIndex(records, fileName, fileProfile) {
  return buildFileDirectoryIndexFromModel(buildFileDirectoryModel(records), fileName, fileProfile);
}

function buildCompactDirectoryIndexFromModel(model, fileName, fileProfile) {
  const profile = fileProfile || { fileCode: 'unassigned', fileRole: 'reference-screens', scopeSummary: '' };
  const lines = [
    '# Backoffice Design Hub 功能摘要', '',
    `- 檔案：${fileName || 'Untitled'}`,
    `- 索引身份：${profile.fileCode || 'unassigned'} / ${profile.fileRole || 'reference-screens'}`,
    ...(profile.scopeSummary ? [`- 本檔職責：${profile.scopeSummary}`] : []),
    `- 功能：${model.families.length} 個 family；資產：${model.source.length} 筆`,
    `- 治理：${model.governance.summary.healthy} 筆正常；${model.governance.summary.affected} 筆待處理`,
    '- 說明：畫布只保留 Page／模組摘要，避免數百個 Family 形成超長文字。完整明細請在插件「資產總覽」搜尋，或下載功能地圖 Markdown。', ''
  ];
  for (const page of model.pages) {
    const pageAssets = page.modules.reduce((sum, module) => sum + module.families.reduce((n, family) => n + family.variants, 0), 0);
    const pageFamilies = page.modules.reduce((sum, module) => sum + module.families.length, 0);
    lines.push(`## ${page.pageName}（${pageFamilies} 功能／${pageAssets} 資產）`);
    for (const module of page.modules) {
      const assets = module.families.reduce((sum, family) => sum + family.variants, 0);
      lines.push(`- ${module.moduleZh}${module.moduleEn ? ` / ${module.moduleEn}` : ''}：${module.families.length} 功能／${assets} 資產`);
    }
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}

async function updateFileDirectoryIndex(options) {
  options = options || {};
  const memoryCached = !options.forceRefresh && assetRecordCache && Array.isArray(assetRecordCache.records);
  let records = memoryCached ? assetRecordCache.records : [];
  let scanMode = memoryCached ? 'memory-cache' : 'page-cache';
  let stored = await figma.clientStorage.getAsync(DIRECTORY_PAGE_CACHE_KEY) || {};
  if (stored.fileName !== figma.root.name || !stored.pages || typeof stored.pages !== 'object') stored = { fileName: figma.root.name, pages: {}, updatedAt: 0 };

  // Never silently fall back to a full-file scan. A full scan can push a 90%+ Figma file over
  // its memory ceiling. The explicit refresh now updates only the current Page and merges it
  // into a persistent per-Page snapshot; the normal button uses memory/cache only.
  if (options.forceRefresh || (!memoryCached && !Object.keys(stored.pages).length)) {
    send({ type: 'asset-scan-progress', done: 0, total: 1, pageName: figma.currentPage.name, purpose: 'directory' });
    const pageRecords = await collectPageAssetRecords(figma.currentPage);
    stored.pages[figma.currentPage.name] = pageRecords;
    stored.updatedAt = Date.now();
    stored.pageScannedAt = Object.assign({}, stored.pageScannedAt, { [figma.currentPage.name]: stored.updatedAt });
    await figma.clientStorage.setAsync(DIRECTORY_PAGE_CACHE_KEY, stored);
    records = Object.values(stored.pages).flat();
    assetRecordCache = { records, updatedAt: Date.now(), fileName: figma.root.name };
    scanMode = 'current-page';
    send({ type: 'asset-scan-progress', done: 1, total: 1, pageName: figma.currentPage.name, purpose: 'directory', complete: true });
  } else if (!memoryCached) {
    records = Object.values(stored.pages).flat();
    assetRecordCache = { records, updatedAt: Date.now(), fileName: figma.root.name };
  }
  const model = buildFileDirectoryModel(records);
  // Render from the already-built model. v1.1.16 built the grouping/governance model twice.
  const markdown = buildFileDirectoryIndexFromModel(model, figma.root.name, readFileProfile());
  const canvasMarkdown = buildCompactDirectoryIndexFromModel(model, figma.root.name, readFileProfile());
  let guide = figma.root.children.find((page) => page.name === '00_說明 / Guide');
  if (!guide) {
    guide = figma.createPage();
    guide.name = '00_說明 / Guide';
  }
  await guide.loadAsync();
  let section = guide.children.find((node) => node.type === 'SECTION' && (node.getPluginData('bdhmDirectoryIndex') === 'true' || node.name === 'Backoffice Design Hub 功能目錄（自動更新）'));
  const isNew = !section;
  if (!section) {
    section = figma.createSection();
    section.name = 'Backoffice Design Hub 功能目錄（自動更新）';
    section.setPluginData('bdhmDirectoryIndex', 'true');
    guide.appendChild(section);
    const bottoms = guide.children.filter((node) => node !== section).map((node) => (Number(node.y) || 0) + (Number(node.height) || 0));
    section.x = 0;
    section.y = bottoms.length ? Math.max(...bottoms) + 160 : 0;
  }
  let text = section.children.find((node) => node.type === 'TEXT' && node.getPluginData('bdhmDirectoryText') === 'true');
  if (!text) {
    text = figma.createText();
    text.setPluginData('bdhmDirectoryText', 'true');
    section.appendChild(text);
  }
  const font = await loadTextFont();
  text.fontName = font;
  text.fontSize = 14;
  text.characters = canvasMarkdown;
  // Keep the canvas index lightweight (one Text node) but make it behave like a real map:
  // every family-level jump is a native Figma NODE hyperlink. This avoids hundreds of card
  // layers in large files while still giving maintainers one-click navigation from Guide.
  // A small typographic hierarchy is enough to scan the long map without creating extra
  // frames/cards (important because these Hub files are already close to Figma's memory cap).
  let cursor = 0;
  for (const line of canvasMarkdown.split('\n')) {
    const end = cursor + line.length;
    const size = line.startsWith('# ') ? 24 : line.startsWith('## ') ? 18 : line.startsWith('### ') ? 15 : 14;
    try { if (typeof text.setRangeFontSize === 'function' && end > cursor) text.setRangeFontSize(cursor, end, size); } catch (_) {}
    cursor = end + 1;
  }
  text.resize(1280, Math.max(120, Number(text.height) || 120));
  try { text.textAutoResize = 'HEIGHT'; } catch (_) {}
  text.x = 48;
  text.y = 48;
  try { resizeSectionIfChanged(section, 1376, Math.max(216, text.height + 96)); } catch (_) {}
  const families = model.families.length;
  const scannedPages = [...new Set([...Object.keys(stored.pages || {}), ...records.map((record) => record.page).filter(Boolean)])].sort();
  const result = { markdown, count: model.source.length, families, governance: model.governance.summary, cacheHit: scanMode !== 'current-page', scanMode, scannedPages, currentPageName: figma.currentPage.name, pageName: guide.name, nodeId: section.id, created: isNew };
  // Writing the generated Guide triggers documentchange, but it did not change any indexed
  // asset. Restore the just-computed snapshot so another map refresh stays instant.
  assetRecordCache = { records, updatedAt: Date.now(), fileName: figma.root.name };
  if (!options || options.notifyUi !== false) {
    figma.notify(`本檔功能地圖已更新：${model.source.length} 筆資產、${families} 個 family。`);
    send({ type: 'file-directory-updated', ...result });
  }
  return result;
}

async function exportKnowledgeBase() {
  const cachedRecords = await collectAllAssetRecords();
  const records = sanitizeKnowledgeRecordsForExport(await enrichKnowledgeRecordsWithNativeFigma(cachedRecords, { progress: true, batchSize: 25 }));
  const duplicateCanonicalIds = findDuplicateCanonicalIds(records);
  const audit = auditHubRecords(records);
  const readiness = buildLibraryReadiness(records, figma.fileKey || '');
  const files = buildKnowledgeFiles(records, duplicateCanonicalIds);
  if (audit.errors.length || audit.warnings.length) {
    figma.notify(`匯出完成；自動稽核發現 ${audit.errors.length} 個錯誤、${audit.warnings.length} 個警告，請查看 review-queue.md。`, { error: audit.errors.length > 0 });
  } else if (!readiness.fileKeyAvailable || readiness.keyedComponents < readiness.nativeComponents) {
    figma.notify(`安全匯出完成；取得 ${readiness.keyedComponents}/${readiness.nativeComponents} 個原生元件 Key。發布狀態請以 Figma Library 面板為準。`);
  } else {
    figma.notify(`安全匯出完成；${readiness.keyedComponents}/${readiness.nativeComponents} 個原生元件已有 Key，未觸發發布狀態檢查。`);
  }
  send({ type: 'md-export', files, count: records.length, duplicateCanonicalIds, audit, readiness });
}

function countEmbeddedEvidenceKeys(records) {
  let count = 0;
  for (const record of records || []) {
    for (const item of Array.isArray(record && record.evidence) ? record.evidence : []) {
      const matches = String(item || '').match(/Figma\s*key\s*[:=]\s*[0-9a-f]{40}/gi);
      count += matches ? matches.length : 0;
    }
  }
  return count;
}

function sanitizeKnowledgeRecordsForExport(records) {
  return (Array.isArray(records) ? records : []).map((record) => ({
    ...record,
    evidence: sanitizeEvidenceForKnowledgeExport(record && record.evidence)
  }));
}

// These files are deterministic indexes derived from hub-manifest.json and are safe to
// replace in GitHub. Governance documents are intentionally excluded because teams extend
// them by hand; regenerating those templates would erase approved rules and decisions.
const GENERATED_KNOWLEDGE_FILE_NAMES = [
  'component-source-map.md',
  'page-index.md',
  'pattern-index.md',
  'patterns-bundle.md',
  'hub-manifest.json'
];

const PROTECTED_GOVERNANCE_FILE_NAMES = [
  'hub-structure.md',
  'naming-standard.md',
  'legacy-naming-map.md',
  'migration-history.md',
  'review-queue.md'
];

function selectGeneratedKnowledgeFiles(files) {
  const selected = {};
  for (const name of GENERATED_KNOWLEDGE_FILE_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(files || {}, name)) throw new Error(`離線重建缺少必要索引檔：${name}`);
    selected[name] = files[name];
  }
  return selected;
}

// v1.6.0：離線匯出合併逐頁掃描。
// - 每頁記掃描時間（pageScannedAt）；比 manifest 舊的掃描不合併（manifest 比較新）。
// - 舊版快取沒有時間：照合併，但衝突時排最後。
// - 同一個 canonicalId 或 nodeId 出現在不同 Page：留「掃描時間最新」的那頁；時間相同（或都沒時間）時留節點較新的（id 前段較大）。
//   同一頁內的重複不動，交給 audit 回報。被捨棄的逐筆列在 dropped，讓使用者確認 Hub 是否真的還有舊元件。
function nodeIdMajor(id) { const m = /^(\d+):(\d+)/.exec(String(id || '')); return m ? Number(m[1]) * 1e7 + Number(m[2]) : -1; }
function planManifestPageMerge(manifestAssets, stored, manifestGeneratedAt) {
  let assets = Array.isArray(manifestAssets) ? manifestAssets.slice() : [];
  const merged = []; const skippedOlder = [];
  const times = stored && stored.pageScannedAt && typeof stored.pageScannedAt === 'object' ? stored.pageScannedAt : {};
  const genAt = Date.parse(manifestGeneratedAt || '') || 0;
  const pageTime = {};
  for (const [pageName, pageRecords] of Object.entries((stored && stored.pages) || {})) {
    if (!Array.isArray(pageRecords) || !pageRecords.length) continue;
    const t = Number(times[pageName]) || 0;
    if (t && genAt && t < genAt) { skippedOlder.push({ page: pageName, scannedAt: new Date(t).toISOString() }); continue; }
    const before = assets.filter((r) => r && r.page === pageName).length;
    assets = assets.filter((r) => !r || r.page !== pageName).concat(pageRecords);
    merged.push({ page: pageName, before, after: pageRecords.length, scannedAt: t ? new Date(t).toISOString() : '' });
    pageTime[pageName] = t || 1; // 舊快取沒有時間 → 1，排在有時間的掃描之後
  }
  if (!merged.length) return { assets, merged, skippedOlder, dropped: [] };
  const rank = (r) => [pageTime[r.page] || 0, nodeIdMajor(r.nodeId)]; // 沒掃過的頁（舊 manifest）= 0，最低
  const better = (a, b) => { const x = rank(a), y = rank(b); return x[0] !== y[0] ? x[0] > y[0] : x[1] > y[1]; };
  const dropIdx = new Set();
  for (const key of ['canonicalId', 'nodeId']) {
    const groups = new Map();
    assets.forEach((r, i) => { if (!r || !r[key] || dropIdx.has(i)) return; const g = groups.get(r[key]) || []; g.push(i); groups.set(r[key], g); });
    for (const idx of groups.values()) {
      if (idx.length < 2) continue;
      const pages = new Set(idx.map((i) => assets[i].page));
      if (pages.size < 2) continue;
      let best = idx[0];
      for (const i of idx) if (better(assets[i], assets[best])) best = i;
      const keepPage = assets[best].page;
      for (const i of idx) if (assets[i].page !== keepPage) dropIdx.add(i);
    }
  }
  const dropped = [...dropIdx].map((i) => ({ canonicalId: assets[i].canonicalId || '', page: assets[i].page || '', nodeId: assets[i].nodeId || '', keptPage: '' }));
  const keptByCid = new Map(); assets.forEach((r, i) => { if (r && !dropIdx.has(i) && r.canonicalId) keptByCid.set(r.canonicalId, r.page); });
  for (const d of dropped) d.keptPage = keptByCid.get(d.canonicalId) || '';
  return { assets: assets.filter((_, i) => !dropIdx.has(i)), merged, skippedOlder, dropped };
}

// Zero-canvas-read export. The UI parses an existing hub-manifest.json and sends the plain
// JSON payload here. This path only transforms imported JSON; it never traverses the document
// or reads a Component / Component Set node.
async function exportKnowledgeBaseFromManifest(importedManifest) {
  if (!importedManifest || importedManifest.format !== 'backoffice-design-hub-manifest') throw new Error('請選擇由本插件匯出的 hub-manifest.json。');
  if (!Array.isArray(importedManifest.assets) || !importedManifest.assets.length) throw new Error('這份 hub-manifest.json 沒有 assets，無法離線重建智庫。');
  if (importedManifest.assets.length > 50000) throw new Error('這份 manifest 超過 50,000 筆資產，已停止處理以避免插件記憶體不足。');

  // v1.5.15：合併「資產總覽 → 掃描目前 Page」存下的逐頁結果（同一個 Hub 檔）。掃過的 Page 以新掃描取代舊記錄，
  // 新收錄的元件因此能進 manifest；沒掃過的 Page 保留舊 manifest 原樣。仍然不讀畫布。
  let assets = importedManifest.assets;
  const merged = [];
  const skippedOlder = [];
  let staleDropped = 0;
  let staleList = [];
  try {
    const stored = await figma.clientStorage.getAsync(DIRECTORY_PAGE_CACHE_KEY);
    const sameFile = stored && stored.pages && typeof stored.pages === 'object' && (!importedManifest.fileName || stored.fileName === importedManifest.fileName);
    if (sameFile) {
      const plan = planManifestPageMerge(assets, stored, importedManifest.generatedAt);
      assets = plan.assets; merged.push(...plan.merged); skippedOlder.push(...plan.skippedOlder);
      staleDropped = plan.dropped.length; staleList = plan.dropped;
    }
  } catch (_) {}
  const removedEvidenceKeys = countEmbeddedEvidenceKeys(assets);
  const records = sanitizeKnowledgeRecordsForExport(assets);
  const duplicateCanonicalIds = findDuplicateCanonicalIds(records);
  const audit = auditHubRecords(records);
  const context = {
    offline: true,
    fileName: String(importedManifest.fileName || importedManifest.fileProfile && importedManifest.fileProfile.displayName || 'Imported Hub'),
    fileKey: String(importedManifest.fileKey || ''),
    fileProfile: importedManifest.fileProfile && typeof importedManifest.fileProfile === 'object'
      ? importedManifest.fileProfile
      : { fileCode: 'imported', fileRole: 'core-components', displayName: String(importedManifest.fileName || 'Imported Hub'), scopeSummary: '' }
  };
  const files = selectGeneratedKnowledgeFiles(buildKnowledgeFiles(records, duplicateCanonicalIds, context));
  const readiness = buildLibraryReadiness(records, context.fileKey);
  send({
    type: 'md-export',
    sourceMode: 'offline-manifest',
    files,
    count: records.length,
    duplicateCanonicalIds,
    audit,
    readiness,
    removedEvidenceKeys,
    mergedPages: merged,
    skippedOlderPages: skippedOlder,
    staleDropped,
    staleList,
    protectedFiles: PROTECTED_GOVERNANCE_FILE_NAMES
  });
  figma.notify(`離線索引重建完成：${records.length} 筆資產、${GENERATED_KNOWLEDGE_FILE_NAMES.length} 份機器索引；人工治理文件已保護。`);
}

// Powers the "資產總覽" tab: a searchable, jump-to-node browser for everything already tagged
// with canonicalId anywhere in the file (Hub pages AND anything still sitting in Intake) — the
// same data the MD 智庫 export uses, just handed to the UI as JSON instead of formatted text, so
// the user can filter/search/group it and locate a node without opening any MD file at all.
async function scanAssetIndex(options) {
  options = options || {};
  const records = await collectAllAssetRecords({ force: options.force !== false, cacheResult: true, progress: true, purpose: 'assets' });
  latestAssetIndexRecords = records;
  const governance = analyzeAssetGovernance(records);
  const pageCounts = {};
  for (const r of governance.records) pageCounts[r.page] = (pageCounts[r.page] || 0) + 1;
  send({ type: 'asset-index', records: governance.records, count: governance.records.length, pageCounts, duplicateCanonicalIds: findDuplicateCanonicalIds(records), audit: governance.audit, governance: governance.summary });
}

async function collectPageAssetRecords(page) {
  const records = [];
  await page.loadAsync();
  for (const node of page.children) collectKnowledgeRecords(page, node, records, 0);
  return records;
}

async function scanCurrentPageAssetIndex() {
  let records = await collectPageAssetRecords(figma.currentPage);
  // v1.5.15：補 Library Key 與 Variant 名稱（嚴格唯讀，只讀目前頁），離線匯出合併時 manifest 才有可調用的 key
  try { records = await enrichKnowledgeRecordsWithNativeFigma(records, { progress: false }); } catch (_) {}
  latestAssetIndexRecords = records;
  let stored = await figma.clientStorage.getAsync(DIRECTORY_PAGE_CACHE_KEY) || {};
  if (stored.fileName !== figma.root.name || !stored.pages || typeof stored.pages !== 'object') stored = { fileName: figma.root.name, pages: {}, updatedAt: 0 };
  stored.pages[figma.currentPage.name] = records;
  stored.updatedAt = Date.now();
  stored.pageScannedAt = Object.assign({}, stored.pageScannedAt, { [figma.currentPage.name]: stored.updatedAt });
  await figma.clientStorage.setAsync(DIRECTORY_PAGE_CACHE_KEY, stored);
  const governance = analyzeAssetGovernance(records);
  send({
    type: 'asset-index', records: governance.records, count: governance.records.length, pageCounts: { [figma.currentPage.name]: governance.records.length },
    duplicateCanonicalIds: findDuplicateCanonicalIds(records), audit: governance.audit, governance: governance.summary, scope: 'page'
  });
}

function splitFamilyWeight(records) {
  const deviceWeight = { desktop: 3, tablet: 2, mobile: 1.5, unknown: 1 };
  return Math.round((records || []).reduce((sum, record) => sum + (deviceWeight[record.viewport] || 1) + (record.theme === 'dark' ? 0.25 : 0), 0) * 100) / 100;
}

function buildHubSplitPlan(records, requestedShardCount, options) {
  const source = (records || []).filter((record) => record.kind === 'screen');
  const shardCount = Math.max(2, Math.min(8, Math.floor(Number(requestedShardCount) || 4)));
  const families = new Map();
  for (const record of source) {
    const familyId = record.canonicalFamilyId || record.canonicalId || kebabCase(record.nodeName || 'unknown-family');
    if (!families.has(familyId)) families.set(familyId, []);
    families.get(familyId).push(record);
  }
  const familyRows = [...families].map(([canonicalFamilyId, members]) => {
    const first = members[0] || {};
    return {
      canonicalFamilyId,
      moduleId: kebabCase(first.moduleEn || first.moduleZh || first.section || 'uncategorized'),
      moduleZh: first.moduleZh || first.section || '未分類',
      moduleEn: first.moduleEn || 'Uncategorized',
      assetCount: members.length,
      estimatedWeight: splitFamilyWeight(members),
      canonicalIds: members.map((member) => member.canonicalId).filter(Boolean).sort(),
      sourceNodeIds: members.map((member) => member.nodeId).filter(Boolean).sort()
    };
  }).sort((a, b) => b.estimatedWeight - a.estimatedWeight || a.canonicalFamilyId.localeCompare(b.canonicalFamilyId));

  const shards = Array.from({ length: shardCount }, (_, index) => ({
    shardId: `reference-screens-${String(index + 1).padStart(2, '0')}`,
    suggestedFileName: `Figma MCP 畫面索引 ${String(index + 1).padStart(2, '0')}`,
    estimatedWeight: 0, assetCount: 0, families: []
  }));
  for (const family of familyRows) {
    const shard = [...shards].sort((a, b) => a.estimatedWeight - b.estimatedWeight || a.assetCount - b.assetCount || a.shardId.localeCompare(b.shardId))[0];
    shard.families.push(family);
    shard.estimatedWeight = Math.round((shard.estimatedWeight + family.estimatedWeight) * 100) / 100;
    shard.assetCount += family.assetCount;
  }
  for (const shard of shards) {
    shard.families.sort((a, b) => a.moduleId.localeCompare(b.moduleId) || a.canonicalFamilyId.localeCompare(b.canonicalFamilyId));
    shard.modules = [...new Set(shard.families.map((family) => family.moduleId))];
    const labels = [...new Set(shard.families.map((family) => family.moduleZh).filter(Boolean))].slice(0, 2);
    if (labels.length) shard.suggestedFileName += ` — ${labels.join('、')}`;
    shard.familyCount = shard.families.length;
  }
  const plan = {
    format: 'backoffice-design-hub-split-plan', schemaVersion: 1, pluginVersion: PLUGIN_VERSION,
    generatedAt: new Date().toISOString(), sourceFileName: options && options.sourceFileName || '',
    sourcePage: REFERENCE_SCREEN_PAGE, shardCount,
    summary: { assets: source.length, families: familyRows.length, modules: new Set(familyRows.map((family) => family.moduleId)).size, estimatedWeight: Math.round(familyRows.reduce((sum, family) => sum + family.estimatedWeight, 0) * 100) / 100 },
    rules: { familyAtomic: true, copyThenValidateBeforeDelete: true, crossFileMutation: false }, shards
  };
  plan.audit = auditHubSplitPlan(plan, source);
  return plan;
}

function auditHubSplitPlan(plan, sourceRecords) {
  const errors = [];
  const familyOwners = new Map();
  const assignedCanonicalIds = [];
  for (const shard of plan.shards || []) for (const family of shard.families || []) {
    if (familyOwners.has(family.canonicalFamilyId)) errors.push(`family ${family.canonicalFamilyId} 同時出現在 ${familyOwners.get(family.canonicalFamilyId)} 與 ${shard.shardId}`);
    else familyOwners.set(family.canonicalFamilyId, shard.shardId);
    assignedCanonicalIds.push(...(family.canonicalIds || []));
  }
  const expected = new Set((sourceRecords || []).map((record) => record.canonicalId).filter(Boolean));
  const withoutCanonicalId = (sourceRecords || []).filter((record) => !record.canonicalId);
  const assigned = new Set(assignedCanonicalIds);
  const missing = [...expected].filter((id) => !assigned.has(id));
  const duplicate = assignedCanonicalIds.filter((id, index) => assignedCanonicalIds.indexOf(id) !== index);
  if (missing.length) errors.push(`有 ${missing.length} 個 canonicalId 未被分配：${missing.slice(0, 8).join('、')}`);
  if (duplicate.length) errors.push(`有 ${new Set(duplicate).size} 個 canonicalId 被重複分配：${[...new Set(duplicate)].slice(0, 8).join('、')}`);
  if (withoutCanonicalId.length) errors.push(`有 ${withoutCanonicalId.length} 個畫面缺少 canonicalId，不能安全分檔：${withoutCanonicalId.slice(0, 8).map((record) => record.nodeName || record.nodeId).join('、')}`);
  return { valid: errors.length === 0, errors };
}

function validateHubShardPlan(plan, shardId, currentRecords) {
  const errors = [];
  if (!plan || plan.format !== 'backoffice-design-hub-split-plan' || !Array.isArray(plan.shards)) return { valid: false, errors: ['分檔計畫格式不正確。'], missing: [], unexpected: [] };
  const shard = plan.shards.find((item) => item.shardId === shardId);
  if (!shard) return { valid: false, errors: [`找不到分檔 ${shardId || '（未選擇）'}。`], missing: [], unexpected: [] };
  const expectedIds = new Set((shard.families || []).flatMap((family) => family.canonicalIds || []));
  const actualIds = (currentRecords || []).filter((record) => record.kind === 'screen').map((record) => record.canonicalId).filter(Boolean);
  const actualSet = new Set(actualIds);
  const missing = [...expectedIds].filter((id) => !actualSet.has(id)).sort();
  const unexpected = [...actualSet].filter((id) => !expectedIds.has(id)).sort();
  const duplicate = actualIds.filter((id, index) => actualIds.indexOf(id) !== index);
  if (missing.length) errors.push(`缺少 ${missing.length} 筆：${missing.slice(0, 10).join('、')}`);
  if (unexpected.length) errors.push(`多出 ${unexpected.length} 筆：${unexpected.slice(0, 10).join('、')}`);
  if (duplicate.length) errors.push(`重複 canonicalId：${[...new Set(duplicate)].slice(0, 10).join('、')}`);
  return { valid: errors.length === 0, shardId, expected: expectedIds.size, actual: actualIds.length, missing, unexpected, duplicate: [...new Set(duplicate)], errors };
}

function splitPlanToMarkdown(plan) {
  const lines = [
    '# Design Hub 分檔計畫', '',
    `- 來源檔案：${plan.sourceFileName || '—'}`, `- 來源 Page：${plan.sourcePage}`, `- 產生器：v${plan.pluginVersion}`,
    `- 畫面：${plan.summary.assets}；families：${plan.summary.families}；分檔：${plan.shardCount}`, '',
    '> 同一 canonicalFamilyId 必須完整留在同一分檔。請先複製、逐檔驗證通過，再刪除原檔內容。', ''
  ];
  for (const shard of plan.shards || []) {
    lines.push(`## ${shard.shardId} — ${shard.suggestedFileName}`, '', `- 資產：${shard.assetCount}`, `- families：${shard.familyCount}`, `- 估算負載：${shard.estimatedWeight}`, '');
    for (const family of shard.families || []) lines.push(`- \`${family.canonicalFamilyId}\`（${family.assetCount} 筆；${family.moduleZh} / ${family.moduleEn}）`);
    lines.push('');
  }
  return lines.join('\n');
}

async function planHubSplit(requestedShardCount) {
  const page = figma.root.children.find((item) => item.type === 'PAGE' && item.name === REFERENCE_SCREEN_PAGE);
  if (!page) throw new Error(`找不到 ${REFERENCE_SCREEN_PAGE}。請先初始化 Hub 或確認 Page 名稱。`);
  const records = await collectPageAssetRecords(page);
  const plan = buildHubSplitPlan(records, requestedShardCount, { sourceFileName: figma.root.name });
  await figma.clientStorage.setAsync(SPLIT_PLAN_KEY, plan);
  send({ type: 'hub-split-plan', plan, files: { 'hub-split-plan.json': JSON.stringify(plan, null, 2), 'hub-split-plan.md': splitPlanToMarkdown(plan) } });
}

async function validateCurrentHubShard(plan, shardId) {
  const currentPlan = plan || await figma.clientStorage.getAsync(SPLIT_PLAN_KEY);
  const page = figma.root.children.find((item) => item.type === 'PAGE' && item.name === REFERENCE_SCREEN_PAGE) || figma.currentPage;
  const records = await collectPageAssetRecords(page);
  const result = validateHubShardPlan(currentPlan, shardId, records);
  send({ type: 'hub-shard-validation', result, pageName: page.name });
}

async function selectHubShard(plan, shardId) {
  if (!plan || plan.format !== 'backoffice-design-hub-split-plan' || !Array.isArray(plan.shards)) throw new Error('分檔計畫格式不正確。');
  const shard = plan.shards.find((item) => item.shardId === shardId);
  if (!shard) throw new Error(`找不到分檔 ${shardId || '（未選擇）'}。`);
  const expectedFamilies = new Set((shard.families || []).map((family) => family.canonicalFamilyId));
  const page = figma.root.children.find((item) => item.type === 'PAGE' && item.name === REFERENCE_SCREEN_PAGE);
  if (!page) throw new Error(`找不到 ${REFERENCE_SCREEN_PAGE}。`);
  await page.loadAsync();
  const selected = [];
  const foundFamilies = new Set();
  const mixed = [];
  for (const node of page.children) {
    const records = [];
    collectKnowledgeRecords(page, node, records, 0);
    const nodeFamilies = new Set(records.filter((record) => record.kind === 'screen').map((record) => record.canonicalFamilyId || record.canonicalId).filter(Boolean));
    const matching = [...nodeFamilies].filter((familyId) => expectedFamilies.has(familyId));
    if (!matching.length) continue;
    const unrelated = [...nodeFamilies].filter((familyId) => !expectedFamilies.has(familyId));
    if (unrelated.length) { mixed.push(`${node.name}（混有 ${unrelated.join('、')}）`); continue; }
    selected.push(node);
    matching.forEach((familyId) => foundFamilies.add(familyId));
  }
  const missingFamilies = [...expectedFamilies].filter((familyId) => !foundFamilies.has(familyId));
  if (mixed.length || missingFamilies.length) {
    const details = [];
    if (mixed.length) details.push(`有 ${mixed.length} 個外框混入其他 family：${mixed.slice(0, 5).join('；')}`);
    if (missingFamilies.length) details.push(`找不到 ${missingFamilies.length} 個 family：${missingFamilies.slice(0, 8).join('、')}`);
    throw new Error(`無法安全選取 ${shardId}。${details.join('；')}。請先在 05 Page 執行「重新排版目前 Page」後再試。`);
  }
  if (!selected.length) throw new Error(`${shardId} 沒有可選取的功能 Section。`);
  await figma.setCurrentPageAsync(page);
  figma.currentPage.selection = selected;
  figma.viewport.scrollAndZoomIntoView([selected[0]]);
  send({ type: 'hub-shard-selected', shardId, sections: selected.length, families: foundFamilies.size, assets: shard.assetCount });
}

// A downloaded five-file plan used to be a read-only report.  These helpers turn it into a
// safe execution queue for the file that is currently open.  The plugin still cannot write
// into another Figma file, so the last cross-file step remains intentionally explicit:
// select a batch here, copy it, switch to the shown destination Page, then paste.
function normalizeRebalancePlan(plan) {
  if (!plan || plan.format !== 'backoffice-design-hub-five-file-rebalance-plan' || !Array.isArray(plan.actions)) {
    throw new Error('重整計畫格式不正確；請選擇 five-file-rebalance-plan.json。');
  }
  const seen = new Set();
  const actions = [];
  for (const raw of plan.actions) {
    const familyId = String(raw && (raw.familyId || raw.canonicalFamilyId) || '').trim();
    const fromFile = kebabCase(raw && raw.fromFile || '');
    const toFile = kebabCase(raw && raw.toFile || '');
    if (!familyId || !fromFile || !toFile || fromFile === 'unnamed' || toFile === 'unnamed' || fromFile === toFile) continue;
    const action = raw.action === 'remove-duplicate-after-verify' ? raw.action : 'move-family';
    const key = [familyId, fromFile, toFile, action].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    actions.push({
      ...raw,
      familyId,
      fromFile,
      toFile,
      action,
      variants: Math.max(0, Math.floor(Number(raw.variants) || 0))
    });
  }
  return { ...plan, actions };
}

// Cleanup is enabled only when a freshly exported target manifest proves that it contains
// every source canonical id or every source variant tuple. A raw variant-count comparison is
// deliberately not enough: two families can have the same number of variants but represent
// different states.
function verifyCleanupAction(action) {
  const unique = (values) => [...new Set((Array.isArray(values) ? values : []).map((value) => String(value || '').trim()).filter(Boolean))];
  const sourceIds = unique(action && action.sourceCanonicalIds);
  const targetIds = new Set(unique(action && action.targetCanonicalIds));
  if (sourceIds.length && sourceIds.every((value) => targetIds.has(value))) {
    return { complete: true, method: 'canonical-id', matched: sourceIds.length, expected: sourceIds.length };
  }
  const sourceKeys = unique(action && action.sourceVariantKeys);
  const targetKeys = new Set(unique(action && action.targetVariantKeys));
  if (sourceKeys.length && sourceKeys.every((value) => targetKeys.has(value))) {
    return { complete: true, method: 'variant-key', matched: sourceKeys.length, expected: sourceKeys.length };
  }
  return {
    complete: false,
    method: sourceIds.length || sourceKeys.length ? 'coverage-mismatch' : 'manifest-too-old',
    matched: 0,
    expected: sourceIds.length || sourceKeys.length || Math.max(0, Math.floor(Number(action && action.variants) || 0))
  };
}

function rebalanceActionsForFile(plan, fileCode) {
  const normalized = normalizeRebalancePlan(plan);
  const code = kebabCase(fileCode || '');
  return normalized.actions.filter((action) => action.fromFile === code);
}

function familyIdForMigrationRecord(record) {
  return String(record && (record.canonicalFamilyId || record.canonicalId) || '').trim();
}

function collectSafeRebalanceCandidates(page, node, assignments, output, blocked, depth) {
  depth = depth || 0;
  if (!node || depth > 80) return;
  const records = [];
  collectKnowledgeRecords(page, node, records, 0);
  if (!records.length) return;
  const allFamilies = [...new Set(records.map(familyIdForMigrationRecord).filter(Boolean))];
  const matchingFamilies = allFamilies.filter((familyId) => assignments.has(familyId));
  if (!matchingFamilies.length) return;
  const targetFiles = [...new Set(matchingFamilies.map((familyId) => assignments.get(familyId).toFile))];
  const unrelatedFamilies = allFamilies.filter((familyId) => !assignments.has(familyId));

  // Select the highest container only when everything indexed inside it is moving to the same
  // destination. This preserves headers/backgrounds around a family but refuses to carry an
  // unrelated family along by accident.
  if (targetFiles.length === 1 && unrelatedFamilies.length === 0 && node.type !== 'TEXT') {
    output.push({
      nodeId: node.id,
      nodeName: node.name,
      pageName: page.name,
      toFile: targetFiles[0],
      families: matchingFamilies,
      assetCount: records.filter((record) => assignments.has(familyIdForMigrationRecord(record))).length,
      kinds: [...new Set(records.map((record) => record.kind).filter(Boolean))]
    });
    return;
  }

  if ('children' in node && Array.isArray(node.children) && node.children.length) {
    const before = output.length;
    for (const child of node.children) collectSafeRebalanceCandidates(page, child, assignments, output, blocked, depth + 1);
    if (output.length > before) return;
  }
  for (const familyId of matchingFamilies) {
    blocked.push({ familyId, nodeId: node.id, nodeName: node.name, pageName: page.name, toFile: assignments.get(familyId).toFile, reason: targetFiles.length > 1 ? '同一外框混有不同目標檔案' : `外框另含未列入本次遷移的 family：${unrelatedFamilies.slice(0, 5).join('、')}` });
  }
}

async function analyzeRebalancePlan(plan) {
  const profile = readFileProfile();
  const normalized = normalizeRebalancePlan(plan);
  const sourceActions = rebalanceActionsForFile(normalized, profile.fileCode);
  const moveActions = sourceActions.filter((action) => action.action === 'move-family');
  const cleanupActions = sourceActions.filter((action) => action.action === 'remove-duplicate-after-verify').map((action) => ({ ...action, verification: verifyCleanupAction(action) }));
  const verifiedCleanupActions = cleanupActions.filter((action) => action.verification.complete);
  const assignments = new Map(moveActions.map((action) => [action.familyId, action]));
  const cleanupAssignments = new Map(verifiedCleanupActions.map((action) => [action.familyId, action]));
  if (!sourceActions.length) {
    send({ type: 'rebalance-analysis', fileCode: profile.fileCode, batches: [], missingFamilies: [], blocked: [], cleanupActions: [], expectedFamilies: 0, message: '目前檔案沒有待執行的重整項目。' });
    return;
  }

  const pages = figma.root.children.filter((page) => page.type === 'PAGE' && isHubAssetPageName(page.name));
  const candidates = [];
  const cleanupCandidates = [];
  const blocked = [];
  const cleanupBlocked = [];
  let done = 0;
  for (const page of pages) {
    await page.loadAsync();
    // Archived content is intentionally retained for rollback, but must never re-enter a later
    // move/cleanup queue.
    if (page.name !== '99_淘汰 / Deprecated') {
      for (const node of page.children) {
        collectSafeRebalanceCandidates(page, node, assignments, candidates, blocked, 0);
        collectSafeRebalanceCandidates(page, node, cleanupAssignments, cleanupCandidates, cleanupBlocked, 0);
      }
    }
    done += 1;
    send({ type: 'rebalance-analysis-progress', done, total: pages.length, pageName: page.name });
    // Yield between Pages so a large file keeps repainting the plugin instead of appearing hung.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const foundFamilies = new Set(candidates.flatMap((candidate) => candidate.families));
  const uniqueBlockedMap = new Map();
  for (const item of blocked) if (!uniqueBlockedMap.has(`${item.familyId}|${item.toFile}`)) uniqueBlockedMap.set(`${item.familyId}|${item.toFile}`, item);
  const uniqueBlocked = [...uniqueBlockedMap.values()];
  const blockedFamilies = new Set(uniqueBlocked.map((item) => item.familyId));
  const missingFamilies = moveActions.filter((action) => !foundFamilies.has(action.familyId) && !blockedFamilies.has(action.familyId)).map((action) => ({ familyId: action.familyId, toFile: action.toFile, displayNameZh: action.displayNameZh || '', expectedVariants: action.variants || 0 }));
  const groups = new Map();
  for (const candidate of candidates) {
    const key = [candidate.toFile, candidate.pageName].join('|');
    if (!groups.has(key)) groups.set(key, { id: key, toFile: candidate.toFile, sourcePage: candidate.pageName, destinationPage: candidate.pageName, nodes: [], families: new Set(), assetCount: 0 });
    const group = groups.get(key);
    group.nodes.push(candidate);
    candidate.families.forEach((familyId) => group.families.add(familyId));
    group.assetCount += candidate.assetCount;
  }
  const batches = [...groups.values()].map((group) => ({ ...group, families: [...group.families].sort(), nodes: group.nodes.sort((a, b) => a.nodeName.localeCompare(b.nodeName)) })).sort((a, b) => a.toFile.localeCompare(b.toFile) || a.sourcePage.localeCompare(b.sourcePage));
  const cleanupGroups = new Map();
  for (const candidate of cleanupCandidates) {
    const key = [candidate.toFile, candidate.pageName].join('|');
    if (!cleanupGroups.has(key)) cleanupGroups.set(key, { id: key, toFile: candidate.toFile, sourcePage: candidate.pageName, destinationPage: '99_淘汰 / Deprecated', nodes: [], families: new Set(), assetCount: 0 });
    const group = cleanupGroups.get(key);
    group.nodes.push(candidate);
    candidate.families.forEach((familyId) => group.families.add(familyId));
    group.assetCount += candidate.assetCount;
  }
  const cleanupBatches = [...cleanupGroups.values()].map((group) => ({ ...group, families: [...group.families].sort(), nodes: group.nodes.sort((a, b) => a.nodeName.localeCompare(b.nodeName)) })).sort((a, b) => a.toFile.localeCompare(b.toFile) || a.sourcePage.localeCompare(b.sourcePage));
  const cleanupBlockedMap = new Map();
  for (const item of cleanupBlocked) if (!cleanupBlockedMap.has(`${item.familyId}|${item.toFile}`)) cleanupBlockedMap.set(`${item.familyId}|${item.toFile}`, item);
  send({
    type: 'rebalance-analysis',
    fileCode: profile.fileCode,
    planGeneratedAt: normalized.generatedAt || '',
    expectedFamilies: moveActions.length,
    batches,
    cleanupBatches,
    missingFamilies,
    blocked: uniqueBlocked,
    cleanupActions,
    cleanupBlocked: [...cleanupBlockedMap.values()],
    unverifiedCleanupActions: cleanupActions.filter((action) => !action.verification.complete),
    message: `已依 ${profile.fileCode} 建立 ${batches.length} 組可搬移批次與 ${cleanupBatches.length} 組安全清理批次。`
  });
}

async function selectRebalanceNodes(nodeIds, pageName) {
  const uniqueIds = [...new Set((nodeIds || []).filter(Boolean))];
  if (!uniqueIds.length) throw new Error('這個批次沒有可選取的節點。');
  const selected = [];
  let targetPage = null;
  for (const nodeId of uniqueIds) {
    const node = await figma.getNodeByIdAsync(nodeId);
    if (!node || node.type === 'PAGE' || node.type === 'DOCUMENT') continue;
    const page = ownerPage(node);
    if (!page) continue;
    if (!targetPage) targetPage = page;
    if (page.id !== targetPage.id) throw new Error('同一批次不能跨 Page 選取，請重新分析遷移工作區。');
    selected.push(node);
  }
  if (!selected.length || !targetPage) throw new Error('找不到這批節點，可能已經搬移；請重新分析目前檔案。');
  if (pageName && targetPage.name !== pageName) throw new Error(`節點現在位於 ${targetPage.name}，與原批次 ${pageName} 不同；請重新分析。`);
  await figma.setCurrentPageAsync(targetPage);
  figma.currentPage.selection = selected;
  try { figma.viewport.scrollAndZoomIntoView([selected[0]]); } catch (_) {}
  figma.notify(`已選取 ${selected.length} 個最外層節點。請複製後貼到目標檔案的「${targetPage.name}」。`);
  send({ type: 'rebalance-nodes-selected', pageName: targetPage.name, nodes: selected.length });
}

function componentNodesInSubtree(root, output, depth) {
  if (!root || (depth || 0) > 80) return output;
  if (root.type === 'COMPONENT') output.push(root);
  if ('children' in root) for (const child of root.children) componentNodesInSubtree(child, output, (depth || 0) + 1);
  return output;
}

function nodeIsInsideAny(node, ancestorIds) {
  let current = node;
  while (current && current.type !== 'DOCUMENT') {
    if (ancestorIds.has(current.id)) return true;
    current = current.parent;
  }
  return false;
}

async function archiveRebalanceNodes(nodeIds, pageName, toFile, familyIds) {
  const uniqueIds = [...new Set((nodeIds || []).filter(Boolean))];
  if (!uniqueIds.length) throw new Error('這個安全清理批次沒有節點。');
  const nodes = [];
  for (const nodeId of uniqueIds) {
    const node = await figma.getNodeByIdAsync(nodeId);
    if (!node || node.type === 'PAGE' || node.type === 'DOCUMENT') continue;
    const page = ownerPage(node);
    if (!page || page.name === '99_淘汰 / Deprecated') continue;
    if (pageName && page.name !== pageName) throw new Error(`節點現在位於 ${page.name}，與原批次 ${pageName} 不同；請重新分析。`);
    nodes.push(node);
  }
  if (!nodes.length) throw new Error('找不到這批來源節點；可能已移到 99_淘汰，請重新分析。');

  // Moving a local component master to the archive Page keeps its instances connected. Report
  // external uses so the UI can explicitly warn that the archived master must not be deleted.
  const movingIds = new Set(nodes.map((node) => node.id));
  let externalInstances = 0;
  const seenComponents = new Set();
  for (const node of nodes) {
    for (const component of componentNodesInSubtree(node, [], 0)) {
      if (seenComponents.has(component.id) || typeof component.getInstancesAsync !== 'function') continue;
      seenComponents.add(component.id);
      let instances = [];
      try { instances = await component.getInstancesAsync(); } catch (_) { instances = []; }
      externalInstances += instances.filter((instance) => !nodeIsInsideAny(instance, movingIds)).length;
    }
  }

  let archivePage = figma.root.children.find((page) => page.type === 'PAGE' && page.name === '99_淘汰 / Deprecated');
  if (!archivePage) {
    archivePage = figma.createPage();
    archivePage.name = '99_淘汰 / Deprecated';
  }
  await archivePage.loadAsync();
  const existing = archivePage.children.filter((child) => !movingIds.has(child.id));
  const maxBottom = existing.reduce((value, child) => Math.max(value, Number(child.y || 0) + Number(child.height || 0)), 0);
  let x = 0;
  let y = maxBottom ? maxBottom + 240 : 0;
  let rowHeight = 0;
  const fontCache = new Map();
  const moved = [];
  const skipped = [];
  for (const node of nodes) {
    try {
      const failed = await preloadFontsForSubtree(node, fontCache);
      if (failed.length) {
        skipped.push({ nodeId: node.id, nodeName: node.name, reason: `缺少字型：${failed.slice(0, 3).map((font) => `${font.family} ${font.style}`).join('、')}` });
        continue;
      }
      node.setPluginData('bdhmRebalanceArchive', JSON.stringify({ archivedAt: new Date().toISOString(), fromPage: pageName || ownerPage(node)?.name || '', targetFile: kebabCase(toFile || ''), familyIds: Array.isArray(familyIds) ? familyIds : [] }));
      archivePage.appendChild(node);
      if (x > 12000) { x = 0; y += rowHeight + 180; rowHeight = 0; }
      node.x = x;
      node.y = y;
      x += Number(node.width || 0) + 160;
      rowHeight = Math.max(rowHeight, Number(node.height || 0));
      moved.push(node);
    } catch (error) {
      skipped.push({ nodeId: node.id, nodeName: node.name, reason: String(error && error.message || error) });
    }
  }
  invalidateAssetRecordCache();
  if (moved.length) {
    await figma.setCurrentPageAsync(archivePage);
    figma.currentPage.selection = moved;
    try { figma.viewport.scrollAndZoomIntoView([moved[0]]); } catch (_) {}
  }
  figma.notify(`已把 ${moved.length} 個來源外框移到 99_淘汰${externalInstances ? `；保留 ${externalInstances} 個元件實例連線` : ''}`);
  send({ type: 'rebalance-nodes-archived', nodeIds: moved.map((node) => node.id), nodes: moved.length, skipped, externalInstances, targetFile: kebabCase(toFile || '') });
}

function sourceNodeIdForRecord(record) {
  if (record && record.sourceRef && record.sourceRef.nodeId) return record.sourceRef.nodeId;
  const match = String(record && record.legacySource || '').match(/(\d+:\d+)$/);
  return match ? match[1] : '';
}

function sourceKey(fileName, pageName, nodeId) {
  return [fileName || '', pageName || '', nodeId || ''].join('|');
}

function sourceKeysForRecord(record) {
  const nodeId = sourceNodeIdForRecord(record);
  if (!nodeId) return [];
  const ref = record && record.sourceRef || {};
  const keys = [sourceKey('', '', nodeId)];
  if (ref.fileName || ref.pageName) keys.unshift(sourceKey(ref.fileName, ref.pageName, nodeId));
  return keys;
}

async function reconcileReviewWithHub(review, records) {
  review = normalizeReview(review);
  const screenRows = (review.screens || []).filter((r) => ['keep', 'variant'].includes(r.action));
  const componentRows = (review.components || []).filter((r) => r.action === 'migrate');
  const choices = { screens: screenRows.map((r) => r.nodeId), components: componentRows.map((r) => r.nodeId) };
  const plan = await buildMigrationIdentityPlan(review.feature || {}, review, choices);
  const bySource = new Map();
  for (const record of records || []) {
    for (const key of sourceKeysForRecord(record)) {
      if (!bySource.has(key)) bySource.set(key, []);
      bySource.get(key).push(record);
    }
  }
  const issues = [];
  const compare = (field, expected, actual, row, record) => {
    if (expected == null || expected === '' || expected === 'unknown') return;
    if (String(expected) !== String(actual == null ? '' : actual)) issues.push({
      severity: 'error', rule: `${field}-mismatch`, nodeId: row.nodeId, hubNodeId: record.nodeId,
      expected, actual: actual == null ? '' : actual,
      message: `${row.nodeId} 的 ${field} 預期為「${expected}」，Hub 實際為「${actual == null ? '' : actual}」`
    });
  };
  for (const [kind, rows, map] of [['screen', screenRows, plan.screens], ['component', componentRows, plan.components]]) {
    for (const row of rows) {
      const scopedKey = sourceKey(review.source && review.source.fileName, review.source && review.source.pageName, row.nodeId);
      const matches = bySource.get(scopedKey) || bySource.get(sourceKey('', '', row.nodeId)) || [];
      if (!matches.length) {
        issues.push({ severity: 'error', rule: 'missing-hub-mapping', nodeId: row.nodeId, message: `${kind} ${row.nodeId} 在 Hub 找不到來源映射，可能尚未建立／套用整理。` });
        continue;
      }
      if (matches.length > 1) issues.push({ severity: 'error', rule: 'source-mapped-multiple-times', nodeId: row.nodeId, hubNodeIds: matches.map((r) => r.nodeId), message: `${kind} ${row.nodeId} 被映射到 ${matches.length} 個 Hub 節點。` });
      const identity = map.get(row.nodeId) || {};
      for (const record of matches) {
        compare('kind', kind, record.kind, row, record);
        compare('canonicalId', identity.canonicalId, record.canonicalId, row, record);
        compare('canonicalFamilyId', identity.familyId, record.canonicalFamilyId, row, record);
        if (kind === 'screen') {
          compare('viewport', row.viewport, record.viewport, row, record);
          compare('theme', row.theme, record.theme, row, record);
          compare('state', row.state || 'default', record.state || 'default', row, record);
          compare('pageType', row.pageType || review.feature.pageType, record.pageType, row, record);
        }
        if (!record.functionSummary || !String(record.functionSummary).trim()) issues.push({ severity: 'warning', rule: 'missing-function-summary', nodeId: row.nodeId, hubNodeId: record.nodeId, message: `${kind} ${row.nodeId} 在 Hub 缺少功能說明。` });
        else if (row.functionSummary && String(row.functionSummary).replace(/\s+/g, ' ').trim() !== String(record.functionSummary).replace(/\s+/g, ' ').trim()) {
          issues.push({ severity: 'warning', rule: 'function-summary-changed', nodeId: row.nodeId, hubNodeId: record.nodeId, expected: row.functionSummary, actual: record.functionSummary, message: `${kind} ${row.nodeId} 的功能說明在 Review 與 Hub 不同；可能是人工修正，也可能是功能映射錯位，請確認。` });
        }
      }
    }
  }
  const hubAudit = auditHubRecords(records || []);
  issues.push(...hubAudit.issues.map((i) => ({ ...i, source: 'hub-structure' })));
  return {
    generatedAt: new Date().toISOString(),
    feature: review.feature || {}, expected: { screens: screenRows.length, components: componentRows.length },
    mapped: new Set((records || []).map((r) => r.nodeId)).size,
    errors: issues.filter((i) => i.severity === 'error'), warnings: issues.filter((i) => i.severity === 'warning'), issues
  };
}

function reconciliationToMarkdown(result) {
  const lines = [
    '# Source ↔ Hub Reconciliation', '',
    `- Feature: ${result.feature.nameZh || '—'} / ${result.feature.nameEn || '—'}`,
    `- canonicalId: \`${result.feature.canonicalId || '—'}\``,
    `- Expected: ${result.expected.screens} screens / ${result.expected.components} components`,
    `- Errors: ${result.errors.length}`,
    `- Warnings: ${result.warnings.length}`, '',
    '## Issues', ''
  ];
  if (!result.issues.length) lines.push('- 無；來源 Review 與目前 Hub metadata 一致。');
  else for (const issue of result.issues) lines.push(`- [${issue.severity}] ${issue.rule}: ${issue.message}`);
  return lines.join('\n') + '\n';
}

async function reconcileLastReview() {
  const review = await figma.clientStorage.getAsync('bdhm-last-valid-review');
  if (!review || !review.feature) throw new Error('目前沒有可對帳的 Review。請先完成一次「頁面資訊化 → 貼回 GPT 回覆 → 擷取並驗證」。');
  const records = await collectAllAssetRecords();
  const result = await reconcileReviewWithHub(review, records);
  send({ type: 'reconciliation-result', result, files: {
    'source-hub-reconciliation.md': reconciliationToMarkdown(result),
    'source-hub-reconciliation.json': JSON.stringify(result, null, 2)
  } });
}

function ownerPage(node) {
  let current = node;
  while (current && current.type !== 'PAGE') current = current.parent;
  return current;
}

// Jump-to-node for the 資產總覽 browser: switch to the node's own Page (required under
// documentAccess: "dynamic-page" — figma.currentPage cannot be assigned synchronously here),
// select it, and scroll/zoom the viewport onto it, so "找到該資產" is one click instead of
// hunting through the layers panel by eye.
async function locateNode(nodeId) {
  if (!nodeId) return;
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) {
    send({ type: 'error', message: '找不到這個節點，可能已被搬移、刪除或改到別的檔案，請重新「掃描全部資產」。' });
    return;
  }
  const page = ownerPage(node);
  if (page) {
    try { await figma.setCurrentPageAsync(page); } catch (_) { /* already current, or page inaccessible — continue anyway */ }
  }
  try { figma.currentPage.selection = [node]; } catch (_) {}
  try { figma.viewport.scrollAndZoomIntoView([node]); } catch (_) {}
  figma.notify(`已定位到「${node.name}」`);
  send({ type: 'located', nodeId });
}

// Resolves a "duplicate canonicalId" warning from 資產總覽 WITHOUT deleting or moving either
// asset — two Hub nodes sharing the same canonicalId are usually not actual duplicates, just
// two independently-migrated assets whose names happened to kebab-case to the same id. This
// simply retags one node with a new, unique canonicalId in place, keeping every other channel
// (layer name prefix, native .description) that already carries the OLD id in sync so nothing
// is left half-renamed.
async function renameCanonicalId(nodeId, rawCanonicalId) {
  const newId = kebabCase(rawCanonicalId);
  if (!rawCanonicalId || !String(rawCanonicalId).trim() || newId === 'unnamed') throw new Error('請輸入有效的 canonicalId。');
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error('找不到這個節點，可能已被搬移、刪除或改到別的檔案，請重新「掃描全部資產」。');
  const meta = readMetadata(node);
  if (meta.kind !== 'screen' && meta.kind !== 'component') throw new Error('這個節點不是已標記的畫面或元件，無法在這裡重新命名 canonicalId。');
  const oldId = meta.canonicalId || '';
  if (oldId === newId) { send({ type: 'error', message: '新的 canonicalId 與目前相同，未變更。' }); return; }
  // If this node was the sole member of its own family (the common case for a plain rename),
  // its canonicalFamilyId should move together with it. If it's actually one variant among
  // several real siblings (a shared canonicalFamilyId different from its own canonicalId),
  // leave the family id alone — only this one variant's own identity is changing.
  const newFamilyId = (!meta.canonicalFamilyId || meta.canonicalFamilyId === oldId) ? newId : meta.canonicalFamilyId;
  writeMetadata(node, { canonicalId: newId, canonicalFamilyId: newFamilyId });
  // Keep the Figma-native "[canonicalId] ..." layer-name prefix (written by applyOrganization)
  // in sync — it's the one channel that stays visible to Figma MCP/Dev Mode without this
  // plugin's own pluginData or the MD export.
  if (/^\[[^\]]*\]\s*/.test(node.name || '')) {
    setNameIfChanged(node, node.name.replace(/^\[[^\]]*\]\s*/, `[${newId}] `));
  }
  // Same idea for the native .description on components — only rewrite it if it still looks
  // like something THIS plugin generated (starts with the OLD canonicalId's own bracket), so a
  // description someone edited by hand afterwards is never silently overwritten.
  if ((node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') && typeof node.description === 'string' && node.description.startsWith(`[${oldId}]`)) {
    try {
      setDescriptionIfChanged(node, buildComponentDescription({
        canonicalId: newId, canonicalFamilyId: newFamilyId, displayNameZh: meta.displayNameZh, displayNameEn: meta.displayNameEn,
        functionSummary: meta.functionSummary, sourceLayer: meta.sourceLayer, status: meta.status
      }));
    } catch (_) { /* remote/locked component contexts may reject writes — non-fatal */ }
  }
  figma.notify(`已將「${meta.displayNameZh || node.name}」的 canonicalId 改為「${newId}」。`);
  await scanAssetIndex();
}

// Lets a maintainer repair missing/outdated functional descriptions in place from the Asset
// Overview. Screens have no Figma-native description field, so pluginData is their canonical
// source; components additionally mirror the value into the standardized native Description
// that Figma's Assets panel, Dev Mode and MCP can read. A hand-written non-BDHM description is
// deliberately preserved instead of being silently replaced.
function validateFunctionSummary(rawSummary) {
  const summary = String(rawSummary || '').trim();
  if (!summary) throw new Error('功能說明不可留空。請用白話文寫出這個畫面／元件做什麼、給誰使用。');
  return summary;
}

function saveFunctionSummaryToNode(node, meta, summary) {
  if (meta.kind !== 'screen' && meta.kind !== 'component') throw new Error('這個節點不是已標記的畫面或元件，請先經過 Intake 整理。');
  writeMetadata(node, { functionSummary: summary });
  let nativeDescriptionUpdated = false;
  let nativeDescriptionPreserved = false;
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
    const current = typeof node.description === 'string' ? node.description.trim() : '';
    const marker = '\n\n--- Backoffice Design Hub ---\n';
    const managedDescription = !current || current.startsWith(`[${meta.canonicalId || ''}]`) || /\nsourceLayer:\s*/.test(current);
    try {
      if (current.includes(marker)) {
        const handwritten = current.slice(0, current.indexOf(marker)).trim();
        setDescriptionIfChanged(node, `${handwritten}${marker}${buildComponentDescription({ ...meta, functionSummary: summary })}`);
        nativeDescriptionUpdated = true;
        nativeDescriptionPreserved = Boolean(handwritten);
      } else if (managedDescription) {
        setDescriptionIfChanged(node, buildComponentDescription({ ...meta, functionSummary: summary }));
        nativeDescriptionUpdated = true;
      } else {
        setDescriptionIfChanged(node, `${current}${marker}${buildComponentDescription({ ...meta, functionSummary: summary })}`);
        nativeDescriptionUpdated = true;
        nativeDescriptionPreserved = true;
      }
    } catch (_) { /* remote/locked component contexts may reject writes — metadata still saved */ }
  }
  return { nativeDescriptionUpdated, nativeDescriptionPreserved };
}

async function updateFunctionSummary(nodeId, rawSummary) {
  const summary = validateFunctionSummary(rawSummary);
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error('找不到這個節點，可能已被搬移、刪除或改到別的檔案，請重新「掃描全部資產」。');
  const meta = readMetadata(node);
  const result = saveFunctionSummaryToNode(node, meta, summary);

  await scanAssetIndex();
  figma.notify(`已更新「${meta.displayNameZh || node.name}」的功能說明。`);
  send({ type: 'function-summary-updated', nodeId, functionSummary: summary, count: 1, ...result });
}

async function updateFamilyFunctionSummary(nodeId, rawSummary) {
  const summary = validateFunctionSummary(rawSummary);
  const anchor = await figma.getNodeByIdAsync(nodeId);
  if (!anchor) throw new Error('找不到這個節點，可能已被搬移、刪除或改到別的檔案，請重新「掃描全部資產」。');
  const anchorMeta = readMetadata(anchor);
  if (anchorMeta.kind !== 'screen' && anchorMeta.kind !== 'component') throw new Error('這個節點不是已標記的畫面或元件，請先經過 Intake 整理。');
  const familyId = anchorMeta.canonicalFamilyId || anchorMeta.canonicalId;
  if (!familyId) throw new Error('這個資產沒有 canonicalFamilyId，請先在整理預覽修正 family。');

  const records = await collectAllAssetRecords();
  const matches = records.filter((record) => (record.canonicalFamilyId || record.canonicalId) === familyId);
  let count = 0;
  let nativeDescriptionUpdated = false;
  let nativeDescriptionPreserved = false;
  for (const record of matches) {
    const node = await figma.getNodeByIdAsync(record.nodeId);
    if (!node) continue;
    const meta = readMetadata(node);
    const result = saveFunctionSummaryToNode(node, meta, summary);
    count += 1;
    nativeDescriptionUpdated = nativeDescriptionUpdated || result.nativeDescriptionUpdated;
    nativeDescriptionPreserved = nativeDescriptionPreserved || result.nativeDescriptionPreserved;
  }
  if (!count) throw new Error('找不到同一 family 的可更新資產，請重新「掃描全部資產」。');
  await scanAssetIndex();
  figma.notify(`已更新 family「${familyId}」的 ${count} 筆功能說明。`);
  send({ type: 'function-summary-updated', nodeId, familyId, functionSummary: summary, count, nativeDescriptionUpdated, nativeDescriptionPreserved });
}

// `viewport=unknown` has historically meant "nobody has classified this yet". That is
// different from a deliberately device-open showcase that contains several breakpoints, or a
// reusable asset whose behavior is genuinely device-agnostic. Keep the schema-compatible
// viewport value (`unknown`) and record the reviewed meaning separately in viewportScope.
// This lets governance clear the warning without inventing non-schema viewport values such as
// `responsive` or `all`, and lets the user repair the metadata directly from Asset Overview.
async function updateVariantMetadata(nodeId, viewportChoice, theme) {
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node) throw new Error('找不到這個節點，請重新掃描目前 Page。');
  const meta = readMetadata(node);
  if (meta.kind !== 'screen' && meta.kind !== 'component') throw new Error('這個節點不是已標記的畫面或元件。');

  const allowedThemes = ['light', 'dark', 'both', 'variables', 'unknown'];
  if (!allowedThemes.includes(theme)) throw new Error('Theme 必須是 light、dark、both、variables 或 unknown。');
  const choice = String(viewportChoice || 'unknown');
  const knownViewport = ['desktop', 'tablet', 'mobile'].includes(choice);
  const confirmedOpenScope = ['multi-device', 'device-agnostic'].includes(choice);
  if (!knownViewport && !confirmedOpenScope && choice !== 'unknown') throw new Error('裝置設定不正確。');
  const viewport = knownViewport ? choice : 'unknown';
  const viewportScope = knownViewport ? 'single-device' : confirmedOpenScope ? choice : 'unconfirmed';
  const state = meta.state || 'default';
  writeMetadata(node, { viewport, viewportScope, theme, themeSupport: theme, variantKey: `${viewport}|${theme}|${state}` });

  const updateRecord = (record) => record.nodeId === nodeId
    ? { ...record, viewport, viewportScope, theme, themeSupport: theme, variantKey: `${viewport}|${theme}|${state}` }
    : record;
  const sourceRecords = latestAssetIndexRecords.length
    ? latestAssetIndexRecords
    : await collectPageAssetRecords(ownerPage(node) || figma.currentPage);
  const updatedRecords = sourceRecords.map(updateRecord);
  latestAssetIndexRecords = updatedRecords;
  if (assetRecordCache && Array.isArray(assetRecordCache.records)) {
    assetRecordCache = { ...assetRecordCache, records: assetRecordCache.records.map(updateRecord), updatedAt: Date.now() };
  }
  const governance = analyzeAssetGovernance(updatedRecords);
  const pageCounts = {};
  for (const record of governance.records) pageCounts[record.page] = (pageCounts[record.page] || 0) + 1;
  send({ type: 'asset-index', records: governance.records, count: governance.records.length, pageCounts, duplicateCanonicalIds: findDuplicateCanonicalIds(updatedRecords), audit: governance.audit, governance: governance.summary });
  const viewportLabel = viewportScope === 'multi-device' ? '複數裝置' : viewportScope === 'device-agnostic' ? '與裝置無關' : viewport;
  figma.notify(`已更新裝置／Theme：${viewportLabel} · ${theme}`);
  send({ type: 'variant-metadata-updated', nodeId, viewport, viewportScope, theme, remainingAffected: governance.summary.affected });
}

async function setFamilyAiUsage(familyId, aiUsage) {
  if (!familyId) throw new Error('缺少 canonicalFamilyId，無法批次標記。');
  return setFamiliesAiUsage([familyId], aiUsage);
}

async function setFamiliesAiUsage(familyIds, aiUsage) {
  const requested = new Set((familyIds || []).filter(Boolean));
  if (!requested.size) throw new Error('沒有可批次標記的 Family。');
  if (!['allowed', 'reference-only', 'blocked'].includes(aiUsage)) throw new Error('AI 使用資格必須是 allowed、reference-only 或 blocked。');
  const records = latestAssetIndexRecords.length
    ? latestAssetIndexRecords
    : await collectAllAssetRecords({ useCache: true, cacheResult: true });
  const updatesFullFileCache = !!(assetRecordCache && records === assetRecordCache.records);
  const matches = records.filter((record) => requested.has(record.canonicalFamilyId || record.canonicalId));
  const missingBefore = matches.filter((record) => !['allowed', 'reference-only', 'blocked'].includes(record.aiUsage)).length;
  resetWriteStats();
  let count = 0;
  for (const record of matches) {
    const node = await figma.getNodeByIdAsync(record.nodeId);
    if (!node) continue;
    const meta = readMetadata(node);
    writeMetadata(node, { aiUsage });
    if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
      const current = typeof node.description === 'string' ? node.description.trim() : '';
      const marker = '\n\n--- Backoffice Design Hub ---\n';
      try {
        if (current.includes(marker)) {
          const handwritten = current.slice(0, current.indexOf(marker)).trim();
          setDescriptionIfChanged(node, `${handwritten}${marker}${buildComponentDescription({ ...meta, aiUsage })}`);
        } else if (!current || current.startsWith(`[${meta.canonicalId || ''}]`) || /\nsourceLayer:\s*/.test(current)) {
          setDescriptionIfChanged(node, buildComponentDescription({ ...meta, aiUsage }));
        }
      } catch (_) {}
    }
    count += 1;
  }
  if (!count) throw new Error('找不到指定 Family 的資產，請重新掃描全部資產。');
  // aiUsage is the only changed index field. Update the latest in-memory records and recompute
  // governance immediately instead of forcing another full-file scan for every dropdown edit.
  const updatedRecords = records.map((record) => requested.has(record.canonicalFamilyId || record.canonicalId) ? { ...record, aiUsage } : record);
  latestAssetIndexRecords = updatedRecords;
  if (updatesFullFileCache) assetRecordCache = { records: updatedRecords, updatedAt: Date.now(), fileName: figma.root.name };
  const governance = analyzeAssetGovernance(updatedRecords);
  const pageCounts = {};
  for (const record of governance.records) pageCounts[record.page] = (pageCounts[record.page] || 0) + 1;
  send({ type: 'asset-index', records: governance.records, count: governance.records.length, pageCounts, duplicateCanonicalIds: findDuplicateCanonicalIds(updatedRecords), audit: governance.audit, governance: governance.summary });
  const ws = writeStatsSummary();
  figma.notify(`已將 ${requested.size} 個 Family、共 ${count} 筆資產標記為 ${aiUsage}（${ws.text}）。`);
  send({ type: 'family-ai-usage-updated', familyId: requested.size === 1 ? [...requested][0] : '', familyCount: requested.size, aiUsage, count, written: ws.written, unchanged: ws.skipped, writeSummary: ws.text, missingBefore, remainingAffected: governance.summary.affected, remainingIssueCounts: governance.summary.issueCounts });
}

// Explicit governance approval for assets that have already been moved to their correct Hub
// Page. Page placement, AI eligibility, and review status are separate concerns: moving a
// candidate must never silently promote it, but a reviewer needs a safe way to promote the
// whole canonical Family without sending it back through Intake.
async function approveFamilies(familyIds) {
  const requested = new Set((familyIds || []).filter(Boolean));
  if (!requested.size) throw new Error('沒有可正式核准的 Family。');
  const records = latestAssetIndexRecords.length
    ? latestAssetIndexRecords
    : await collectAllAssetRecords({ useCache: true, cacheResult: true });
  const updatesFullFileCache = !!(assetRecordCache && records === assetRecordCache.records);
  const analyzed = analyzeAssetGovernance(records);
  const matches = analyzed.records.filter((record) => requested.has(record.canonicalFamilyId || record.canonicalId));
  if (!matches.length) throw new Error('找不到指定 Family 的資產，請重新掃描目前 Page 或全部資產。');

  const blockers = [];
  for (const record of matches) {
    const blockingIssues = (record.governanceIssues || []).filter((issue) => issue.severity === 'error' || issue.code === 'missing-function-summary');
    if (blockingIssues.length) blockers.push(`${record.displayNameZh || record.nodeName || record.nodeId}：${blockingIssues.map((issue) => issue.label).join('、')}`);
  }
  if (blockers.length) throw new Error(`正式核准前仍有阻擋問題：${blockers.slice(0, 8).join('；')}${blockers.length > 8 ? `；另有 ${blockers.length - 8} 筆` : ''}`);

  resetWriteStats();
  let count = 0;
  for (const record of matches) {
    const node = await figma.getNodeByIdAsync(record.nodeId);
    if (!node) continue;
    const meta = readMetadata(node);
    const approvedMeta = { ...meta, status: 'approved', needsHumanReview: false, reviewStatus: 'reviewed' };
    writeMetadata(node, { status: 'approved', needsHumanReview: false, reviewStatus: 'reviewed' });
    if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
      const current = typeof node.description === 'string' ? node.description.trim() : '';
      const marker = '\n\n--- Backoffice Design Hub ---\n';
      try {
        if (current.includes(marker)) {
          const handwritten = current.slice(0, current.indexOf(marker)).trim();
          setDescriptionIfChanged(node, `${handwritten}${marker}${buildComponentDescription(approvedMeta)}`);
        } else if (!current || current.startsWith(`[${meta.canonicalId || ''}]`) || /\nsourceLayer:\s*/.test(current)) {
          setDescriptionIfChanged(node, buildComponentDescription(approvedMeta));
        }
      } catch (_) {}
    }
    count += 1;
  }
  if (!count) throw new Error('指定 Family 的節點已不存在，請重新掃描資產。');

  const updatedRecords = records.map((record) => requested.has(record.canonicalFamilyId || record.canonicalId)
    ? { ...record, status: 'approved', needsHumanReview: false, reviewStatus: 'reviewed' }
    : record);
  latestAssetIndexRecords = updatedRecords;
  if (updatesFullFileCache) assetRecordCache = { records: updatedRecords, updatedAt: Date.now(), fileName: figma.root.name };
  const governance = analyzeAssetGovernance(updatedRecords);
  const pageCounts = {};
  for (const record of governance.records) pageCounts[record.page] = (pageCounts[record.page] || 0) + 1;
  send({ type: 'asset-index', records: governance.records, count: governance.records.length, pageCounts, duplicateCanonicalIds: findDuplicateCanonicalIds(updatedRecords), audit: governance.audit, governance: governance.summary });
  const ws = writeStatsSummary();
  figma.notify(`已正式核准 ${requested.size} 個 Family、共 ${count} 筆資產（${ws.text}）。`);
  send({ type: 'families-approved', familyCount: requested.size, count, written: ws.written, unchanged: ws.skipped, writeSummary: ws.text, remainingAffected: governance.summary.affected, remainingIssueCounts: governance.summary.issueCounts });
}

// --- 元件重用稽核 -------------------------------------------------------------------------
// Verifies whether an AI-generated screen actually reused real components (Hub-tagged local
// ones, or a published shared library) instead of just drawing something that LOOKS like one.
// The one thing an AI cannot fake by drawing a similar box: a real reused component is always
// an INSTANCE node whose getMainComponentAsync() resolves to a real master component with a
// real id/name/key. Self-reported "I used the Badge component" text is not evidence on its
// own — this walks the actual node graph, which is.

async function loadLibraryIndex() {
  const raw = await figma.clientStorage.getAsync('bdhm-library-index');
  return Array.isArray(raw) ? raw : [];
}

// Run this INSIDE the published shared component library file (not the Hub file) — it has no
// dependency on this plugin's own canonicalId tagging, since a library file's components are
// identified by their native, globally-unique Figma component `key`, not pluginData. Export
// the result and bring it into the Hub file's 稽核 tab so audits have real keys to match.
async function exportLibraryComponentIndex() {
  const list = [];
  function visit(node, pageName, depth) {
    if (!node || depth > 8) return;
    if (node.type === 'COMPONENT_SET') {
      // Each direct child of a Component Set is one individually selectable/instantiable
      // variant, and each gets its OWN Figma key once the set is published — this is
      // structurally different from "internal implementation" (e.g. an icon component nested
      // inside a single component), which is why plain COMPONENT below stops descending but
      // this does not. This matters a lot in practice: a shared library commonly keeps both an
      // original component and a modified derivative as two variants of the very same set
      // (e.g. a Header set with variant=Default vs variant=Modified) rather than as two
      // unrelated top-level components. `instance.getMainComponentAsync()` always resolves to
      // the specific variant actually used, never to the parent set — so if only the set were
      // recorded here, a real reuse of one of its variants would never match during 重用稽核,
      // and every one of them would be misreported as remote-unmatched.
      for (const variant of node.children || []) {
        if (variant.type !== 'COMPONENT') continue;
        list.push({ key: variant.key || '', name: variant.name, variantSet: node.name, description: (variant.description || node.description || ''), type: 'COMPONENT', page: pageName });
      }
      return;
    }
    if (node.type === 'COMPONENT') {
      list.push({ key: node.key || '', name: node.name, variantSet: '', description: node.description || '', type: node.type, page: pageName });
      return; // a component's own internals are implementation detail, not separate library entries
    }
    if ('children' in node) for (const child of node.children) visit(child, pageName, depth + 1);
  }
  for (const page of figma.root.children) {
    await page.loadAsync();
    for (const node of page.children) visit(node, page.name, 0);
  }
  send({
    type: 'library-index-export',
    components: list,
    count: list.length,
    fileName: figma.root.name,
    markdown: buildLibraryIndexMarkdown(list, figma.root.name)
  });
}

// A separate, human/AI-readable MD companion to the raw JSON above — meant to sit next to the
// Hub's own Markdown/JSON 智庫 in the same GitHub repo, NOT merge into them. It deliberately does not
// use canonicalId at all: this file only ever documents components identified by their native
// Figma `key`, which is a different identification system covering a different scope (the
// foundational/shared library) than the Hub's canonicalId system (product-specific screens and
// composed components). Re-running the export and overwriting this file in the repo is the same
// "always a full snapshot, safe to overwrite" contract as the Hub's own MD exports.
function buildLibraryIndexMarkdown(list, fileName) {
  const byPage = {};
  for (const c of list) { (byPage[c.page] = byPage[c.page] || []).push(c); }
  const pages = Object.keys(byPage).sort();
  const labelFor = (c) => (c.variantSet ? `${c.variantSet} / ${c.name}` : c.name);
  const rows = (items) => items
    .map((c) => `| ${labelFor(c)} | \`${c.key || '（未發佈，無 key）'}\` | ${c.variantSet ? `Variant，屬於 \`${c.variantSet}\`` : 'Component'} | ${(c.description || '⚠️ 尚未填寫 Description').replace(/\n/g, '<br>')} |`)
    .join('\n');
  const body = pages.length
    ? pages.map((p) => `### ${p}\n\n| 元件名稱 | Figma key | 類型 | Description |\n|---|---|---|---|\n${rows(byPage[p])}\n`).join('\n')
    : '目前沒有掃描到任何 Component / Component Set。\n';
  const missingKey = list.filter((c) => !c.key);
  const missingKeyWarning = missingKey.length
    ? `> ⚠️ 有 ${missingKey.length} 個元件沒有 Figma key（通常代表這個檔案還沒 Publish 成 Team Library，或這個元件是複製貼上進來的）。沒有 key 的元件無法在「重用稽核」中被可靠比對，請確認檔案已發佈。\n\n`
    : '';
  // A shared library commonly holds an original component AND a modified derivative side by
  // side (e.g. Header 母元件 vs Header 改過來的版本) — either as two variants of one set
  // (labelFor already disambiguates those via the set name) or as two unrelated top-level
  // components that happen to share a plain name. The latter is still matched correctly by key
  // during 重用稽核, but is easy for a human (or an AI just skimming this MD) to pick the wrong
  // one from — flag it explicitly rather than let two identically-labeled rows sit unexplained.
  const labelCounts = {};
  for (const c of list) labelCounts[labelFor(c)] = (labelCounts[labelFor(c)] || 0) + 1;
  const duplicateLabels = Object.keys(labelCounts).filter((label) => labelCounts[label] > 1);
  const duplicateLabelWarning = duplicateLabels.length
    ? `> ⚠️ 有 ${duplicateLabels.length} 個名稱重複出現在不只一個元件上（例如同一個元件的「母元件」與後來改過的版本，各自是獨立元件、各自有不同的 key）：${duplicateLabels.slice(0, 10).map((l) => `\`${l}\``).join('、')}${duplicateLabels.length > 10 ? '…' : ''}。key 不同、比對仍會正確，但光看名稱容易選錯——建議幫其中一個補上更好分辨的名稱或 Description（例如「Header（改版，事件管理專用）」），或至少在 Description 註明用途差異。\n\n`
    : '';
  return [
    '# 共用元件庫索引',
    '',
    `> 由 Backoffice Design Hub Manager 從「${fileName}」匯出。這份檔案記錄**共用元件庫本身有哪些基礎元件**（例如 badge、tooltip、顏色變體），識別方式是 Figma 原生、跨檔案穩定的 \`key\`，不是 Hub 的 \`canonicalId\`——兩套識別系統彼此獨立，這份索引與 Hub 的 Markdown/JSON 智庫並不衝突，建議放在同一個 repo 但視為獨立檔案，各自覆蓋更新即可。`,
    '',
    '## 這份索引跟 Hub 的 MD 智庫有什麼不同',
    '',
    '| | 共用元件庫索引（這份檔案） | Hub 智庫（`hub-manifest.json`、`hub-structure.md` 等） |',
    '|---|---|---|',
    '| 涵蓋範圍 | 共用元件庫檔案本身的基礎/原子元件 | Hub 檔案裡經過 Migration Pack／Intake 整理過的產品專屬畫面與組合元件 |',
    '| 識別碼 | Figma 原生 `key`（跨檔案穩定，但僅限已 Publish 的 Team Library） | 本插件寫入的 `canonicalId` / `canonicalFamilyId` |',
    '| 產生方式 | 在共用元件庫檔案裡執行「匯出目前檔案元件清單」 | 在 Hub 檔案裡執行「匯出 MD 智庫」 |',
    '| 更新方式 | 元件庫有異動時重新匯出，覆蓋這個檔案 | Intake/整理有異動時重新匯出，覆蓋 Hub 智庫檔案 |',
    '',
    '## 給 AI / Figma MCP 生成新畫面時的建議查找順序',
    '',
    '1. 先查這份索引，看需要的基礎元件（顏色、badge、tooltip 等）是否已存在於共用元件庫——存在的話用 Figma 原生方式插入該 library 元件（依 key 或名稱），不要自己重畫一個外觀相似的。',
    '2. 找不到的話，再查 Hub 的 MD 智庫，看是否有現成的、更完整的產品專屬元件（`canonicalId`）可以重用。',
    '3. 兩邊都沒有，才需要建立全新元件——生成完成後請用插件的「重用稽核」確認：真的重用到的元件會落在 `hub-reuse` / `library-reuse-confirmed`，全新建立的會被列在「疑似新元件」，方便標明是為了哪個新功能建立的，再決定要不要正式收錄。',
    '',
    missingKeyWarning + duplicateLabelWarning,
    `## 元件清單（共 ${list.length} 個，依 Page 分組）`,
    '',
    body
  ].filter((line) => line !== undefined).join('\n');
}

// Walks every INSTANCE under `root` and resolves what it's REALLY an instance of. A local
// (non-remote) main component that itself carries a Hub canonicalId means genuine Hub reuse;
// pluginData is never readable on a remote node, so remote instances are identified by key
// instead (matched against the pasted library index in auditSelection()).
async function collectInstanceAudit(root) {
  const instances = [];
  async function visit(node, depth) {
    if (!node || depth > 24) return;
    if (node.type === 'INSTANCE') {
      const main = await safeMainComponent(node);
      let hubCanonicalId = '';
      let hubFunctionSummary = '';
      if (main && !main.remote) {
        try {
          const meta = readMetadata(main);
          if (meta.canonicalId) { hubCanonicalId = meta.canonicalId; hubFunctionSummary = meta.functionSummary || ''; }
        } catch (_) { /* main component not tagged, or not readable — treated as local-untracked below */ }
      }
      instances.push({
        instanceNodeId: node.id, instanceName: node.name, resolved: Boolean(main),
        mainComponentId: main ? main.id : '', mainComponentName: main ? main.name : '',
        mainComponentKey: main ? (main.key || '') : '', remote: main ? Boolean(main.remote) : null,
        hubCanonicalId, hubFunctionSummary
      });
    }
    if ('children' in node) for (const child of node.children) await visit(child, depth + 1);
  }
  await visit(root, 0);
  return instances;
}

// Local (non-remote) COMPONENT/COMPONENT_SET nodes found inside the audited root that carry no
// Hub canonicalId — plausibly brand-new components the AI created for this feature rather than
// reusing anything. Candidates for the existing Migration Pack → Intake → candidate flow, not a
// permanent, undocumented one-off.
function collectNewLocalComponents(root) {
  const found = [];
  function visit(node, depth) {
    if (!node || depth > 24) return;
    if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') {
      let meta = {};
      try { meta = readMetadata(node); } catch (_) {}
      if (!meta.canonicalId) found.push({ nodeId: node.id, name: node.name, type: node.type, description: node.description || '' });
      return;
    }
    if ('children' in node) for (const child of node.children) visit(child, depth + 1);
  }
  visit(root, 0);
  return found;
}

async function auditSelection(scope) {
  const roots = scope === 'selection' ? [...figma.currentPage.selection] : [figma.currentPage];
  if (!roots.length) throw new Error('請先選取要稽核的畫面或節點（通常是 AI 剛生成好的那個畫面）。');
  const libraryIndex = await loadLibraryIndex();
  const libraryByKey = new Map(libraryIndex.map((c) => [c.key, c]));
  const allInstances = [];
  const allNewComponents = [];
  for (const root of roots) {
    allInstances.push(...(await collectInstanceAudit(root)));
    allNewComponents.push(...collectNewLocalComponents(root));
  }
  const classified = allInstances.map((inst) => {
    let category; let matchedLibraryComponent = null;
    if (!inst.resolved) category = 'unresolved';
    else if (inst.hubCanonicalId) category = 'hub-reuse';
    else if (inst.remote) {
      matchedLibraryComponent = libraryByKey.get(inst.mainComponentKey) || null;
      category = matchedLibraryComponent ? 'library-reuse-confirmed' : 'remote-unmatched';
    } else category = 'local-untracked';
    return { ...inst, category, matchedLibraryComponent };
  });
  const summary = classified.reduce((acc, i) => { acc[i.category] = (acc[i.category] || 0) + 1; return acc; }, {});
  send({ type: 'audit-result', instances: classified, newComponents: allNewComponents, summary, totalInstances: classified.length, libraryIndexLoaded: libraryIndex.length });
}

// createMigrationPack() guarantees canonicalId is unique per Hub node at creation time (see
// resolveUniqueCanonicalIds) — RWD/theme variants get their own id (with the shared family
// preserved as canonicalFamilyId), so a plain repeated canonicalId here is no longer routine
// variant sharing. It means a genuine problem: the same page/variant migrated twice, assets
// organized manually without going through a Migration Pack, or a pack built before this fix.
function findDuplicateCanonicalIds(records) {
  const counts = {};
  for (const r of records) {
    const id = r.canonicalId;
    if (!id) continue;
    counts[id] = (counts[id] || 0) + 1;
  }
  return Object.keys(counts).filter((id) => counts[id] > 1).sort();
}

function auditHubRecords(records) {
  const issues = [];
  const canonical = new Map();
  const tuples = new Map();
  const sourceFamilies = new Map();
  const families = new Map();
  for (const record of records || []) {
    if (record.canonicalId) {
      if (!canonical.has(record.canonicalId)) canonical.set(record.canonicalId, []);
      canonical.get(record.canonicalId).push(record);
    }
    const family = record.canonicalFamilyId || record.canonicalId || '';
    if (family) {
      if (!families.has(family)) families.set(family, []);
      families.get(family).push(record);
      const tuple = `${record.kind || 'unknown'}|${family}|${record.viewport || 'unknown'}|${record.theme || record.themeSupport || 'unknown'}|${record.state || 'default'}`;
      if (!tuples.has(tuple)) tuples.set(tuple, []);
      tuples.get(tuple).push(record);
    }
    const legacyNodeId = (String(record.legacySource || '').match(/(\d+:\d+)$/) || [])[1];
    const sourceNodeId = record.sourceRef && record.sourceRef.nodeId || legacyNodeId;
    const sourceIdentity = record.sourceRef && sourceNodeId
      ? sourceKey(record.sourceRef.fileName, record.sourceRef.pageName, sourceNodeId)
      : sourceNodeId;
    if (sourceIdentity && family) {
      if (!sourceFamilies.has(sourceIdentity)) sourceFamilies.set(sourceIdentity, new Set());
      sourceFamilies.get(sourceIdentity).add(family);
    }
    const idTheme = /(?:^|-)dark(?:-|$)/.test(record.canonicalId || '') ? 'dark' : /(?:^|-)light(?:-|$)/.test(record.canonicalId || '') ? 'light' : '';
    const explicitTheme = record.theme || '';
    if (idTheme && explicitTheme && !['unknown', 'both', idTheme].includes(explicitTheme)) {
      issues.push({ severity: 'error', rule: 'canonical-theme-conflict', canonicalId: record.canonicalId, nodeId: record.nodeId, message: `canonicalId 表示 ${idTheme}，但 metadata.theme 是 ${explicitTheme}` });
    }
  }
  for (const [id, matches] of canonical) if (matches.length > 1) issues.push({ severity: 'error', rule: 'duplicate-canonical-id', canonicalId: id, nodeIds: matches.map((r) => r.nodeId), message: `canonicalId 被 ${matches.length} 個 Hub 節點共用` });
  for (const [tuple, matches] of tuples) if (matches.length > 1) issues.push({ severity: 'error', rule: 'duplicate-variant-tuple', familyId: matches[0].canonicalFamilyId || matches[0].canonicalId, nodeIds: matches.map((r) => r.nodeId), message: `同一家族出現重複 variant：${tuple}` });
  for (const [sourceNodeId, ids] of sourceFamilies) if (ids.size > 1) issues.push({ severity: 'warning', rule: 'source-in-multiple-families', sourceNodeId, familyIds: [...ids], message: `同一來源節點被映射到多個 family` });
  // Require an explicit split before flagging missing dark. Unknown/variables/manual support is
  // never enough evidence by itself.
  for (const [familyId, members] of families) {
    if (!members.some((r) => r.kind === 'screen')) continue;
    const explicit = members.map((r) => ({ ...r, explicitTheme: r.theme || '' })).filter((r) => r.explicitTheme === 'light' || r.explicitTheme === 'dark');
    const themes = new Set(explicit.map((r) => r.explicitTheme));
    if (!themes.has('light') || !themes.has('dark')) continue;
    const lightDevices = new Set(explicit.filter((r) => r.explicitTheme === 'light').map((r) => r.viewport));
    const darkDevices = new Set(explicit.filter((r) => r.explicitTheme === 'dark').map((r) => r.viewport));
    for (const viewport of lightDevices) if (viewport && viewport !== 'unknown' && !darkDevices.has(viewport)) issues.push({ severity: 'warning', rule: 'missing-dark-variant', familyId, viewport, message: `已明確存在 Light/Dark 分流，但 ${viewport} 缺少 dark variant` });
  }
  return {
    generatedAt: new Date().toISOString(),
    errors: issues.filter((i) => i.severity === 'error'),
    warnings: issues.filter((i) => i.severity === 'warning'),
    issues
  };
}

function sanitizeEvidenceForKnowledgeExport(value) {
  return (Array.isArray(value) ? value : [])
    .map((item) => String(item || '')
      // Figma keys stored in historical AI evidence become stale after components are
      // reorganized or republished. The structured componentKey/componentSetKey fields are
      // the only authoritative lookup keys in exported knowledge files.
      .replace(/Figma\s*key\s*[:=]\s*[0-9a-f]{40}/gi, '')
      .replace(/\s*[；;，,]\s*[；;，,]\s*/g, '；')
      .replace(/^[\s；;，,]+|[\s；;，,]+$/g, '')
      .trim())
    .filter(Boolean);
}

function buildHubManifest(records, exportContext) {
  const audit = auditHubRecords(records);
  const offline = Boolean(exportContext && exportContext.offline);
  const fileProfile = offline ? exportContext.fileProfile : readFileProfile();
  const modules = new Map();
  for (const record of records || []) {
    const moduleId = kebabCase(record.moduleEn || record.moduleZh || record.section || 'uncategorized');
    if (!modules.has(moduleId)) modules.set(moduleId, { moduleId, nameZh: record.moduleZh || record.section || '未分類', nameEn: record.moduleEn || 'Uncategorized', families: new Map() });
    const module = modules.get(moduleId);
    const familyId = record.canonicalFamilyId || record.canonicalId || kebabCase(record.nodeName);
    if (!module.families.has(familyId)) module.families.set(familyId, { canonicalFamilyId: familyId, functionId: record.functionId || familyId, displayNameZh: record.displayNameZh || record.nodeName || familyId, displayNameEn: record.displayNameEn || '', functionSummary: record.functionSummary || '', variants: [] });
    module.families.get(familyId).variants.push({
      canonicalId: record.canonicalId || '', nodeId: record.nodeId, page: record.page,
      kind: record.kind || '', role: record.role || '', viewport: record.viewport || 'unknown', viewportScope: record.viewportScope || 'unconfirmed',
      theme: record.theme || 'unknown', state: record.state || 'default', pageType: record.pageType || 'Other',
      variantKey: record.variantKey || `${record.viewport || 'unknown'}|${record.theme || 'unknown'}|${record.state || 'default'}`,
      sourceLayer: record.sourceLayer || record.sourceLayerCandidate || 'local', status: record.status || 'candidate',
      aiUsage: record.aiUsage || 'unassigned',
      reviewAction: record.reviewAction || '',
      reviewStatus: record.reviewStatus || 'unknown', confidence: record.confidence == null ? null : Number(record.confidence),
      evidence: sanitizeEvidenceForKnowledgeExport(record.evidence), sourceRef: record.sourceRef || null,
      figmaType: record.figmaType || '', componentKey: record.componentKey || '', componentSetKey: record.componentSetKey || '',
      publishStatus: record.publishStatus || '', componentSetPublishStatus: record.componentSetPublishStatus || '',
      published: record.published == null ? null : Boolean(record.published), figmaUrl: record.figmaUrl || '',
      componentPropertyReadMode: record.componentPropertyReadMode || 'metadata-only',
      componentProperties: record.componentProperties || {}, variantOptions: record.variantOptions || []
    });
  }
  const fileKey = offline ? String(exportContext.fileKey || '') : figma.fileKey || '';
  return {
    format: 'backoffice-design-hub-manifest', schemaVersion: 2, pluginVersion: PLUGIN_VERSION, generatedAt: new Date().toISOString(),
    fileName: offline ? String(exportContext.fileName || fileProfile.displayName || 'Imported Hub') : figma.root.name || fileProfile.displayName,
    fileKey,
    fileProfile,
    summary: { assets: (records || []).length, modules: modules.size, families: [...modules.values()].reduce((n, m) => n + m.families.size, 0), errors: audit.errors.length, warnings: audit.warnings.length },
    libraryReadiness: buildLibraryReadiness(records, fileKey),
    modules: [...modules.values()].map((m) => ({ ...m, families: [...m.families.values()].map((family) => {
      const values = [...new Set(family.variants.map((variant) => variant.aiUsage || 'unassigned'))];
      return { ...family, aiUsage: values.length === 1 ? values[0] : 'mixed' };
    }) })),
    assets: sanitizeKnowledgeRecordsForExport(records), audit
  };
}

// v1.5.17：元件沒有插件 metadata（例：用 MCP 搬移或重建，MCP 寫不了 pluginData）時，從名稱「[canonicalId] 中文 / English」
// 與 Description 的「功能說明：…」「sourceLayer: … ｜ status: … ｜ aiUsage: … ｜ family: … ｜ module: …」補出記錄
function metadataFromDescription(node) {
  if (!node || !['COMPONENT', 'COMPONENT_SET'].includes(node.type)) return {};
  if (node.type === 'COMPONENT' && node.parent && node.parent.type === 'COMPONENT_SET') return {};
  const m = /^\[([a-z0-9][a-z0-9-]*)\]\s*(.+?)(?:\s*\/\s*(.+))?$/.exec(String(node.name || '').trim());
  const desc = String(node.description || '');
  if (!m || !/sourceLayer\s*:/.test(desc)) return {};
  const field = (k) => { const r = new RegExp(k + '\\s*:\\s*([^｜|\\n]+)').exec(desc); return r ? r[1].trim() : ''; };
  const summary = /功能說明[:：]\s*([^\n]+)/.exec(desc);
  return {
    kind: 'component', canonicalId: m[1], canonicalFamilyId: field('family') || m[1],
    displayNameZh: m[2].trim(), displayNameEn: (m[3] || '').trim(), moduleZh: field('module'),
    sourceLayer: field('sourceLayer') || 'feature', status: field('status') || 'candidate', aiUsage: field('aiUsage') || 'unassigned',
    functionSummary: summary ? summary[1].trim() : '', metadataSource: 'description'
  };
}

function collectKnowledgeRecords(page, node, records, depth) {
  if (depth > 4) return;
  let meta = readMetadata(node);
  if (!meta.kind) meta = metadataFromDescription(node);
  if (meta.kind && !['module-section', 'function-section', 'variant-group', 'component-group', 'migration-pack'].includes(meta.kind) && (meta.canonicalId || meta.kind === 'screen' || meta.kind === 'component')) {
    records.push({ page: page.name, section: node.parent && node.parent.name || '', nodeId: node.id, nodeName: node.name, ...meta });
  }
  if ('children' in node) for (const child of node.children) collectKnowledgeRecords(page, child, records, depth + 1);
}

function buildKnowledgeFiles(records, duplicateCanonicalIds, exportContext) {
  const header = (title) => `# ${title}\n\n> 由 Backoffice Design Hub Manager 產生。中文為主，canonicalId 供 AI / MCP / 工程引用。\n\n`;
  const duplicateWarning = (duplicateCanonicalIds && duplicateCanonicalIds.length)
    ? `> ⚠️ 發現 ${duplicateCanonicalIds.length} 個重複 canonicalId，AI/MCP 無法唯一定位這些資產，請優先修正：${duplicateCanonicalIds.map((id) => `\`${id}\``).join('、')}\n\n`
    : '';
  const audit = auditHubRecords(records);
  const manifest = buildHubManifest(records, exportContext);
  const readiness = manifest.libraryReadiness || buildLibraryReadiness(records, manifest.fileKey || '');
  const entry = (r) => [
    `## ${r.displayNameZh || r.nodeName} / ${r.displayNameEn || ''}`,
    `- canonicalId: \`${r.canonicalId || kebabCase(r.nodeName)}\``,
    `- canonicalFamilyId: \`${r.canonicalFamilyId || r.canonicalId || kebabCase(r.nodeName)}\`（同一 family 的其他 RWD/Theme variants可用此值查找）`,
    `- kind: \`${r.kind || 'component'}\``,
    `- sourceLayer: \`${r.sourceLayer || r.sourceLayerCandidate || 'local'}\``,
    `- status: \`${r.status || 'candidate'}\``,
    `- AI 使用資格: \`${r.aiUsage || 'unassigned'}\`（allowed=可正式使用；reference-only=只供理解/參考；blocked=不得使用）`,
    `- aliases: ${(Array.isArray(r.aliases) ? r.aliases : []).join(', ') || '—'}`,
    `- Figma: ${r.page} / ${r.nodeName} / \`${r.nodeId}\`${r.figmaUrl ? ` / ${r.figmaUrl}` : ''}`,
    `- Figma 原生類型: \`${r.figmaType || 'unknown'}\`; Library Key=${r.componentKey || r.componentSetKey ? 'available' : 'missing'}; publishStatus=\`NOT_CHECKED（安全匯出，以 Figma Library 面板為準）\``,
    `- Library Key: component=\`${r.componentKey || '—'}\`; componentSet=\`${r.componentSetKey || '—'}\``,
    `- Component Properties: ${Object.entries(r.componentProperties || {}).map(([name, definition]) => `${name} (${definition.type}${Array.isArray(definition.variantOptions) && definition.variantOptions.length ? `: ${definition.variantOptions.join('/')}` : ''})`).join('；') || '—'}（嚴格唯讀匯出僅由 Variant 名稱推導；TEXT／BOOLEAN／INSTANCE_SWAP 請由 MCP 即時讀取）`,
    // 功能說明 = 這個畫面/元件實際的功能與用途（給 AI/工程/非技術維護者看）；與下面的「遷移備註」
    // 是兩件事，不再像 1.0.6 以前那樣互相借用，避免「用途」欄位其實只是搬移理由的問題。
    `- 功能說明: ${r.functionSummary || '⚠️ 尚未填寫，請至「整理預覽」的功能說明欄位補上，或直接編輯 Figma 元件的 Description'}`,
    `- 遷移備註: ${r.aiReviewReason || '—'}`,
    `- Page Type: ${r.pageType || 'Other'}`,
    `- Responsive Variants: ${r.viewportScope === 'multi-device' ? 'multi-device（已人工確認）' : r.viewportScope === 'device-agnostic' ? 'device-agnostic（已人工確認）' : r.viewport || 'unknown'}`,
    `- Variant Key: ${r.variantKey || `${r.viewport || 'unknown'}|${r.theme || 'unknown'}|${r.state || 'default'}`}`,
    `- States: ${r.state || 'default'}`,
    `- Components: ${r.kind === 'component' ? r.canonicalId || r.nodeName : '見 Figma composition'}`,
    `- Variants: ${Array.isArray(r.variantPropertyRecommendations) ? r.variantPropertyRecommendations.join(', ') : 'State / Size / Type / Layout / Theme / Density / Orientation / Emphasis'}`,
    `- Theme: explicit=${r.theme || 'unknown'}, strategy=${r.themeStrategy || 'manual'}, support=${r.themeSupport || 'unknown'}`,
    `- Review: ${r.reviewStatus || 'unknown'} / confidence=${r.confidence == null ? '—' : r.confidence}`,
    `- Original Review Action: ${r.reviewAction || '—'}`,
    `- Evidence: ${sanitizeEvidenceForKnowledgeExport(r.evidence).join('；') || '—'}`,
    `- Legacy mapping: ${r.canonicalNodeId || '—'}`,
    `- Migration Score/Source: ${r.migrationScore || '—'} / ${r.legacySource || '—'}`,
    `- AI usage rules: 優先使用 internal-core，再 vendor-core，再 shared-pattern/feature；不得自行重建 Vendor Master。`, ''
  ].join('\n');
  const byKind = (predicate) => records.filter(predicate).map(entry).join('\n') || '目前沒有資料。\n';
  const aliases = records.flatMap((r) => (Array.isArray(r.aliases) ? r.aliases : []).map((a) => `| ${a} | ${r.canonicalId || ''} | ${r.nodeId} |`));
  const sourceRows = records.map((r) => `| ${r.canonicalId || ''} | ${r.canonicalFamilyId || r.canonicalId || ''} | ${r.sourceLayer || r.sourceLayerCandidate || 'local'} | ${r.status || 'candidate'} | ${r.page} |`);
  const history = records.map((r) => `| ${r.displayNameZh || r.nodeName} | ${r.legacySource || '—'} | ${r.page} | ${r.migrationScore || '—'} |`);
  const missingFunctionSummary = records.filter((r) => !r.functionSummary || !String(r.functionSummary).trim());
  const missingSummaryWarning = missingFunctionSummary.length
    ? `> ⚠️ 有 ${missingFunctionSummary.length} 筆資產尚未填寫「功能說明」，AI/MCP 與新加入的維護者暫時只能靠名稱猜測用途：${missingFunctionSummary.slice(0, 20).map((r) => `\`${r.canonicalId || r.nodeName}\``).join('、')}${missingFunctionSummary.length > 20 ? '…' : ''}\n\n`
    : '';
  const reviewQueueRecords = records.filter((r) => r.needsHumanReview || r.reviewStatus === 'needs-review' || !r.functionSummary || !['allowed', 'reference-only', 'blocked'].includes(r.aiUsage) || r.theme === 'unknown' && r.kind === 'screen');
  const reviewQueue = [
    '# Review Queue', '',
    '> 只列出需要人工確認或 metadata 不完整的資產；結構性衝突同時列於 hub-manifest.json 的 audit。', '',
    `- Errors: ${audit.errors.length}`,
    `- Warnings: ${audit.warnings.length}`,
    `- 待人工確認資產: ${reviewQueueRecords.length}`, '',
    '## Library 調用檢查', '',
    '- 匯出模式: 安全 Key 索引（不呼叫 Figma 發布狀態檢查，不會要求重複發布）',
    `- fileKey: ${readiness.fileKeyAvailable ? '可用' : '缺失（請確認以 v1.1.27 Development Plugin 重新匯入 manifest）'}`,
    `- Hub 標記為 component: ${readiness.components}`,
    `- 實際為 Figma Component / Component Set: ${readiness.nativeComponents}`,
    `- 已取得 Library Key: ${readiness.keyedComponents}`,
    `- 非原生元件容器: ${readiness.nonNativeComponents}`,
    `- 缺少 Library Key: ${readiness.missingComponentKeys}`,
    '- 發布狀態: 本次不檢查；請以 Figma「Review unpublished changes」面板為唯一真相', '',
    '## 結構問題', '',
    ...(audit.issues.length ? audit.issues.map((i) => `- [${i.severity}] ${i.rule}: ${i.message}${i.canonicalId ? `（${i.canonicalId}）` : ''}${i.familyId ? `（${i.familyId}）` : ''}`) : ['- 無']),
    '', '## 待人工確認資產', '',
    ...(reviewQueueRecords.length ? reviewQueueRecords.map((r) => `- \`${r.canonicalId || ''}\` — ${r.displayNameZh || r.nodeName} — ${r.needsHumanReview ? '低信心' : !r.functionSummary ? '缺功能說明' : !['allowed', 'reference-only', 'blocked'].includes(r.aiUsage) ? 'AI 使用資格未標記' : 'Theme unknown'} — ${r.page} / \`${r.nodeId}\``) : ['- 無']), ''
  ].join('\n');
  // This block is the single "how do I maintain this without reading code.js" reference —
  // written once here (hub-structure.md is the natural first file to open) rather than
  // spread across every MD file, so it stays one place to keep up to date.
  const maintenanceGuide = [
    '## 這份索引怎麼讀、怎麼維護',
    '',
    '### 欄位字典（給人看，也給 AI/MCP 看）',
    '',
    '| 欄位 | 意思 |',
    '|---|---|',
    '| canonicalId | 這個 Hub 節點的唯一識別碼，一個節點只會有一個，kebab-case。 |',
    '| canonicalFamilyId | 同一個代表畫面/元件的「家族」id——同一家族底下可能有 Desktop/Tablet/Mobile、Light/Dark 等多個 canonicalId 各自獨立的 variants，想找「這個東西的其他版本」就用這個欄位查。 |',
    '| functionId / variantKey | functionId 指向穩定功能家族；variantKey 固定為 `viewport|theme|state`，可直接檢查同一家族是否重複或缺漏。 |',
    '| role | `product-screen`、`supporting-artifact`、`container` 或 `component`，避免流程圖／規格／外框被當成產品頁。 |',
    '| confidence / evidence / reviewStatus | AI 判斷信心、依據與是否需要人工確認；低信心項目集中列在 review-queue.md。 |',
    '| kind | `screen`（代表畫面）或 `component`（元件）。 |',
    '| figmaType / componentKey / componentSetKey | Figma 原生節點類型與已發布 Library 的調用 Key；跨檔建立真正 Instance 時優先使用 Key，不以名稱猜測。 |',
    '| publishStatus / published | 安全匯出固定為 `NOT_CHECKED` / `null`，避免觸發大型 Library 重算；發布狀態以 Figma Library 面板為準。 |',
    '| componentProperties / variantOptions | 嚴格唯讀匯出由 Component Set 子元件名稱推導 Variant Property 與合法值；TEXT／BOOLEAN／INSTANCE_SWAP 由 MCP 即時讀取，AI 不得自行發明值。 |',
    '| 功能說明 | 這個畫面/元件實際在做什麼、給誰用——白話文，是本索引裡「AI 能不能看懂你在幹嘛」最關鍵的欄位。 |',
    '| 遷移備註 | 當初 GPT／人工判斷要保留、遷移、標記成 legacy 等的理由，跟「功能說明」是兩件事，不要混用。 |',
    '| sourceLayer / status | 資產分層（internal-core/vendor-core/shared-pattern/feature/candidate/local）與目前狀態（approved/candidate/legacy/deprecated）。 |',
    '| aiUsage | AI 使用資格：`allowed` 可正式採用；`reference-only` 只能拿來理解需求與比對；`blocked` 不得拿來生成正式設計。以 family 為單位批次維護。 |',
    '| aliases | 舊名稱或其他關聯資產的備註，不會回頭改寫舊設計稿本身。 |',
    '',
    '### 在 Figma 裡怎麼認出一個節點',
    '',
    '- 圖層名稱固定是 `[canonicalId] 中文名 / English Name`——在 Figma 圖層面板或任何只讀節點名稱的工具（例如透過 Figma MCP 查詢設計檔的 AI）都看得到這個 canonicalId，可以直接拿它回來這份索引裡搜尋對應的完整說明。',
    '- 每個「元件」（Component / Component Set，不含代表畫面）額外把 canonicalId 與功能說明寫進 Figma 原生的 Description 欄位（Dev Mode／Assets 面板看得到），不需要打開這份 MD 也能知道這個元件是做什麼的。',
    '- 代表畫面沒有 Description 這個原生欄位，所以「功能說明」目前只會出現在圖層名稱旁的這份 MD 索引裡，找代表畫面的功能說明請直接來這份文件搜尋 canonicalId。',
    '',
    '### 之後要怎麼補上或修改一個功能說明（不需要懂程式）',
    '',
    '1. 回到來源檔或 Hub，找到「06_待整理 / Intake」流程，或直接在 Hub 裡選取要修改的資產所在的來源批次重新走一次「掃描 Intake」。',
    '2. 在插件的「整理預覽與命名映射」畫面，找到對應的項目，在「功能說明」欄位填寫或修改白話文說明。',
    '3. 按「套用整理」——插件會同步更新圖層名稱、pluginData，以及（元件的話）Figma 原生 Description。',
    '4. 回到「智庫輸出」按「匯出 Hub 智庫」，重新產生 Markdown 與 hub-manifest.json，取代舊版本。',
    '5. 若資產已經在 Hub 裡且不想重跑 Intake，也可以直接在 Figma 選取該元件、在右側面板編輯 Description——但這樣只會更新 Figma 端，記得同時回來這份 MD 索引手動同步文字，或找懂插件的人重新匯出。',
    '',
    '### 給 AI / MCP 的使用原則',
    '',
    '- `hub-manifest.json` 是機器可讀的完整真相來源；Markdown 是由同一批 records 產生的人類閱讀檢視，`review-queue.md` 只列需要處理的錯誤、警告與低信心項目。',
    '- 純粹透過 Figma MCP 讀取設計檔只能看到圖層名稱裡的 canonicalId（和元件的 Description，如果有的話），看不到 pluginData，所以仍應搭配本智庫取得完整脈絡。',
    '- 建議流程：先用 hub-manifest.json 或 Markdown 索引依關鍵字／canonicalId 找到資產與功能說明，再用 `Figma: page / node name / nodeId` 定位實際節點。',
    '- 跨檔生成時先使用具有 `componentKey` 或 `componentSetKey` 的元件；實際建立 Instance 若失敗，應回報「Library 尚未啟用或尚未發布」，不可偷偷重建外觀。普通 Frame／Section 只能作參考。',
    '- 資產優先序：internal-core → vendor-core → shared-pattern/feature → 全新自訂 UI；不得自行重建 vendor-core 的 Master。',
    '- AI 只能把 `aiUsage=allowed` 的資產當成正式可用來源；`reference-only` 不得直接複製成正式畫面，`blocked` 必須完全排除。',
    '',
    missingSummaryWarning
  ].filter(Boolean).join('\n');
  return {
    'hub-structure.md': header('Hub Structure') + duplicateWarning + HUB_PAGES.map(([name, role]) => `- ${name} — \`${role}\``).join('\n') + '\n\n' + maintenanceGuide,
    'naming-standard.md': header('命名標準') + 'Figma 圖層名稱固定為「`[canonicalId]` 中文 / English Name」；canonicalId 採 kebab-case、每個 Hub 節點各自唯一。元件（Component/Component Set）額外把 canonicalId 與功能說明寫進 Figma 原生 Description 欄位；代表畫面沒有原生 Description，功能說明只存在 pluginData 與匯出的 MD 索引中。\n\nVariant Property 建議：State / Size / Type / Layout / Theme / Density / Orientation / Emphasis。\n\nValues：default / hover / focus / active / selected / disabled / loading / error / empty / expanded / collapsed / light / dark / sm / md / lg。\n\n功能說明（`functionSummary`）與遷移備註（`aiReviewReason`）是兩個獨立欄位：前者是「這個畫面/元件在做什麼」，後者是「當初為什麼判斷成這個分類/action」，維護索引時請分開填寫，不要互相取代。\n',
    'legacy-naming-map.md': header('Legacy Naming Map') + '| Legacy Alias | Canonical ID | Node ID |\n|---|---|---|\n' + (aliases.join('\n') || '| — | — | — |') + '\n',
    'component-source-map.md': header('Component Source Map') + duplicateWarning + '| Canonical ID | Family ID | Source Layer | Status | Figma Page |\n|---|---|---|---|---|\n' + (sourceRows.join('\n') || '| — | — | — | — | — |') + '\n',
    'page-index.md': header('Page Index') + byKind((r) => r.kind === 'screen'),
    'pattern-index.md': header('Pattern Index') + byKind((r) => r.kind === 'component' && ['internal-core', 'shared-pattern', 'feature'].includes(r.sourceLayer)),
    'patterns-bundle.md': header('Patterns Bundle') + byKind((r) => r.kind === 'component'),
    'migration-history.md': header('Migration History') + '| 名稱 | 來源 | 目的 Page | Score |\n|---|---|---|---|\n' + (history.join('\n') || '| — | — | — | — |') + '\n',
    'review-queue.md': reviewQueue,
    'hub-manifest.json': JSON.stringify(manifest, null, 2)
  };
}

// --- 本地複本換成 Hub 元件（v1.1.30）---------------------------------------------------------
// 在交付稿中執行：依「替換計畫」把本地 Component 複本的 Instance 改指到已發布的 Hub 元件。
// 每個 Instance 都會先完整快照（文字、顯示狀態、巢狀替換、圖層名稱、內距、尺寸），換完後還原，
// 再比對文字與子層寬度；不一致就立刻換回原本的本地元件並列入「保留本地」清單，不會留下半套結果。
// 只處理符合 activePagePattern 的 Page（預設 Key Screens / Handoff），歷史 Page 不動。

const SWAP_PAD_KEYS = ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing'];

function parseSwapPlan(raw) {
  let plan = raw;
  if (typeof raw === 'string') {
    try { plan = JSON.parse(raw); } catch (_) { throw new Error('替換計畫不是有效的 JSON。'); }
  }
  if (!plan || plan.format !== 'bdhm-swap-plan' || !Array.isArray(plan.sets)) throw new Error('替換計畫格式不正確（format 必須是 bdhm-swap-plan，且要有 sets）。');
  if (plan.fileKey && figma.fileKey && plan.fileKey !== figma.fileKey) throw new Error(`這份計畫屬於另一個檔案（${plan.fileName || plan.fileKey}），請在正確的交付稿執行。`);
  const sets = plan.sets.filter((s) => s && s.local && s.hubKey && !s.skip);
  if (!sets.length) throw new Error('替換計畫沒有可執行的項目。');
  let pattern;
  try { pattern = new RegExp(plan.activePagePattern || 'Key Screens|Handoff'); } catch (_) { throw new Error('activePagePattern 不是有效的正規表示式。'); }
  return { ...plan, sets, pattern };
}

const HUB_SWAP_INDEX_KEY = 'bdhm-hub-swap-index';

function swapHash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i += 1) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
function swapFingerprint(node) {
  const texts = []; const counts = {};
  for (const d of node.findAll(() => true)) { counts[d.type] = (counts[d.type] || 0) + 1; if (d.type === 'TEXT') texts.push(d.characters); }
  return swapHash(`${Math.round(node.width)}x${Math.round(node.height)}|${Object.keys(counts).sort().map((k) => k + counts[k]).join(',')}|${texts.join('¦')}`);
}
function swapVariantsOf(node) { return node.type === 'COMPONENT_SET' ? node.children.filter((c) => c.type === 'COMPONENT') : [node]; }

// 在 Hub 檔執行：替每個 Hub 管理中的元件（有 canonicalId）記錄 key 與各 variant 指紋，存進插件的 clientStorage。
// clientStorage 是「同一個使用者、同一個插件」共用，所以回到交付稿時不用複製貼上。
// 預設只讀目前 Page 並累加進索引：v1.1.28 起已知「載入 Library 全部 Page」會讓 Figma 重新解析巢狀依賴，
// 把大量母元件標成待發布變更，所以全檔讀取只在使用者明確勾選時才做。
function hubSwapIndexSummary(index) {
  const pages = {};
  for (const set of index.sets) pages[set.page] = (pages[set.page] || 0) + 1;
  // v1.4.0（RQ-2026-12-03-08）：每個 Page 的元件數與最後建立時間，開插件就顯示。
  const pageMeta = {};
  // 建過但 0 個元件的 Page 也要列出（例：元件沒有 canonicalId），不能直接消失
  for (const name of Object.keys(index.pagesMeta || {})) if (!(name in pages)) pages[name] = 0;
  for (const [name, count] of Object.entries(pages)) {
    const m = (index.pagesMeta && index.pagesMeta[name]) || {};
    pageMeta[name] = { count, builtAt: m.builtAt || index.builtAt || '', partial: Boolean(m.partial), candidates: m.candidates, fromName: m.fromName || 0, missing: m.missing || 0, missingNames: m.missingNames || [] };
  }
  return { count: index.sets.length, variants: index.sets.reduce((a, x) => a + x.variants.length, 0), hubFileName: index.hubFileName, builtAt: index.builtAt, pages, pageMeta };
}

// 便宜的結構雜湊：不讀子層，只看每個元件組的 id／名稱／variant 數／尺寸。用來判斷「這頁索引是否已是最新」。
function hubPageStructureHash(candidates) {
  return swapHash(candidates.map((n) => `${n.id}|${n.name}|${n.type === 'COMPONENT_SET' ? n.children.length : 1}|${Math.round(n.width)}x${Math.round(n.height)}`).join('\n'));
}
function hubCanonicalIdFromName(node) {
  const m = /^\s*\[([a-z0-9][a-z0-9-]*)\]/.exec(node.name || '') || /^\s*\[([a-z0-9][a-z0-9-]*)\]/.exec(String(node.description || ''));
  return m ? m[1] : '';
}
function hubIndexCandidates(page) {
  return page.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] })
    .filter((x) => (x.type === 'COMPONENT_SET' || (x.parent && x.parent.type !== 'COMPONENT_SET')) && !x.name.startsWith('_封存/'));
}

let HUB_SWAP_INDEX_CANCEL = false;
async function buildHubSwapIndex(scope, force) {
  HUB_SWAP_INDEX_CANCEL = false;
  const t0 = Date.now();
  const previous = await figma.clientStorage.getAsync(HUB_SWAP_INDEX_KEY);
  const sameHub = previous && Array.isArray(previous.sets) && (!previous.hubFileKey || !figma.fileKey || previous.hubFileKey === figma.fileKey) && previous.hubFileName === figma.root.name;
  const pages = (scope === 'all' ? figma.root.children : [figma.currentPage]).filter((p) => !/候選|Candidate|封存|Archive/i.test(p.name));
  const pagesMeta = sameHub && previous.pagesMeta ? { ...previous.pagesMeta } : {};
  // 1) 先列出每頁的元件（只讀名稱與尺寸，很快），算出總數與結構雜湊
  const plan = [];
  for (const page of pages) {
    if (scope === 'all') await page.loadAsync();
    const candidates = hubIndexCandidates(page);
    plan.push({ page, candidates, hash: hubPageStructureHash(candidates) });
  }
  if (!force && sameHub) {
    const upToDate = plan.filter((x) => pagesMeta[x.page.name] && pagesMeta[x.page.name].hash === x.hash && !pagesMeta[x.page.name].partial);
    if (upToDate.length === plan.length && plan.length) {
      send({ type: 'hub-swap-index-uptodate', pages: upToDate.map((x) => ({ name: x.page.name, builtAt: pagesMeta[x.page.name].builtAt, count: pagesMeta[x.page.name].count })) });
      return;
    }
  }
  const total = plan.reduce((a, x) => a + x.candidates.length, 0);
  const scanned = new Set(plan.map((x) => x.page.name));
  const previousIds = new Set(sameHub ? previous.sets.filter((x) => scanned.has(x.page)).map((x) => x.canonicalId) : []);
  const kept = sameHub ? previous.sets.filter((x) => !scanned.has(x.page)) : [];
  const fresh = [];
  let done = 0, cancelled = false;
  const report = (name) => send({ type: 'hub-swap-index-progress', done, total, current: name || '', elapsed: Math.round((Date.now() - t0) / 1000) });
  report('');
  for (const { page, candidates, hash } of plan) {
    let pageCount = 0, fromName = 0;
    const missing = [];
    for (const node of candidates) {
      if (HUB_SWAP_INDEX_CANCEL) { cancelled = true; break; }
      const meta = readMetadata(node);
      // v1.4.1：canonicalId 先讀 pluginData；沒有（例：用 MCP 收錄、沒經過「套用整理」）就從名稱「[canonicalId] …」讀
      const cid = meta.canonicalId || hubCanonicalIdFromName(node);
      if (cid) {
        if (!meta.canonicalId) fromName += 1;
        report(node.name);
        await swapYield();   // 讓 UI 的「暫停／取消」訊息有機會進來
        const variants = swapVariantsOf(node).map((v) => ({ name: v.name, fp: swapFingerprint(v), w: Math.round(v.width), h: Math.round(v.height) }));
        fresh.push({ key: node.key || '', name: node.name, canonicalId: cid, page: page.name, sourceNodeId: meta.sourceRef && meta.sourceRef.nodeId || '', sourceFile: meta.sourceRef && meta.sourceRef.fileName || '', variants });
        pageCount += 1;
      } else missing.push(node.name.slice(0, 60));
      done += 1;
    }
    pagesMeta[page.name] = { builtAt: new Date().toISOString(), count: pageCount, candidates: candidates.length, fromName, missing: missing.length, missingNames: missing.slice(0, 10), hash, partial: cancelled };
    if (cancelled) break;
  }
  // 中斷時保留已完成的部分：本頁已處理的元件加上「這次沒碰到」的舊資料
  let sets = kept.concat(fresh);
  if (cancelled && sameHub) {
    const freshIds = new Set(fresh.map((x) => x.canonicalId));
    sets = sets.concat(previous.sets.filter((x) => scanned.has(x.page) && !freshIds.has(x.canonicalId)));
  }
  const index = { format: 'bdhm-hub-swap-index', hubFileName: figma.root.name, hubFileKey: figma.fileKey || '', builtAt: new Date().toISOString(), sets, pagesMeta };
  await figma.clientStorage.setAsync(HUB_SWAP_INDEX_KEY, index);
  const added = fresh.filter((x) => !previousIds.has(x.canonicalId)).length;
  const updated = fresh.length - added;
  send({ type: 'hub-swap-index-built', cancelled, scannedPages: [...scanned], added, updated, elapsed: Math.round((Date.now() - t0) / 1000), processed: done, total, ...hubSwapIndexSummary(index) });
}

async function loadHubSwapIndexInfo() {
  const index = await figma.clientStorage.getAsync(HUB_SWAP_INDEX_KEY);
  send({ type: 'hub-swap-index-info', ...(index && Array.isArray(index.sets) ? hubSwapIndexSummary(index) : { count: 0 }) });
}

function normalizeSwapFileName(name) { return String(name || '').replace(/[\s/／\-－_]+/g, '').toLowerCase(); }

// 在交付稿執行：只載入有效 Page，從頂層實例往回找出正在使用的本地 Component（含它們內部用到的本地元件），
// 用 Hub 指紋索引配對，產生可編輯的替換計畫（不會改動檔案）。
// v1.1.31：不再載入全部 Page；大型交付稿的歷史／Sketch Page 一起載入會讓瀏覽器記憶體不足。
function swapActivePages(pattern) { return figma.root.children.filter((p) => pattern.test(p.name)); }

function swapCompilePattern(text) {
  try { return new RegExp(text || 'Key Screens|Handoff'); } catch (_) { throw new Error('有效 Page 規則不是有效的正規表示式。'); }
}

function swapMasterOf(main) { return main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : main; }

// v1.1.38：可接續的逐頁掃描。每頁完成、以及每 2000 個實例，就把進度寫進 clientStorage；
// 中斷（當掉、關閉插件、換新版插件）後再按一次，會跳過已完成的 Page、從中斷的位置繼續。
// clientStorage 以插件 ID 區分，各版本共用同一個 ID，所以換版本也讀得到。
const SWAP_CKPT_EVERY = 2000;
async function walkActiveTopInstancesResumable(pattern, ckptKey, label, state, onInstance) {
  const pages = swapActivePages(pattern);
  if (!pages.length) throw new Error('沒有任何 Page 名稱符合有效 Page 規則，請檢查規則。');
  state.pagesTotal = pages.length;
  for (const page of pages) {
    if (state.pagesDone.includes(page.id)) continue;
    await page.loadAsync();
    const all = page.findAllWithCriteria({ types: ['INSTANCE'] });
    const start = state.page === page.id ? Math.min(state.offset || 0, all.length) : 0;
    if (start) progress(`${label}：從上次中斷處接續（${page.name.trim()} 第 ${start} 個）`, start, all.length);
    for (let j = start; j < all.length; j += 1) {
      const ins = all[j];
      if (!swapHasInstanceAncestor(ins)) await onInstance(ins, state.data);
      if (j % 500 === 499) { progress(`${label}：${page.name.trim()}`, j + 1, all.length); await swapYield(); }
      if (j % SWAP_CKPT_EVERY === SWAP_CKPT_EVERY - 1) { state.page = page.id; state.offset = j + 1; state.updatedAt = new Date().toISOString(); await figma.clientStorage.setAsync(ckptKey, state); }
    }
    state.pagesDone.push(page.id); state.page = null; state.offset = 0; state.updatedAt = new Date().toISOString();
    await figma.clientStorage.setAsync(ckptKey, state);
  }
  return state;
}

function swapBuildCkptKey(pattern) { return `bdhm-swap-build:${figma.fileKey || figma.root.name}:${pattern}`; }
function swapLastPlanKey() { return `bdhm-swap-lastplan:${figma.fileKey || figma.root.name}`; }
function swapTargetsKey(plan) { return `bdhm-swap-targets:${plan.fileKey || figma.fileKey || figma.root.name}:${plan.createdAt || ''}`; }

async function loadSwapState() {
  const plan = await figma.clientStorage.getAsync(swapLastPlanKey());
  let progressInfo = null, targets = null;
  if (plan) {
    progressInfo = await figma.clientStorage.getAsync(swapProgressKey(plan));
    const t = await figma.clientStorage.getAsync(swapTargetsKey(plan));
    if (t) targets = { complete: Boolean(t.complete), pagesDone: t.pagesDone.length, pagesTotal: t.pagesTotal || 0, items: (t.data && t.data.items || []).length, updatedAt: t.updatedAt };
  }
  send({ type: 'swap-state', plan: plan || null, progress: progressInfo, targets });
}

async function swapBuildStatus(pattern) {
  const ck = await figma.clientStorage.getAsync(swapBuildCkptKey(pattern));
  send({ type: 'swap-build-status', resumable: Boolean(ck), pagesDone: ck ? ck.pagesDone.length : 0, pagesTotal: ck ? ck.pagesTotal || 0 : 0, offset: ck ? ck.offset || 0 : 0, updatedAt: ck ? ck.updatedAt : '' });
}

async function collectActiveTopInstances(pattern) {
  const pages = swapActivePages(pattern);
  if (!pages.length) throw new Error('沒有任何 Page 名稱符合有效 Page 規則，請檢查規則。');
  const list = [];
  for (let i = 0; i < pages.length; i += 1) {
    await pages[i].loadAsync();
    progress('讀取有效 Page', i + 1, pages.length);
    const all = pages[i].findAllWithCriteria({ types: ['INSTANCE'] });
    for (let j = 0; j < all.length; j += 1) {
      if (!swapHasInstanceAncestor(all[j])) list.push(all[j]);
      if (j % 500 === 499) { progress(`讀取有效 Page：${pages[i].name.trim()}`, j + 1, all.length); await swapYield(); }
    }
  }
  return list;
}

// 名稱是否代表表頭（含欄位標題）：header、表頭、標頭、title、標題。
function swapIsHeaderName(name) { return /header|表頭|標頭|title|標題/i.test(String(name || '')); }

async function buildSwapPlan(activePagePattern, restart) {
  const index = await figma.clientStorage.getAsync(HUB_SWAP_INDEX_KEY);
  if (!index || !Array.isArray(index.sets) || !index.sets.length) throw new Error('還沒有 Hub 指紋索引：請先在 Hub 檔開這個插件，到「換成 Hub」把元件 Page 加入索引。');
  if (index.hubFileKey && figma.fileKey && index.hubFileKey === figma.fileKey) throw new Error('目前開的是 Hub 檔本身。請到交付稿（例如 報表紀錄）再產生替換計畫。');
  const pattern = swapCompilePattern(activePagePattern);
  const byFp = new Map();
  for (const hub of index.sets) for (const v of hub.variants) { if (!byFp.has(v.fp)) byFp.set(v.fp, new Set()); byFp.get(v.fp).add(hub); }
  const fileNorm = normalizeSwapFileName(figma.root.name);

  // 1) 有效 Page 上的頂層實例 → 本地母元件與使用數
  const masters = new Map(); // id -> { node, active }
  const ckptKey = swapBuildCkptKey(activePagePattern || 'Key Screens|Handoff');
  if (restart) await figma.clientStorage.setAsync(ckptKey, null);
  let state = await figma.clientStorage.getAsync(ckptKey);
  if (!state || !state.data || !state.data.counts) state = { pagesDone: [], page: null, offset: 0, data: { counts: {} }, startedAt: new Date().toISOString() };
  const resumedPages = state.pagesDone.length, resumedOffset = state.offset || 0;
  await walkActiveTopInstancesResumable(pattern, ckptKey, '找出使用中的本地元件', state, async (ins, data) => {
    const main = await ins.getMainComponentAsync();
    if (!main || main.remote) return;
    const master = swapMasterOf(main);
    data.counts[master.id] = (data.counts[master.id] || 0) + 1;
  });
  for (const [id, active] of Object.entries(state.data.counts)) {
    const node = await figma.getNodeByIdAsync(id);
    if (node) masters.set(id, { node, active });
  }
  // 2) 這些本地母元件內部用到的本地元件（換完後還原內層替換時需要對應表）
  const queue = [...masters.values()].map((m) => m.node);
  while (queue.length) {
    const node = queue.shift();
    for (const ins of node.findAllWithCriteria({ types: ['INSTANCE'] })) {
      const main = await ins.getMainComponentAsync();
      if (!main || main.remote) continue;
      const master = swapMasterOf(main);
      if (masters.has(master.id)) continue;
      masters.set(master.id, { node: master, active: 0 });
      queue.push(master);
    }
  }

  // 3) 指紋配對
  const matched = []; const review = []; const unmatched = [];
  for (const { node: local, active } of masters.values()) {
    if (local.name.startsWith('_封存/')) continue;
    const variants = swapVariantsOf(local);
    const fps = variants.map(swapFingerprint);
    const scores = new Map();
    for (const fp of fps) for (const hub of byFp.get(fp) || []) scores.set(hub, (scores.get(hub) || 0) + 1);
    const bySource = index.sets.filter((h) => h.sourceNodeId === local.id && (normalizeSwapFileName(h.sourceFile) === fileNorm || scores.get(h)));
    const ranked = [...scores.entries()].map(([hub, score]) => ({ hub, score, source: bySource.includes(hub) ? 1 : 0, sameCount: hub.variants.length === variants.length ? 1 : 0, sameName: hub.name === local.name ? 1 : 0 }))
      .sort((a, b) => b.score - a.score || b.source - a.source || b.sameCount - a.sameCount || b.sameName - a.sameName || a.hub.canonicalId.localeCompare(b.hub.canonicalId));
    for (const hub of bySource) if (!scores.has(hub)) ranked.push({ hub, score: 0, source: 1, sameCount: 0, sameName: 0 });
    // v1.3.1：表頭元件與儲存格／列元件不互相配對（例：本地「編號與數值」被配到 Hub「order-table-header」）。
    // 角色不同的候選移到最後；若只剩角色不同的候選，放進 review 並註明，不自動替換。
    const localHeader = swapIsHeaderName(local.name);
    const roleOk = (r) => swapIsHeaderName(`${r.hub.name} ${r.hub.canonicalId || ''}`) === localHeader;
    const okRanked = ranked.filter(roleOk); const roleMismatch = ranked.filter((r) => !roleOk(r));
    const best = okRanked[0] || roleMismatch[0];
    const page = swapPageOf(local);
    const row = { local: local.id, localName: local.name, localPage: page ? page.name : '', activeInstances: active };
    if (!best) {
      // v1.3.4：本地（候選）元件找不到，最常見的原因是已收錄進 Hub，但 Hub 指紋索引沒有加入收錄後的 Page。
      unmatched.push(/候選|candidate/i.test(local.name) ? { ...row, reason: `可能已收錄進 Hub，但 Hub 指紋索引（建立於 ${index.builtAt || '未知'}）沒有它：到 Hub 檔收錄後的 Page 按「把目前 Page 加入 Hub 指紋索引」，再重新產生計畫` } : row);
      continue;
    }
    if (!okRanked.length) { review.push({ ...row, hubKey: best.hub.key, hubName: best.hub.name, canonicalId: best.hub.canonicalId, matchedVariants: `${best.score}/${variants.length}`, how: 'roleMismatch', reason: localHeader ? '本地是表頭，Hub 候選是儲存格／列，不自動替換' : '本地是儲存格／列，Hub 候選是表頭，不自動替換' }); continue; }
    const entry = { ...row, hubKey: best.hub.key, hubName: best.hub.name, canonicalId: best.hub.canonicalId, matchedVariants: `${best.score}/${variants.length}`, how: best.score === variants.length ? (best.source ? 'sourceRef+fingerprint' : 'fingerprint') : (best.source ? 'sourceRef' : 'partial') };
    const ties = okRanked.slice(1).filter((r) => r.score === best.score).map((r) => r.hub.canonicalId);
    if (ties.length) entry.alsoMatches = ties.slice(0, 5);
    if (!best.hub.key) { unmatched.push({ ...row, reason: `${best.hub.canonicalId} 沒有 key（Hub 尚未發布）` }); continue; }
    (best.score === variants.length ? matched : review).push(entry);
  }
  const byActive = (a, b) => b.activeInstances - a.activeInstances || a.localName.localeCompare(b.localName);
  matched.sort(byActive); review.sort(byActive); unmatched.sort(byActive);
  const plan = { format: 'bdhm-swap-plan', fileName: figma.root.name, fileKey: figma.fileKey || '', hubFileName: index.hubFileName, createdAt: new Date().toISOString(), activePagePattern: activePagePattern || 'Key Screens|Handoff', batchSize: 120, archiveEmptied: false, checkNestedVariants: true, sets: matched, review, unmatched };
  await figma.clientStorage.setAsync(swapLastPlanKey(), plan);
  await figma.clientStorage.setAsync(ckptKey, null);
  send({ type: 'swap-plan-built', plan, resumedPages, resumedOffset, matched: matched.length, review: review.length, unmatched: unmatched.length, staleCandidates: unmatched.filter((x) => /候選|candidate/i.test(x.localName)).length, indexBuiltAt: index.builtAt || '', activeInstances: matched.reduce((a, x) => a + x.activeInstances, 0) });
}

async function importHubForSwap(key, cache) {
  if (cache.has(key)) return cache.get(key);
  let variants = [];
  try {
    const set = await figma.importComponentSetByKeyAsync(key);
    variants = set.children.filter((c) => c.type === 'COMPONENT');
  } catch (_) {
    try { variants = [await figma.importComponentByKeyAsync(key)]; } catch (__) { variants = []; }
  }
  cache.set(key, variants);
  return variants;
}

function swapFillKey(node) {
  try {
    return JSON.stringify((node.fills || []).filter((f) => f.visible !== false).map((f) => f.type === 'SOLID' ? [f.color.r, f.color.g, f.color.b].map((x) => Math.round(x * 255)).join(',') : f.type));
  } catch (_) { return '?'; }
}

function mapSwapVariants(localVariants, hubVariants) {
  const fps = new Map();
  const fpOf = (n) => { if (!fps.has(n.id)) { let f = ''; try { f = swapFingerprint(n); } catch (_) {} fps.set(n.id, f); } return fps.get(n.id); };
  const result = new Map();
  const used = new Set();
  localVariants.forEach((v, i) => {
    let best = null; let bestScore = -1;
    hubVariants.forEach((h, j) => {
      let s = 0;
      if (fpOf(h) === fpOf(v)) s += 6;
      if (h.name === v.name) s += 4;
      if (swapFillKey(h) === swapFillKey(v)) s += 2;
      if (Math.round(h.width) === Math.round(v.width) && Math.round(h.height) === Math.round(v.height)) s += 3;
      if (!used.has(j)) s += 1;
      if (j === i) s += 0.5;
      if (s > bestScore) { bestScore = s; best = j; }
    });
    if (best !== null) { used.add(best); result.set(v.id, hubVariants[best]); }
  });
  return result;
}

function swapPageOf(node) { let p = node; while (p && p.type !== 'PAGE') p = p.parent; return p; }
// 實例若在另一個實例裡（由外層元件決定），或在本地母元件定義裡（改了會連帶影響歷史 Page），都不直接替換。
function swapHasInstanceAncestor(node) { let p = node.parent; while (p && p.type !== 'PAGE') { if (p.type === 'INSTANCE' || p.type === 'COMPONENT' || p.type === 'COMPONENT_SET') return true; p = p.parent; } return false; }
function swapHiddenUp(node) { let p = node; while (p && p.type !== 'PAGE') { if (p.visible === false) return true; p = p.parent; } return false; }
function swapWalk(root, cb) { const rec = (n, path, d) => { cb(n, path, d); if ('children' in n) n.children.forEach((c, i) => rec(c, `${path}/${i}`, d + 1)); }; rec(root, '', 0); }
function swapFind(root, path) { let n = root; for (const i of path.split('/').filter(Boolean).map(Number)) { n = n && n.children ? n.children[i] : null; } return n; }
// v1.6.0：照圖層名稱找回同一個圖層。路徑每段是「名稱#同名第幾個」，本地和 Hub 內部順序或多一層包裝不同時，
// 不會再把覆寫套到別的圖層。找不到同名圖層就跳過（交給 swapSameResult 判斷要不要換回），不猜位置。
function swapNamePathOf(root, node) {
  const segs = [];
  let n = node;
  while (n && n !== root && n.parent) {
    const sibs = n.parent.children || [];
    let k = 0; for (const c of sibs) { if (c === n) break; if (c.name === n.name) k += 1; }
    segs.unshift(`${n.name}#${k}`);
    n = n.parent;
  }
  return n === root ? segs : null;
}
function swapFindByNamePath(root, segs) {
  let n = root;
  for (const seg of segs || []) {
    const cut = seg.lastIndexOf('#'); const name = seg.slice(0, cut); const k = Number(seg.slice(cut + 1));
    if (!n || !('children' in n)) return null;
    const same = n.children.filter((c) => c.name === name);
    n = same[k] || null;
  }
  return n;
}
// 先照名稱找；名稱路徑在新結構找不到時，同一個位置的圖層名稱、型別都相同才用位置。
// 新結構和快照一模一樣（每個位置的型別都相同、沒有多也沒有少）→ 照位置還原（保留改過名稱的圖層）。
function swapSameShape(ins, snap) {
  if (!snap.types) return true;
  let same = true; let count = 0;
  swapWalk(ins, (n, path) => { if (n === ins || !same) return; count += 1; if (snap.types[path] !== n.type) same = false; });
  return same && count === Object.keys(snap.types).length;
}
function swapResolve(ins, snap, path, byIndex) {
  if (byIndex) return swapFind(ins, path);
  const segs = snap.np && snap.np[path];
  if (segs) { const d = swapFindByNamePath(ins, segs); if (d) return d; }
  const d = swapFind(ins, path);
  if (d && snap.names[path] === d.name && (!snap.types || snap.types[path] === d.type)) return d;
  // 多包一層或搬了位置：名稱和型別在原本、新結構裡都只出現一次，才認定是同一個圖層
  const name = snap.names[path]; const type = snap.types && snap.types[path];
  if (!snap.nameCount) { snap.nameCount = {}; for (const p of Object.keys(snap.names)) { const k = `${snap.types && snap.types[p]}|${snap.names[p]}`; snap.nameCount[k] = (snap.nameCount[k] || 0) + 1; } }
  if (snap.nameCount[`${type}|${name}`] !== 1) return null;
  let hit = null; let count = 0;
  swapWalk(ins, (n) => { if (n !== ins && n.name === name && (!type || n.type === type)) { count += 1; hit = n; } });
  return count === 1 ? hit : null;
}
function swapTexts(node) { const t = []; swapWalk(node, (d) => { if (d.type === 'TEXT' && d.visible) t.push(d.characters); }); return t.join('¦'); }
function swapGeometry(node) { return [Math.round(node.width), Math.round(node.height)].concat(('children' in node) ? node.children.filter((c) => c.visible).map((c) => Math.round(c.width)) : []); }
function swapPadOf(n) { return (n.layoutMode && n.layoutMode !== 'NONE') ? SWAP_PAD_KEYS.map((k) => n[k]) : null; }
function swapSetPad(n, p) { if (!p || !n.layoutMode || n.layoutMode === 'NONE') return; SWAP_PAD_KEYS.forEach((k, i) => { if (n[k] !== p[i]) { try { n[k] = p[i]; } catch (_) {} } }); }

async function swapLoadFonts(textNode) {
  try {
    if (textNode.fontName === figma.mixed) { for (const f of textNode.getRangeAllFontNames(0, textNode.characters.length)) await figma.loadFontAsync(f); }
    else await figma.loadFontAsync(textNode.fontName);
    return true;
  } catch (_) { return false; }
}

async function swapSnapshot(ins) {
  const snap = { name: ins.name, w: ins.width, h: ins.height, lh: ins.layoutSizingHorizontal, lv: ins.layoutSizingVertical, mn: ins.minWidth, mx: ins.maxWidth, pad: swapPadOf(ins), names: {}, types: {}, np: {}, text: {}, vis: {}, mains: {}, geo: {}, pads: {}, pos: swapPosOf(ins), poss: {} };
  const pending = [];
  swapWalk(ins, (d, path, depth) => {
    if (d === ins) return;
    snap.names[path] = d.name; snap.types[path] = d.type; snap.np[path] = swapNamePathOf(ins, d); snap.vis[path] = d.visible;
    if (d.type === 'TEXT') snap.text[path] = d.characters;
    if (d.type === 'INSTANCE') pending.push([path, d]);
    if (depth <= 3 && d.layoutSizingHorizontal) snap.geo[path] = [d.layoutSizingHorizontal, d.layoutSizingVertical, d.width, d.height, d.minWidth, d.maxWidth];
    if (depth <= 3) { const p = swapPadOf(d); if (p) snap.pads[path] = p; const q = swapPosOf(d); if (q && q.lp === 'ABSOLUTE') snap.poss[path] = q; }
  });
  snap.mainNames = {};
  for (const [path, d] of pending) { const mc = await d.getMainComponentAsync(); if (mc) { snap.mains[path] = mc; snap.mainNames[path] = mc.name; } }
  snap.texts = swapTexts(ins);
  snap.geometry = swapGeometry(ins);
  return snap;
}

async function swapRestore(ins, snap, goalFor, stats) {
  let byIndex = swapSameShape(ins, snap);
  for (const path of Object.keys(snap.mains).sort((a, b) => a.split('/').length - b.split('/').length)) {
    const d = swapResolve(ins, snap, path, byIndex); if (!d || d.type !== 'INSTANCE') continue;
    let goal = goalFor(snap.mains[path]);
    const cur = await d.getMainComponentAsync();
    // v1.1.39：計畫裡沒有這個內層元件的對應（例如 Core 的「結果比分輸入」），但換上的 Hub 元件內層同一組裡
    // 就有同名 variant（狀態=尚未輸入）→ 改指到那個 variant，不要停在 Hub 的預設值。
    if (!goal && goalFor.keepSameName && cur && cur.parent && cur.parent.type === 'COMPONENT_SET' && snap.mains[path] && cur.name !== snap.mains[path].name) {
      goal = cur.parent.children.find((v) => v.type === 'COMPONENT' && v.name === snap.mains[path].name) || null;
      if (goal && stats) stats.siblingVariant = (stats.siblingVariant || 0) + 1;
    }
    if (!goal) continue;
    if (cur && (cur.id === goal.id || (cur.key && cur.key === goal.key))) continue;
    // v1.1.33：換成 Hub 時，若 Hub 元件內層已經是同名 variant（例如 Core 的「項目/狀態=已勾選」），保留 Hub 的內層，
    // 不再改指到計畫裡另一個同名本地元件的 Hub 對應；否則內層文字覆寫會被重置（報表紀錄 自訂欄位顯示 的案例）。
    if (goalFor.keepSameName && cur && cur.name === snap.mains[path].name) continue;
    try { d.mainComponent = goal; } catch (_) {}
  }
  byIndex = swapSameShape(ins, snap);
  const textNodes = [];
  const seen = new Set();
  for (const path of Object.keys(snap.names)) {
    const d = swapResolve(ins, snap, path, byIndex);
    if (!d || seen.has(d.id)) { if (stats) stats.unresolved = (stats.unresolved || 0) + 1; continue; }
    seen.add(d.id);
    if (d.visible !== snap.vis[path]) { try { d.visible = snap.vis[path]; } catch (_) {} }
    if (d.type === 'TEXT' && path in snap.text && d.characters !== snap.text[path]) textNodes.push([d, snap.text[path]]);
    if (byIndex && d.type !== 'TEXT' && d.name !== snap.names[path]) { try { d.name = snap.names[path]; } catch (_) {} }
  }
  for (const [d, txt] of textNodes) { if (await swapLoadFonts(d)) { try { d.characters = txt; } catch (_) { stats.fontFail += 1; } } else stats.fontFail += 1; }
  swapSetPad(ins, snap.pad);
  for (const [path, p] of Object.entries(snap.pads)) { const d = swapResolve(ins, snap, path, byIndex); if (d) swapSetPad(d, p); }
  for (const path of Object.keys(snap.geo).sort((a, b) => b.split('/').length - a.split('/').length)) {
    const d = swapResolve(ins, snap, path, byIndex); if (!d || !d.layoutSizingHorizontal) continue;
    const [sh, sv, w, h, mn, mx] = snap.geo[path];
    if (d.minWidth !== mn) { try { d.minWidth = mn; } catch (_) {} }
    if (d.maxWidth !== mx) { try { d.maxWidth = mx; } catch (_) {} }
    if (d.layoutSizingHorizontal !== sh) { try { d.layoutSizingHorizontal = sh; } catch (_) {} }
    if (d.layoutSizingVertical !== sv) { try { d.layoutSizingVertical = sv; } catch (_) {} }
    try { if ((sh === 'FIXED' && Math.abs(d.width - w) > 0.5) || (sv === 'FIXED' && Math.abs(d.height - h) > 0.5)) d.resize(sh === 'FIXED' ? w : d.width, sv === 'FIXED' ? h : d.height); } catch (_) {}
  }
  if (ins.minWidth !== snap.mn) { try { ins.minWidth = snap.mn; } catch (_) {} }
  if (ins.maxWidth !== snap.mx) { try { ins.maxWidth = snap.mx; } catch (_) {} }
  try { if (snap.lh && ins.layoutSizingHorizontal !== snap.lh) ins.layoutSizingHorizontal = snap.lh; if (snap.lv && ins.layoutSizingVertical !== snap.lv) ins.layoutSizingVertical = snap.lv; } catch (_) {}
  try {
    const fw = snap.lh !== 'FILL' && snap.lh !== 'HUG'; const fh = snap.lv !== 'FILL' && snap.lv !== 'HUG';
    if ((fw && Math.abs(ins.width - snap.w) > 0.5) || (fh && Math.abs(ins.height - snap.h) > 0.5)) ins.resize(fw ? snap.w : ins.width, fh ? snap.h : ins.height);
  } catch (_) {}
  // v1.1.42：絕對定位（ABSOLUTE）的實例與內層，換元件後要維持原本的定位與座標（例如浮在表格右側的「操作」欄）。
  for (const [path, q] of Object.entries(snap.poss || {})) { const d = swapResolve(ins, snap, path, byIndex); if (d) swapSetPos(d, q); }
  if (snap.pos) swapSetPos(ins, snap.pos);
  if (ins.name !== snap.name) ins.name = snap.name;
}

function swapPosOf(node) {
  if (!node || !('layoutPositioning' in node) || !node.parent || !node.parent.layoutMode || node.parent.layoutMode === 'NONE') return null;
  return { lp: node.layoutPositioning, x: node.x, y: node.y };
}
function swapSetPos(node, q) {
  if (!q || !('layoutPositioning' in node)) return;
  try { if (node.layoutPositioning !== q.lp) node.layoutPositioning = q.lp; } catch (_) {}
  if (q.lp === 'ABSOLUTE') { try { if (Math.abs(node.x - q.x) > 0.5) node.x = q.x; if (Math.abs(node.y - q.y) > 0.5) node.y = q.y; } catch (_) {} }
}

function swapVariantValues(name) { return String(name).split(',').map((p) => (p.split('=')[1] || '').trim()).sort().join('|'); }
async function swapSameResult(ins, snap, checkNested) {
  if (checkNested) {
    for (const [path, name] of Object.entries(snap.mainNames || {})) {
      if (!/=/.test(name)) continue;
      const d = swapResolve(ins, snap, path, swapSameShape(ins, snap));
      if (!d || d.type !== 'INSTANCE' || !d.visible) continue;
      const mc = await d.getMainComponentAsync();
      // v1.5.10：Hub 收錄時常把屬性改名（例：帳號啟用狀態 → 帳號狀態），值相同就算同一個狀態
      if (mc && /=/.test(mc.name) && mc.name !== name && swapVariantValues(mc.name) !== swapVariantValues(name)) return { ok: false, reason: `內層狀態不同：${d.name} ${name} → ${mc.name}` };
    }
  }
  if (snap.pos && snap.pos.lp === 'ABSOLUTE' && ins.layoutPositioning !== 'ABSOLUTE') return { ok: false, reason: '絕對定位被改成自動排列' };
  const after = swapTexts(ins);
  if (after !== snap.texts) return { ok: false, reason: `文字不同：${snap.texts.slice(0, 40)} → ${after.slice(0, 40)}` };
  const g = swapGeometry(ins);
  if (g.length !== snap.geometry.length || g.some((v, i) => Math.abs(v - snap.geometry[i]) > 2)) return { ok: false, geometryOnly: true, reason: `尺寸不同：${snap.geometry.join(',')} → ${g.join(',')}` };
  return { ok: true };
}

// v1.1.36：prepareSwap 不再一開始就匯入全部 Hub 元件。試算完全不匯入；執行時只匯入本批用得到的組
//（本批目標實例所屬的組，加上這些實例內層引用到的其他本地組），避免組數多的檔案卡住。
async function prepareSwap(planInput) {
  const plan = parseSwapPlan(planInput);
  const cache = new Map();
  const sets = [];
  const vmap = new Map(); // local variant id -> hub variant (for nested restore)
  const variantToSet = new Map();
  for (const entry of plan.sets) {
    const local = await figma.getNodeByIdAsync(entry.local);
    if (!local || (local.type !== 'COMPONENT_SET' && local.type !== 'COMPONENT')) { sets.push({ entry, error: '找不到本地元件', targets: [] }); continue; }
    const localVariants = swapVariantsOf(local);
    const set = { entry, local, localVariants, mapping: null, imported: false, targets: [] };
    for (const v of localVariants) variantToSet.set(v.id, set);
    sets.push(set);
  }
  return { plan, sets, vmap, variantToSet, cache };
}

async function ensureSwapSetImported(prepared, set) {
  if (!set || set.imported || set.error) return set && !set.error;
  set.imported = true;
  const hubVariants = await importHubForSwap(set.entry.hubKey, prepared.cache);
  if (!hubVariants.length) { set.error = 'Hub 元件無法匯入（可能尚未發布或 Library 未啟用）'; return false; }
  set.mapping = mapSwapVariants(set.localVariants, hubVariants);
  for (const [k, v] of set.mapping) prepared.vmap.set(k, v);
  return true;
}

function swapYield() { return typeof setTimeout === 'function' ? new Promise((resolve) => setTimeout(resolve, 0)) : Promise.resolve(); }

// 只走有效 Page 的頂層實例；不呼叫 getInstancesAsync()，避免 Figma 為了找實例把歷史 Page 全部載入。
async function collectSwapTargets(prepared, skipIds) {
  const key = swapTargetsKey(prepared.plan);
  let state = swapTargetCache && swapTargetCache.key === key ? swapTargetCache.state : await figma.clientStorage.getAsync(key);
  if (!state || !state.data || !Array.isArray(state.data.items)) state = { pagesDone: [], page: null, offset: 0, data: { items: [] }, complete: false };
  if (!state.complete) {
    await walkActiveTopInstancesResumable(prepared.plan.pattern, key, '找出要替換的實例', state, async (ins, data) => {
      const main = await ins.getMainComponentAsync();
      if (main && prepared.variantToSet.get(main.id)) data.items.push([ins.id, main.id]);
    });
    state.complete = true;
    await figma.clientStorage.setAsync(key, state);
  }
  swapTargetCache = { key, state };
  for (const [id, mainId] of state.data.items) {
    if (skipIds && skipIds.has(id)) continue;
    const set = prepared.variantToSet.get(mainId);
    if (set) set.targets.push([id, mainId]);
  }
}
async function saveSwapTargets() { if (swapTargetCache) await figma.clientStorage.setAsync(swapTargetCache.key, swapTargetCache.state); }
// 試算找到的目標清單存在 clientStorage（同一份計畫）；換好或保留本地的會從清單移除，關掉插件或換版本後仍可接續。
let swapTargetCache = null;

function swapProgressKey(plan) { return `bdhm-swap-progress:${plan.fileKey || figma.fileKey || figma.root.name}:${plan.createdAt || ''}`; }

async function dryRunSwapPlan(planInput) {
  const prepared = await prepareSwap(planInput);
  const saved = await figma.clientStorage.getAsync(swapProgressKey(prepared.plan));
  const skipIds = new Set((saved && saved.kept || []).map((k) => k.nodeId));
  await collectSwapTargets(prepared, skipIds);
  const rows = prepared.sets.map((s) => ({
    local: s.entry.local,
    localName: s.local ? s.local.name : '',
    hub: s.entry.note || s.entry.hubName || s.entry.hubKey.slice(0, 10),
    instances: s.targets.length,
    variants: s.mapping ? [...s.mapping].map(([lid, hv]) => `${(s.localVariants.find((x) => x.id === lid) || {}).name || lid} → ${hv.name}`) : (s.localVariants || []).map((v) => v.name).slice(0, 12).concat(s.entry.matchedVariants ? [`（產生計畫時吻合：${s.entry.matchedVariants}；試算不匯入 Hub，執行時才匯入）`] : ['（試算不匯入 Hub，執行時才匯入）']),
    error: s.error || ''
  }));
  const total = rows.reduce((a, r) => a + r.instances, 0);
  const batchSize = Math.max(10, Number(prepared.plan.batchSize) || 120);
  send({ type: 'swap-plan-checked', rows, total, batches: Math.ceil(total / batchSize), batchSize, fileName: figma.root.name, previouslyKept: skipIds.size });
}

// v1.1.31：每次只處理 batchSize 個實例（預設 120），處理完回報剩餘數量，再按一次繼續。
// 已經換成 Hub 的實例不會再被找到；比對不一致而換回本地的實例記在 clientStorage，後續批次會略過。
async function runSwapPlan(planInput) {
  const prepared = await prepareSwap(planInput);
  const progressKey = swapProgressKey(prepared.plan);
  const saved = await figma.clientStorage.getAsync(progressKey) || { swapped: 0, hidden: 0, fontFail: 0, kept: [], versionSaved: '', batches: 0 };
  const skipIds = new Set(saved.kept.map((k) => k.nodeId));
  await collectSwapTargets(prepared, skipIds);
  const batchSize = Math.max(10, Number(prepared.plan.batchSize) || 120);
  const queue = [];
  for (const set of prepared.sets) for (const t of set.targets) queue.push([set, ...t]);
  const batch = queue.slice(0, batchSize);
  const stats = { swapped: 0, kept: [], hidden: 0, fontFail: 0, perSet: new Map() };

  if (batch.length && !saved.versionSaved) {
    const title = `BDHM 換成 Hub 前 ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
    try { if (typeof figma.saveVersionHistoryAsync === 'function') { await figma.saveVersionHistoryAsync(title, '由 Backoffice Design Hub Manager 在執行「換成 Hub」前自動建立'); saved.versionSaved = title; } } catch (_) {}
  }

  // 只匯入本批用得到的 Hub 元件：本批實例所屬的組 + 這些實例內層引用到的其他本地組
  const needed = new Set(batch.map(([set]) => set));
  for (const [, id] of batch) {
    const ins = await figma.getNodeByIdAsync(id);
    if (!ins || !('findAllWithCriteria' in ins)) continue;
    for (const inner of ins.findAllWithCriteria({ types: ['INSTANCE'] })) {
      const mc = await inner.getMainComponentAsync();
      const owner = mc && prepared.variantToSet.get(mc.id);
      if (owner) needed.add(owner);
    }
  }
  let importedCount = 0;
  for (const set of needed) { importedCount += 1; if (importedCount % 5 === 0) { progress('匯入本批需要的 Hub 元件', importedCount, needed.size); await swapYield(); } await ensureSwapSetImported(prepared, set); }
  const forward = (want) => prepared.vmap.get(want.id) || (want.remote ? want : null);
  forward.keepSameName = true;
  const back = (want) => want;
  let done = 0;
  for (const [set, id, localVariantId] of batch) {
    done += 1;
    if (done % 10 === 0) progress('替換為 Hub 元件', done, batch.length);
    const per = stats.perSet.get(set) || { local: set.entry.local, name: set.local.name, swapped: 0, kept: 0 };
    stats.perSet.set(set, per);
    const ins = await figma.getNodeByIdAsync(id);
    if (!ins || ins.type !== 'INSTANCE') continue;
    if (done % 20 === 0) await swapYield();
    const target = set.mapping && set.mapping.get(localVariantId);
    if (swapTargetCache) swapTargetCache.state.data.items = swapTargetCache.state.data.items.filter((x) => x[0] !== id);
    const original = await ins.getMainComponentAsync();
    if (!target || !original) continue;
    const snap = await swapSnapshot(ins);
    let check;
    try {
      ins.mainComponent = target;
      await swapRestore(ins, snap, forward, stats);
      if (swapHiddenUp(ins)) { stats.hidden += 1; stats.swapped += 1; per.swapped += 1; continue; }
      check = await swapSameResult(ins, snap, prepared.plan.checkNestedVariants !== false);
    } catch (error) {
      check = { ok: false, reason: `替換時發生錯誤：${friendlyError(error)}` };
    }
    if (check.ok) { stats.swapped += 1; per.swapped += 1; continue; }
    // 換回本地元件，保持原樣
    const swappedGeometry = swapGeometry(ins);
    try { ins.mainComponent = original; await swapRestore(ins, snap, back, stats); } catch (error) { check.reason += `；換回時也發生錯誤：${friendlyError(error)}`; }
    // v1.1.32：只有尺寸不同、而且換回本地後也重排成同樣尺寸，代表差異來自字型重新排版（快取的舊排版），不是 Hub 元件不一致 → 照樣換成 Hub。
    if (check.geometryOnly) {
      const reverted = swapGeometry(ins);
      if (reverted.length === swappedGeometry.length && reverted.every((v, i) => Math.abs(v - swappedGeometry[i]) <= 2) && swapTexts(ins) === snap.texts) {
        try {
          ins.mainComponent = target; await swapRestore(ins, snap, forward, stats);
          const again = swapGeometry(ins);
          if (again.length === reverted.length && again.every((v, i) => Math.abs(v - reverted[i]) <= 2) && swapTexts(ins) === snap.texts) { stats.swapped += 1; stats.reflowed = (stats.reflowed || 0) + 1; per.swapped += 1; continue; }
          ins.mainComponent = original; await swapRestore(ins, snap, back, stats);
        } catch (_) { try { ins.mainComponent = original; await swapRestore(ins, snap, back, stats); } catch (__) {} }
      }
    }
    per.kept += 1;
    stats.kept.push({ nodeId: id, set: set.local.name, page: (swapPageOf(ins) || {}).name || '', reason: check.reason });
  }
  if (batch.length) figma.commitUndo();
  await saveSwapTargets();

  const remaining = Math.max(0, queue.length - batch.length);
  const total = { reflowed: (saved.reflowed || 0) + (stats.reflowed || 0), swapped: saved.swapped + stats.swapped, hidden: saved.hidden + stats.hidden, fontFail: saved.fontFail + stats.fontFail, unresolved: (saved.unresolved || 0) + (stats.unresolved || 0), kept: saved.kept.concat(stats.kept), versionSaved: saved.versionSaved, batches: saved.batches + (batch.length ? 1 : 0) };
  await figma.clientStorage.setAsync(progressKey, total);

  const archived = [];
  if (!remaining && prepared.plan.archiveEmptied === true) {
    // 只有明確開啟才做：需要查全檔實例數，大型檔案會載入歷史 Page。
    for (const set of prepared.sets) {
      if (set.error || !set.local || set.local.removed) continue;
      let count = 0;
      for (const v of set.localVariants) count += (await v.getInstancesAsync()).length;
      if (count === 0 && !set.local.name.startsWith('_封存/')) { set.local.name = `_封存/${set.local.name}`; archived.push(set.local.name); }
    }
  }
  const emptiedOnActivePages = remaining ? [] : prepared.sets.filter((s) => !s.error && s.local && !s.local.name.startsWith('_封存/') && !total.kept.some((k) => k.set === s.local.name)).map((s) => s.local.name);
  progress('替換為 Hub 元件', batch.length, batch.length);
  figma.notify(remaining ? `本批換成 Hub ${stats.swapped} 個，還剩 ${remaining} 個，請再按一次「執行替換」。` : `全部完成：累計換成 Hub ${total.swapped} 個，保留本地 ${total.kept.length} 個。`);
  send({ type: 'swap-plan-result', fileName: figma.root.name, batch: { swapped: stats.swapped, kept: stats.kept.length, processed: batch.length }, remaining, reflowed: total.reflowed, swapped: total.swapped, hidden: total.hidden, fontFail: total.fontFail, unresolved: total.unresolved, kept: total.kept, versionSaved: total.versionSaved, batches: total.batches, perSet: [...stats.perSet.values()], archived, emptiedOnActivePages });
}

// ───────────────────────────── 設計 QA（v1.1.34） ─────────────────────────────
// 在本機掃描目前 Page（或選取範圍），依規則檔找出「機械式」的設計問題，輸出報告 JSON。
// 規則預設值寫在這裡；智庫 policies/screen-qa-rules.json 是同一份規則，可貼進 QA 分頁覆蓋。
// 只讀不寫：QA 不修改任何節點，也不呼叫 getPublishStatusAsync／componentPropertyDefinitions。
const QA_RULES_KEY = 'bdhm-qa-rules-v1';
const DEFAULT_QA_RULES = {
  format: 'bdhm-qa-rules',
  version: 1,
  skipSectionPattern: '封存|WF 原始|生成稿',
  requiredSections: [
    { id: 'screens', label: '畫面區（HM_系統後台-<功能>--<YYYY/MM/DD> 修正，或含 PC-／Tablet-／Mobile- 畫面的 Section）', pattern: '^HM_(系統|平台)後台-.+--\\d{4}/\\d{2}/\\d{2} 修正$', orScreenFrames: true },
    { id: 'userflows', label: 'User Flows/Story-<功能>', pattern: '^User Flows/Story-' },
    { id: 'components', label: '元件', pattern: '^元件$' },
    { id: 'content', label: '畫面內容組件', pattern: '^畫面內容組件$' },
    { id: 'userstory', label: '📌 userstory', pattern: '^📌 userstory' }
  ],
  nav: { framePattern: '^快捷導覽$', requiredItems: ['畫面內容組件', '元件', 'User Flows/Story'] },
  textStyleExemptPattern: '快捷導覽|userstory|us\\.root',
  placeholderPattern: '^(YYYY|MM|DD|審核人)$',
  scenarioLabelMaxChars: { PC: 40, Tablet: 12, Mobile: 6 },
  dialogPattern: '彈窗|視窗|提示|Dialog|dialog',
  buttonPattern: 'button|Button|按鈕|botton',
  dividerPattern: '^(Divider|divider|line|Line|分隔線?)$',
  checkLocalComponents: true,
  checkTextStyle: true,
  checkPlaceholder: true,
  maxIssuesPerRule: 150
};

const QA_RULE_LABELS = {
  'required-section': '缺少必要 Section',
  'nav-missing': '快捷導覽缺項',
  'nav-link': '快捷導覽連結錯誤',
  'mode-name': 'Light／Dark 命名與變數模式不符',
  'overlap': 'Section／頂層物件重疊',
  'text-style': '文字沒套 Core 文字樣式',
  'placeholder': '佔位字',
  'text-overflow': '文字超出容器',
  'clipped-content': '內容被固定尺寸裁掉',
  'overlay': '遮罩或彈窗沒對齊',
  'double-divider': '相鄰兩條分隔線',
  'label-too-wide': '情境標籤比畫面寬或太長',
  'local-component': '交付稿使用本地元件',
  'mobile-dialog-button': '手機彈窗按鈕沒滿版'
};

async function loadQaRules() {
  const saved = await figma.clientStorage.getAsync(QA_RULES_KEY);
  return mergeQaRules(saved);
}

function mergeQaRules(input) {
  const base = JSON.parse(JSON.stringify(DEFAULT_QA_RULES));
  if (!input || typeof input !== 'object') return base;
  const out = { ...base, ...input };
  out.nav = { ...base.nav, ...(input.nav || {}) };
  out.scenarioLabelMaxChars = { ...base.scenarioLabelMaxChars, ...(input.scenarioLabelMaxChars || {}) };
  if (!Array.isArray(out.requiredSections)) out.requiredSections = base.requiredSections;
  out.maxIssuesPerRule = Math.max(10, Math.min(1000, Number(out.maxIssuesPerRule) || base.maxIssuesPerRule));
  return out;
}

function parseQaRules(text) {
  if (!String(text || '').trim()) return null;
  let value;
  try { value = JSON.parse(text); } catch (error) { throw new Error(`規則 JSON 格式錯誤：${error.message}`); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('規則 JSON 需要是一個物件。');
  if (value.format && value.format !== 'bdhm-qa-rules') throw new Error('這不是 QA 規則檔（format 應為 bdhm-qa-rules）。');
  for (const key of ['skipSectionPattern', 'textStyleExemptPattern', 'placeholderPattern', 'dialogPattern', 'buttonPattern', 'dividerPattern']) {
    if (value[key] != null) { try { new RegExp(value[key]); } catch (error) { throw new Error(`${key} 不是有效的正規表示式：${error.message}`); } }
  }
  return value;
}

async function saveQaRules(text) {
  const value = parseQaRules(text);
  if (value) await figma.clientStorage.setAsync(QA_RULES_KEY, value);
  else await figma.clientStorage.setAsync(QA_RULES_KEY, null);
  send({ type: 'qa-rules', rules: await loadQaRules(), custom: Boolean(value) });
}

function qaBox(node) {
  const b = node && node.absoluteBoundingBox;
  if (b) return { x: b.x, y: b.y, r: b.x + b.width, b: b.y + b.height, w: b.width, h: b.height };
  if (node && typeof node.x === 'number') return { x: node.x, y: node.y, r: node.x + node.width, b: node.y + node.height, w: node.width, h: node.height };
  return null;
}

function qaOverlap(a, b) { return a && b && a.x < b.r - 1 && a.r > b.x + 1 && a.y < b.b - 1 && a.b > b.y + 1; }

function qaIsDivider(node, re) {
  if (!node || node.visible === false) return false;
  if (re.test(String(node.name || ''))) return true;
  const w = node.width || 0, h = node.height || 0;
  return (h <= 1 && w >= 20) || (w <= 1 && h >= 20);
}

function qaDeviceOf(name) {
  const m = String(name || '').match(/^(PC|Tablet|Mobile)-/);
  return m ? m[1] : null;
}

async function runDesignQa(options) {
  const opts = options || {};
  const rules = mergeQaRules(opts.rules ? parseQaRules(opts.rules) : await figma.clientStorage.getAsync(QA_RULES_KEY));
  const useSelection = opts.scope === 'selection';
  let pages = [figma.currentPage];
  if (opts.scope === 'pages') {
    const ids = new Set(Array.isArray(opts.pageIds) ? opts.pageIds : []);
    pages = figma.root.children.filter((p) => ids.has(p.id));
    if (!pages.length) throw new Error('請至少勾選一個 Page。');
  }
  if (useSelection && !figma.currentPage.selection.length) throw new Error('請先選取要檢查的 Section 或畫面，或改用「檢查勾選的 Page」。');
  const re = {
    skip: new RegExp(rules.skipSectionPattern),
    exempt: new RegExp(rules.textStyleExemptPattern),
    placeholder: new RegExp(rules.placeholderPattern),
    dialog: new RegExp(rules.dialogPattern),
    button: new RegExp(rules.buttonPattern),
    divider: new RegExp(rules.dividerPattern)
  };
  const issues = [];
  const counts = {};
  let currentPageName = '';
  const add = (rule, severity, node, message) => {
    counts[rule] = (counts[rule] || 0) + 1;
    if (counts[rule] > rules.maxIssuesPerRule) return;
    issues.push({ rule, label: QA_RULE_LABELS[rule] || rule, severity, page: currentPageName, nodeId: node ? node.id : '', name: node ? String(node.name || '').slice(0, 80) : '', path: node ? qaPath(node) : '', message });
  };
  let visited = 0;
  const mainCache = new Map();
  for (const page of pages) {
    currentPageName = page.name;
    if (page !== figma.currentPage && typeof page.loadAsync === 'function') await page.loadAsync();
    const roots = useSelection ? [...page.selection] : [...page.children];
    if (!useSelection) await qaPageRules(page, rules, re, add);
    const stack = roots.filter((n) => n.visible !== false && !(n.type === 'SECTION' && re.skip.test(n.name))).map((n) => ({ node: n, ctx: { inInstance: false, exempt: re.exempt.test(n.name), device: qaDeviceOf(n.name), hScroll: false, clip: null } }));
    while (stack.length) {
      const { node, ctx } = stack.pop();
      visited += 1;
      if (visited % 2000 === 0) progress(`設計 QA 掃描中：${page.name.trim()}`, visited, visited + stack.length);
      await qaNodeRules(node, ctx, rules, re, add, mainCache);
      if (!('children' in node) || !node.children) continue;
      const box = qaBox(node);
      const childCtx = { ...ctx };
      if (node.type === 'INSTANCE') childCtx.inInstance = true;
      if (qaDeviceOf(node.name)) childCtx.device = qaDeviceOf(node.name);
      if (re.exempt.test(node.name)) childCtx.exempt = true;
      if (node.clipsContent && box && node.type !== 'SECTION') {
        childCtx.clip = box;
        if (node.children.some((c) => c.visible !== false && qaBox(c) && qaBox(c).r > box.r + 1)) childCtx.hScroll = true;
      }
      for (let i = node.children.length - 1; i >= 0; i -= 1) {
        const child = node.children[i];
        if (child.visible === false) continue;
        if (child.type === 'SECTION' && re.skip.test(child.name)) continue;
        stack.push({ node: child, ctx: childCtx });
      }
    }
  }
  const summary = { errors: issues.filter((i) => i.severity === 'error').length, warnings: issues.filter((i) => i.severity === 'warn').length, byRule: counts, visited, truncated: Object.entries(counts).filter(([, n]) => n > rules.maxIssuesPerRule).map(([rule, n]) => ({ rule, total: n })) };
  const report = { format: 'bdhm-qa-report', version: 1, pluginVersion: PLUGIN_VERSION, fileName: figma.root.name, fileKey: figma.fileKey || '', pages: pages.map((p) => ({ id: p.id, name: p.name.trim() })), scope: useSelection ? 'selection' : 'pages', scopeNodes: useSelection ? figma.currentPage.selection.map((n) => ({ id: n.id, name: n.name })) : [], createdAt: new Date().toISOString(), rulesVersion: rules.version, summary, issues };
  send({ type: 'qa-result', report });
  return report;
}

function listPagesForPicker() {
  send({ type: 'page-list', currentPageId: figma.currentPage.id, pages: figma.root.children.map((p) => ({ id: p.id, name: p.name })) });
}

function qaPath(node) {
  const names = [];
  let p = node.parent;
  while (p && p.type !== 'PAGE' && names.length < 6) {
    if (p.type === 'SECTION' || qaDeviceOf(p.name)) names.unshift(String(p.name).slice(0, 40));
    p = p.parent;
  }
  return names.join(' / ');
}

async function qaPageRules(page, rules, re, add) {
  const tops = page.children.filter((n) => n.visible !== false);
  const sections = tops.filter((n) => n.type === 'SECTION' && !re.skip.test(n.name));
  // 必要 Section
  for (const req of rules.requiredSections) {
    let pattern;
    try { pattern = new RegExp(req.pattern); } catch (_) { continue; }
    let found = sections.some((s) => pattern.test(s.name));
    if (!found && req.orScreenFrames) found = sections.some((s) => (s.children || []).some((c) => qaDeviceOf(c.name)) || (s.children || []).some((c) => c.type === 'SECTION' && /^(Light|Dark)--(PC|Tablet|Mobile)$/.test(c.name)));
    if (!found) add('required-section', 'error', null, `這個 Page 沒有「${req.label}」。`);
  }
  // 快捷導覽
  let navRe;
  try { navRe = new RegExp(rules.nav.framePattern); } catch (_) { navRe = /^快捷導覽$/; }
  const nav = tops.find((n) => n.type !== 'SECTION' && navRe.test(n.name));
  if (!nav) add('required-section', 'error', null, '這個 Page 沒有「快捷導覽」Frame。');
  else {
    const links = [];
    const walk = (n) => { if (n.visible === false) return; if (n.type === 'TEXT') links.push(n); if ('children' in n && n.children) n.children.forEach(walk); };
    walk(nav);
    const linked = [];
    for (const t of links) {
      const h = t.hyperlink;
      if (!h || h === figma.mixed) continue;
      if (h.type === 'URL') { add('nav-link', 'error', t, `「${t.characters}」連到網址 ${String(h.value).slice(0, 90)}，應改成連到本頁的 Section。`); continue; }
      if (h.type === 'NODE') {
        const target = await figma.getNodeByIdAsync(h.value);
        if (!target) { add('nav-link', 'error', t, `「${t.characters}」連到的節點 ${h.value} 不存在。`); continue; }
        if (ownerPage(target) !== page) add('nav-link', 'error', t, `「${t.characters}」連到其他 Page 的「${target.name}」。`);
        linked.push({ text: t.characters, target: target.name });
      }
    }
    for (const item of rules.nav.requiredItems) {
      if (!linked.some((l) => String(l.text).trim() === item && String(l.target).startsWith(item))) add('nav-missing', 'error', nav, `快捷導覽沒有連到本頁「${item}」的項目（文字與連結目標都要對）。`);
    }
    const nb = qaBox(nav);
    for (const s of sections) if (qaOverlap(nb, qaBox(s))) add('overlap', 'error', nav, `快捷導覽和「${s.name}」重疊。`);
  }
  // Section 之間重疊
  for (let i = 0; i < sections.length; i += 1) {
    for (let j = i + 1; j < sections.length; j += 1) {
      if (qaOverlap(qaBox(sections[i]), qaBox(sections[j]))) add('overlap', 'error', sections[i], `「${sections[i].name}」和「${sections[j].name}」重疊。`);
    }
  }
  // Light／Dark 命名與 Section 變數模式
  const modeNameCache = new Map();
  const modeNames = async (node) => {
    const modes = node.explicitVariableModes || {};
    const names = [];
    for (const [collectionId, modeId] of Object.entries(modes)) {
      const cacheKey = `${collectionId}|${modeId}`;
      if (!modeNameCache.has(cacheKey)) {
        let name = '';
        try {
          const collection = await figma.variables.getVariableCollectionByIdAsync(collectionId);
          const mode = collection && collection.modes.find((m) => m.modeId === modeId);
          name = mode ? mode.name : '';
        } catch (_) { name = ''; }
        modeNameCache.set(cacheKey, name);
      }
      names.push(modeNameCache.get(cacheKey));
    }
    return names;
  };
  const checkMode = async (s) => {
    const names = await modeNames(s);
    const dark = names.some((n) => /dark|深色/i.test(n));
    if (dark && /(^|--|-)Light(--|$)/.test(s.name)) add('mode-name', 'error', s, `「${s.name}」用的是 Dark 模式，名稱卻寫 Light。`);
    if (!dark && /(^|--|-)Dark(--|$)/.test(s.name) && !/Dark 預覽/.test(s.name)) {
      let p = s.parent, inherited = false;
      while (p && p.type !== 'PAGE') { if ((await modeNames(p)).some((n) => /dark|深色/i.test(n))) { inherited = true; break; } p = p.parent; }
      if (!inherited) add('mode-name', 'error', s, `「${s.name}」名稱寫 Dark，但沒有切到 Dark 變數模式。`);
    }
  };
  for (const s of sections) {
    await checkMode(s);
    for (const c of s.children || []) if (c.type === 'SECTION' && c.visible !== false) await checkMode(c);
  }
}

async function qaNodeRules(node, ctx, rules, re, add, mainCache) {
  const box = qaBox(node);
  if (node.type === 'TEXT') {
    // v1.5.10：畫面上方的「說明標籤」是給團隊看的註記，不是產品文字，不檢查 Core 文字樣式
    if (rules.checkTextStyle && !ctx.inInstance && !ctx.exempt && !(node.parent && node.parent.name === '說明標籤')) {
      const style = node.textStyleId;
      if (style === figma.mixed) add('text-style', 'warn', node, `「${String(node.characters).slice(0, 30)}」混用多種文字樣式，請整段套同一個 Core 樣式。`);
      else if (!style) add('text-style', 'warn', node, `「${String(node.characters).slice(0, 30)}」沒有套 Core 文字樣式。`);
    }
    if (rules.checkPlaceholder && !ctx.exempt && re.placeholder.test(String(node.characters).trim())) add('placeholder', 'warn', node, `「${node.characters}」看起來是佔位字，請改成實際範例資料。`);
    const parent = node.parent;
    const pb = parent && parent.type !== 'SECTION' && parent.type !== 'PAGE' ? qaBox(parent) : null;
    if (box && pb && node.layoutPositioning !== 'ABSOLUTE') {
      const overR = !ctx.hScroll && box.r > pb.r + 1;
      const overB = box.b > pb.b + 1;
      if (overR || overB) add('text-overflow', 'error', node, `「${String(node.characters).slice(0, 30)}」超出外框${overR ? `右側 ${Math.round(box.r - pb.r)}px` : ''}${overR && overB ? '、' : ''}${overB ? `下方 ${Math.round(box.b - pb.b)}px` : ''}。`);
    }
    return;
  }
  // 固定尺寸裁掉內容（例如固定高度 64 的頁首裝進三行）
  if (node.clipsContent && box && node.type !== 'SECTION' && 'children' in node) {
    const cut = node.children.find((c) => c.visible !== false && c.layoutPositioning !== 'ABSOLUTE' && qaBox(c) && qaBox(c).b > box.b + 1);
    if (cut) add('clipped-content', 'warn', node, `「${cut.name}」下緣超出「${node.name}」${Math.round(qaBox(cut).b - box.b)}px，被裁掉了；檢查固定高度／min-max height。`);
  }
  // 遮罩與彈窗
  if (node.type === 'RECTANGLE' && /^overlay$/i.test(node.name) && node.layoutPositioning === 'ABSOLUTE' && node.parent) {
    const p = node.parent;
    if (Math.abs(node.width - p.width) > 1 || Math.abs(node.height - p.height) > 1 || Math.abs(node.x) > 1 || Math.abs(node.y) > 1) add('overlay', 'error', node, `遮罩 ${Math.round(node.width)}×${Math.round(node.height)} 和畫面 ${Math.round(p.width)}×${Math.round(p.height)} 不一致。`);
    for (const d of p.children) {
      if (d === node || d.visible === false || d.type !== 'INSTANCE' || d.layoutPositioning !== 'ABSOLUTE') continue;
      const cx = (p.width - d.width) / 2, cy = (p.height - d.height) / 2;
      if (Math.abs(d.x - cx) > 1 || Math.abs(d.y - cy) > 1) add('overlay', 'error', d, `彈窗沒有置中（偏移 ${Math.round(d.x - cx)}, ${Math.round(d.y - cy)}）。`);
    }
  }
  // 相鄰分隔線
  if ('layoutMode' in node && node.layoutMode && node.layoutMode !== 'NONE' && node.layoutMode !== 'GRID' && 'children' in node) {
    const kids = node.children.filter((c) => c.visible !== false && c.layoutPositioning !== 'ABSOLUTE');
    for (let i = 1; i < kids.length; i += 1) if (qaIsDivider(kids[i - 1], re.divider) && qaIsDivider(kids[i], re.divider)) add('double-divider', 'warn', kids[i], `「${kids[i - 1].name}」和「${kids[i].name}」兩條分隔線相鄰。`);
  }
  // 情境標籤（Grid 內每格：標籤 Frame + 畫面 Frame）
  if (node.layoutMode === 'GRID' && 'children' in node) {
    for (const cell of node.children) {
      if (cell.visible === false || !('children' in cell) || cell.children.length < 2) continue;
      const label = cell.children[0], screen = cell.children.find((c) => qaDeviceOf(c.name));
      if (!screen) continue;
      if (label.width > screen.width + 1) add('label-too-wide', 'error', label, `情境標籤 ${Math.round(label.width)}px 比畫面 ${Math.round(screen.width)}px 寬，會撐開 Grid 欄寬。`);
      const device = qaDeviceOf(screen.name);
      const max = rules.scenarioLabelMaxChars[device];
      const texts = label.type === 'TEXT' ? [label] : ('findAll' in label ? label.findAll((t) => t.type === 'TEXT') : []);
      const len = texts.reduce((m, t) => Math.max(m, [...String(t.characters).replace(/\s/g, '')].length), 0);
      if (max && len > max) add('label-too-wide', 'warn', label, `${device} 情境標籤 ${len} 字，建議 ${max} 字內。`);
    }
  }
  if (node.type !== 'INSTANCE' || ctx.inInstance) return;
  // 交付稿只能用 Hub／Core（remote）或本頁候選元件
  let main = mainCache.get(node.id);
  if (main === undefined) { try { main = await node.getMainComponentAsync(); } catch (_) { main = null; } mainCache.set(node.id, main); }
  if (main && rules.checkLocalComponents && !main.remote) {
    const fullName = main.parent && main.parent.type === 'COMPONENT_SET' ? `${main.parent.name}` : main.name;
    if (!/候選/.test(fullName) && !/^_封存\//.test(fullName)) add('local-component', 'error', node, `用的是本檔的本地元件「${fullName}」，交付稿應改用 Hub／Core 版本（或標成「（候選）」）。`);
  }
  // 手機版彈窗按鈕滿版
  const variantName = main ? String(main.name) : '';
  const isMobileDialog = re.dialog.test(node.name) && (ctx.device === 'Mobile' || /Mobile/.test(variantName));
  if (isMobileDialog && 'findAll' in node) {
    const rows = node.findAll((n) => n.visible !== false && n.layoutMode === 'HORIZONTAL' && n.children && n.children.some((c) => c.type === 'INSTANCE' && c.visible !== false && re.button.test(c.name)));
    for (const row of rows) {
      const kids = row.children.filter((c) => c.visible !== false && c.layoutPositioning !== 'ABSOLUTE');
      if (!kids.length || !kids.every((c) => c.type === 'INSTANCE' && re.button.test(c.name))) continue;
      const inner = row.width - (row.paddingLeft || 0) - (row.paddingRight || 0);
      const used = kids.reduce((s, c) => s + c.width, 0) + (row.itemSpacing || 0) * (kids.length - 1);
      if (used < inner - 2) add('mobile-dialog-button', 'warn', node, `手機版彈窗按鈕沒有滿版（按鈕共 ${Math.round(used)}px／可用 ${Math.round(inner)}px）。`);
    }
  }
}

// ── v1.1.41：封存未使用的本地元件（低記憶體版）──────────────────────────────
// 每按一次只處理一個有效 Page（可自動連續），每頁、以及頁內每 2000 個實例存一次進度。
// 只讀最外層實例的母元件（不逐一讀巢狀實例），全部頁完成後再從母元件定義推出內層用到的元件。
// 候選只從有效 Page 上的母元件定義找（不載入其他 Page）。只改名加 `_封存/`，不刪除、不搬移。
function archiveCkptKey(pattern) { return `bdhm-archive-unused2:${figma.fileKey || figma.root.name}:${pattern}`; }
function archiveHasDefinitionAncestor(node) { let p = node.parent; while (p && p.type !== 'PAGE') { if (p.type === 'COMPONENT' || p.type === 'COMPONENT_SET') return true; p = p.parent; } return false; }
const ARCHIVE_CKPT_EVERY = 2000;

async function archiveUnusedScan(patternText, restart) {
  const patternKey = String(patternText || 'Key Screens|Handoff');
  const pattern = swapCompilePattern(patternText);
  const key = archiveCkptKey(patternKey);
  let st = restart ? null : await figma.clientStorage.getAsync(key);
  const active = swapActivePages(pattern);
  if (!active.length) throw new Error('沒有任何 Page 名稱符合有效 Page 規則，請檢查規則。');
  if (!st) st = { phase: 'scan', pagesDone: [], page: null, offset: 0, used: [], pool: [], candidates: [], updatedAt: '' };
  if (st.phase === 'done') { send({ type: 'archive-unused-list', pattern: patternKey, activePages: active.length, used: st.used.length, candidates: st.candidates, updatedAt: st.updatedAt }); return; }
  const used = new Set(st.used);
  const page = active.find((p) => !st.pagesDone.includes(p.id));
  if (page) {
    await page.loadAsync();
    const all = page.findAllWithCriteria({ types: ['INSTANCE'] });
    const start = st.page === page.id ? Math.min(st.offset || 0, all.length) : 0;
    for (let j = start; j < all.length; j += 1) {
      const ins = all[j];
      if (!swapHasInstanceAncestor(ins)) {
        const main = await ins.getMainComponentAsync();
        if (main && !main.remote) used.add(swapMasterOf(main).id);
      }
      if (j % 500 === 499) { progress(`找出使用中的元件：${page.name.trim()}`, j + 1, all.length); await swapYield(); }
      if (j % ARCHIVE_CKPT_EVERY === ARCHIVE_CKPT_EVERY - 1) { st.page = page.id; st.offset = j + 1; st.used = [...used]; st.updatedAt = new Date().toISOString(); await figma.clientStorage.setAsync(key, st); }
    }
    const masters = page.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter((n) => (n.type === 'COMPONENT_SET' || !(n.parent && n.parent.type === 'COMPONENT_SET')) && !archiveHasDefinitionAncestor(n));
    for (const m of masters) {
      if (m.name.startsWith('_封存/') || m.name.startsWith('_淘汰/')) continue;
      if (!st.pool.some((c) => c.id === m.id)) st.pool.push({ id: m.id, name: m.name, page: page.name.trim(), variants: m.type === 'COMPONENT_SET' ? m.children.length : 1 });
    }
    st.pagesDone.push(page.id); st.page = null; st.offset = 0; st.used = [...used]; st.updatedAt = new Date().toISOString();
    await figma.clientStorage.setAsync(key, st);
  }
  const remaining = active.filter((p) => !st.pagesDone.includes(p.id)).length;
  if (remaining) { send({ type: 'archive-unused-progress', pagesDone: st.pagesDone.length, pagesTotal: active.length, page: page ? page.name.trim() : '' }); return; }
  // 全部有效 Page 完成：從使用中的母元件定義推出內層用到的本地元件
  const queue = [...used];
  while (queue.length) {
    const id = queue.shift();
    const node = await figma.getNodeByIdAsync(id);
    if (!node || node.removed) continue;
    for (const ins of node.findAllWithCriteria({ types: ['INSTANCE'] })) {
      const main = await ins.getMainComponentAsync();
      if (!main || main.remote) continue;
      const mid = swapMasterOf(main).id;
      if (!used.has(mid)) { used.add(mid); queue.push(mid); }
    }
    await swapYield();
  }
  st.used = [...used];
  st.candidates = st.pool.filter((c) => !used.has(c.id));
  st.phase = 'done'; st.updatedAt = new Date().toISOString();
  await figma.clientStorage.setAsync(key, st);
  send({ type: 'archive-unused-list', pattern: patternKey, activePages: active.length, used: used.size, candidates: st.candidates, updatedAt: st.updatedAt });
}

async function archiveUnusedApply(patternText, ids) {
  const key = archiveCkptKey(String(patternText || 'Key Screens|Handoff'));
  const st = await figma.clientStorage.getAsync(key);
  const allow = new Set((st && st.candidates || []).map((c) => c.id));
  const archived = []; const done = new Set(); const skipped = [];
  for (const id of ids || []) {
    if (!allow.has(id)) { skipped.push({ id, reason: '不在掃描結果內' }); continue; }
    const n = await figma.getNodeByIdAsync(id);
    if (!n || n.removed) { skipped.push({ id, reason: '找不到節點' }); continue; }
    if (n.name.startsWith('_封存/')) { done.add(id); continue; }
    n.name = `_封存/${n.name}`; archived.push(n.name); done.add(id);
  }
  if (archived.length) figma.commitUndo();
  if (st) { st.candidates = st.candidates.filter((c) => !done.has(c.id)); await figma.clientStorage.setAsync(key, st); }
  figma.notify(`已封存 ${archived.length} 個本地元件（名稱加上 _封存/）。`);
  send({ type: 'archive-unused-result', archived, skipped });
}

async function archiveUnusedStatus(patternText) {
  const pattern = String(patternText || 'Key Screens|Handoff');
  const st = await figma.clientStorage.getAsync(archiveCkptKey(pattern));
  let total = 0; try { total = swapActivePages(swapCompilePattern(pattern)).length; } catch (_) {}
  send({ type: 'archive-unused-status', exists: Boolean(st), phase: st ? st.phase : '', pagesDone: st ? st.pagesDone.length : 0, pagesTotal: total, candidates: st && st.phase === 'done' ? st.candidates : null, updatedAt: st ? st.updatedAt : '' });
}

// ===== v1.4.0：生成後自我檢查（移植自 tools/figma-qa/qa-selfcheck.js；唯讀）=====
// A：頂層／Section 內重疊、子層超出 Section、裝置框內畫面溢出。
// B（每個 Light--／Dark-- 裝置 Section）：頁首外框裁切、遮罩顏色與尺寸、彈窗在排版流中、佔位字、平台後台禁用詞、
//    PC 低於 900、Mobile 按鈕不等寬、文字超出卡片內距、浮動操作欄對齊與約束、表格區不可有白底。
async function qaSelfcheck(page, sectionIds) {
  const issues = [];
  const add = (k, d) => issues.push({ rule: k, detail: d });
  const hit = (a, b) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
  const visibleIn = (n, root) => { let q = n; while (q && q !== root) { if (!q.visible) return false; q = q.parent; } return true; };
  const roots = [];
  for (const id of sectionIds || []) { const n = await figma.getNodeByIdAsync(id); if (n && n.type === 'SECTION') roots.push(n); }
  if (!roots.length) for (const n of page.children) if (n.type === 'SECTION') roots.push(n);
  // A
  const L0 = page.children.filter((n) => n.visible !== false && !/封存/.test(n.name));
  for (const r of roots) for (const o of L0) if (o !== r && hit(r, o)) add('頂層重疊', `${r.name.slice(0, 24)} × ${o.name.slice(0, 24)}`);
  for (const S of roots) {
    for (const s of [S, ...S.findAllWithCriteria({ types: ['SECTION'] })]) {
      const L = s.children.filter((n) => n.visible !== false);
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i], L[j])) add('Section 內重疊', `${s.name.slice(0, 24)}：${L[i].name.slice(0, 16)} × ${L[j].name.slice(0, 16)}`);
      for (const c of L) if (c.x < -0.5 || c.y < -0.5 || c.x + c.width > s.width + 0.5 || c.y + c.height > s.height + 0.5) add('超出 Section', `${s.name.slice(0, 24)}：${c.name.slice(0, 16)}`);
      for (const f of L.filter((c) => c.type === 'FRAME' && c.layoutMode && c.layoutMode !== 'NONE' && !c.clipsContent)) {
        const r = Math.max(0, ...f.children.filter((k) => k.visible).map((k) => k.x + k.width));
        if (r > f.width + 0.5) add('裝置框內畫面溢出', `${s.name.slice(0, 24)}：${f.name.slice(0, 16)}（框 ${Math.round(f.width)} < 內容 ${Math.round(r)}，請改 Hug 或換行）`);
      }
    }
  }
  // B
  for (const S of roots) {
    for (const dev of S.findAllWithCriteria({ types: ['SECTION'] }).filter((d) => /^(Light|Dark)--/.test(d.name))) {
      const dark = dev.name.startsWith('Dark');
      for (const h of dev.findAllWithCriteria({ types: ['INSTANCE'] }).filter((x) => x.name === 'header')) {
        const par = h.parent;
        if (par && par.type === 'FRAME' && par.strokes && par.strokes.length && typeof par.cornerRadius === 'number' && par.cornerRadius > 0 && !par.clipsContent) add('頁首外框未裁切', `${dev.name} ${par.id}`);
      }
      for (const o of dev.findAllWithCriteria({ types: ['RECTANGLE'] }).filter((x) => x.name === 'overlay')) {
        const f = o.fills && o.fills[0]; const bv = f && f.boundVariables && f.boundVariables.color;
        const v = bv ? await figma.variables.getVariableByIdAsync(bv.id) : null;
        const want = dark ? 'black-alpha-60' : 'black-alpha-30';
        if (!v || !String(v.name).endsWith(want)) add('遮罩顏色', `${dev.name} ${o.id} ${v ? v.name : '未綁變數'}`);
        const scr = o.parent;
        if (Math.abs(o.width - scr.width) > 1 || Math.abs(o.height - scr.height) > 1 || Math.abs(o.x) > 1 || Math.abs(o.y) > 1) add('遮罩不符畫面', o.id);
        for (const dl of scr.children.filter((k) => k !== o && k.type === 'INSTANCE' && k.width > 200 && k.layoutPositioning !== 'ABSOLUTE' && scr.children.indexOf(k) > scr.children.indexOf(o))) add('彈窗在排版流中', dl.id);
      }
      for (const t of dev.findAllWithCriteria({ types: ['TEXT'] })) {
        if (/^(YYYY|MM|DD|name|mail|帳號類別)$|審核時間：/.test(t.characters) && visibleIn(t, dev)) add('佔位字', `${dev.name} ${t.characters.slice(0, 16)}`);
        if (/平台後台/.test(S.name) && /審核|待審|商戶|未計入/.test(t.characters) && visibleIn(t, dev)) add('平台後台禁用詞', `${dev.name} ${t.characters.slice(0, 16)}`);
      }
      for (const f of dev.findAllWithCriteria({ types: ['FRAME'] })) {
        const isPc = f.getPluginData('bdhmScreen') === 'pc' || (f.name === 'PC' && Math.round(f.width) === 1600 && f.parent.type !== 'INSTANCE');
        if (isPc && f.height < 900) add('PC 低於 900', f.id);
        if (/Group Button|button--group/.test(f.name) && f.layoutMode === 'HORIZONTAL' && /Mobile/.test(dev.name)) { const bs = f.children.filter((c) => c.type === 'INSTANCE' && c.visible); if (bs.length === 2 && Math.abs(bs[0].width - bs[1].width) > 2) add('按鈕不等寬', f.id); }
      }
      for (const t of dev.findAllWithCriteria({ types: ['TEXT'] })) {
        if (!t.characters.trim() || !visibleIn(t, dev)) continue;
        const rb = t.absoluteRenderBounds; if (!rb) continue;
        let a = t.parent;
        while (a && a !== dev && !(a.strokes && a.strokes.length && (a.paddingRight || 0) >= 8 && a.layoutMode && a.layoutMode !== 'NONE')) a = a.parent;
        if (!a || a === dev || /button/i.test(a.name)) continue;
        const b = a.absoluteBoundingBox; if (!b) continue;
        if (rb.x + rb.width > b.x + b.width - a.paddingRight + 1) add('文字超出卡片內距', `${dev.name} ${t.characters.slice(0, 16)}`);
      }
      for (const op of dev.findAll((n) => n.layoutPositioning === 'ABSOLUTE' && /操作/.test(n.name) && n.type !== 'TEXT' && visibleIn(n, dev))) {
        const hdr = op.parent.children.find((c) => c !== op && /header/i.test(c.name) && c.layoutPositioning !== 'ABSOLUTE' && c.visible);
        if (hdr && Math.abs(op.y - hdr.y) > 0.5) add('浮動操作欄沒對齊表頭', `${dev.name} ${op.id}`);
        if (hdr && op.constraints && op.constraints.vertical !== 'MIN') add('浮動操作欄垂直約束不是 Top', `${dev.name} ${op.id}`);
      }
      for (const sb of dev.findAllWithCriteria({ types: ['FRAME'] }).filter((f) => f.name === 'Sidebar' && f.parent && f.parent.layoutMode === 'HORIZONTAL')) {
        const g = sb.parent.children.find((c) => c.type === 'FRAME' && c.name === 'Group');
        if (g && g.fills !== figma.mixed && g.fills.some((f) => f.visible !== false)) add('表格區不可有白底', `${dev.name} ${g.id}`);
      }
    }
  }
  return { total: issues.length, issues: issues.slice(0, 80) };
}

// ===== v1.4.0：交付稿 QA 報告（SPEC §5）＝自我檢查（A／B）＋以下通用檢查；唯讀 =====
const QA_OLD_WORDS_DEFAULT = { exact: ['name', 'mail', '帳號類別', 'YYYY', 'MM', 'DD'], contains: ['TH1', '商戶'] };   // v1.4.8：拿掉「平台」：系統後台本來就有「平台帳號」「平台服務」等選單，會誤報
function qaVisibleIn(n, root) { let q = n; while (q && q !== root) { if (q.visible === false) return false; q = q.parent; } return true; }
function qaInside(n, re, root) { let p = n.parent; while (p && p !== root) { if (re.test(p.name)) return true; p = p.parent; } return false; }
function qaStateOf(scr) {
  const s = scr.getPluginData && scr.getPluginData('bdhmState');
  if (s) return s;
  const w = scr.parent; if (isScreenWrapper(w) && w.children[1] === scr) return w.name;
  const parts = String(scr.name).replace(/ — Dark$/, '').split(/\s+—\s+/); return parts.length > 2 ? parts[parts.length - 2] : scr.name;
}
function qaDeviceOfScreen(scr) { const d = scr.getPluginData && scr.getPluginData('bdhmScreen'); if (d) return d; return scr.width >= 1200 ? 'pc' : scr.width >= 600 ? 'tablet' : 'mobile'; }
// HM 裡的每一張畫面：包裝框（說明標籤＋畫面）的第二個子層
// 包裝框＝「說明標籤＋畫面」：插件產生的第一層叫「說明標籤」；手做稿的第一層可能是 TEXT 或任意名稱的框，高度 92（v1.4.5）
function isScreenWrapper(n) {
  if (!n || n.type !== 'FRAME' || !n.children || n.children.length !== 2) return false;
  const [a, b] = n.children;
  if (b.type !== 'FRAME') return false;
  return a.name === '說明標籤' || Math.abs(a.height - 92) < 1;
}
function isDarkScreen(scr) { if (/ — Dark$/.test(scr.name)) return true; let p = scr.parent; while (p && p.type !== 'PAGE') { if (p.type === 'SECTION' && /^Dark--/.test(p.name)) return true; p = p.parent; } return false; }
function qaScreensIn(sec) { return sec.findAll((n) => n.type === 'FRAME' && isScreenWrapper(n.parent) && n.parent.children[1] === n); }
// ===== v1.5.1：模板索引（給 Asset Studio「規格轉畫面 JSON」挑模板用） =====
// 掃描勾選 Page 的 HM_ Section，把每個功能的狀態、版型特徵、用到的元件整理成 JSON；可附第一張 PC 畫面的縮圖。
// 只讀取，不寫入任何節點。
function tiSetName(mc) { if (!mc) return ''; return mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent.name : mc.name; }
function tiHubId(name) { const m = /^\s*\[([a-z0-9-]+)\]/.exec(String(name || '')); return m ? m[1] : null; }
function tiInsideInstance(n, root) { let p = n.parent; while (p && p !== root) { if (p.type === 'INSTANCE') return true; p = p.parent; } return false; }
function tiTexts(node, max) { const out = []; try { for (const t of node.findAll((x) => x.type === 'TEXT' && x.visible !== false)) { const c = String(t.characters || '').trim(); if (c && !out.includes(c)) out.push(c); if (out.length >= max) break; } } catch (e) {} return out; }
// v1.5.10：畫面上看得到的文字（略過側欄、頁首使用者、Footer），讓 AI 寫 texts 時有原文可對
function tiScreenTexts(scr, max) {
  const out = [];
  // v1.5.13：左側篩選區也可能叫 Sidebar，只略過裡面有 navigate 選單的 Sidebar
  const navSide = new Map();
  const isNavSidebar = (p) => { if (!navSide.has(p)) navSide.set(p, !!(p.findOne && p.findOne((x) => /^navigate/i.test(x.name)))); return navSide.get(p); };
  const skip = (t) => { let p = t.parent; while (p && p !== scr) { if (/navigate|footer|user-information/i.test(p.name) || (/sidebar/i.test(p.name) && isNavSidebar(p))) return true; p = p.parent; } return false; };
  try { for (const t of scr.findAll((x) => x.type === 'TEXT')) {
    if (!qaVisibleIn(t, scr) || skip(t)) continue;
    const c = String(t.characters || '').trim(); if (c && c.length <= 60 && !out.includes(c)) out.push(c); if (out.length >= max) break;
  } } catch (e) {}
  return out;
}
// v1.5.10：資料列元件裡的文字圖層名稱與範例文字（rows 沒有同名屬性時會改同名文字圖層）
function tiRowLayers(inst) {
  const out = []; const seen = {};
  // v1.5.10：和 rows 一樣只算在實例裡看得見的文字圖層（祖先隱藏的不算），序號才會一致
  try { for (const t of inst.findAll((x) => x.type === 'TEXT')) {
    if (!qaVisibleIn(t, inst)) continue;
    const k = t.name; const i = seen[k] = (seen[k] === undefined ? 0 : seen[k] + 1);
    out.push({ layer: i ? k + '[' + i + ']' : k, text: String(t.characters || '').slice(0, 40) }); if (out.length >= 24) break;
  } } catch (e) {}
  return out;
}
async function tiScreenFeatures(scr) {
  const insts = scr.findAllWithCriteria({ types: ['INSTANCE'] }).filter((i) => i.visible !== false && !tiInsideInstance(i, scr));
  const comps = {}; const hub = new Set(); const f = { sidebar: false, breadcrumb: false, panel: false, filterbar: false, tabs: false, stats: false, table: false, pagination: false, dialog: false, empty: false, chart: false, form: false };
  let breadcrumb = '', header = [], cardTitle = '';
  const rowLayers = {};
  for (const i of insts.slice(0, 400)) {
    let mc = null; try { mc = await i.getMainComponentAsync(); } catch (e) {}
    const nm = tiSetName(mc) || i.name; comps[nm] = (comps[nm] || 0) + 1;
    const h = tiHubId(nm); if (h) hub.add(h);
    const low = nm.toLowerCase();
    if (/row|資料列/.test(low) && !rowLayers[h || nm]) rowLayers[h || nm] = tiRowLayers(i);
    if (/navigate|sidebar|側欄/.test(low)) f.sidebar = true;
    if (/breadcrumb|麵包屑/.test(low)) { f.breadcrumb = true; if (!breadcrumb) breadcrumb = tiTexts(i, 4).join(' › '); }
    if (/tab\/item|tab &|分頁籤|-tab\b|tabs/.test(low)) f.tabs = true;
    if (/stat\/item|統計|metric|summary/.test(low)) f.stats = true;
    if (/table|表頭|資料列|row|datatable/.test(low)) f.table = true;
    if (/(header|表頭)/.test(low) && /table|列表|column/.test(low) && !header.length) header = tiTexts(i, 12);
    if (/pagination|分頁/.test(low) && !/分頁籤/.test(low)) f.pagination = true;
    if (/filter|篩選|search|搜尋/.test(low)) f.panel = true;
    if (/dialog|彈窗|outcome|result/.test(low)) f.dialog = true;
    if (/alert|空狀態|沒有資料|empty/.test(low)) f.empty = true;
    if (/chart|趨勢|圖表/.test(low)) f.chart = true;
    if (/input|select|表單|form|step/.test(low)) f.form = true;
    if (/^header$/.test(low) && !cardTitle) cardTitle = (tiTexts(i, 2)[0] || '');
  }
  if (scr.findOne && scr.findOne((n) => /overlay|遮罩/i.test(n.name))) f.dialog = true;
  const topComps = Object.entries(comps).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, count]) => ({ name, count }));
  return { features: f, breadcrumb, cardTitle, tableHeader: header, hub: [...hub].sort(), components: topComps, rowLayers, texts: tiScreenTexts(scr, 150) };
}
function tiSim(a, b) {
  const n = (x) => String(x || '').replace(/[\s\-－—→>（）()「」:：、，,]/g, '').toLowerCase();
  const A = n(a), B = n(b); if (!A || !B) return 0; if (A === B) return 2;
  if (A.includes(B) || B.includes(A)) return 0.8;
  const bg = (x) => { const o = new Set(); for (let i = 0; i + 1 < x.length; i++) o.add(x.slice(i, i + 2)); return o; };
  const X = bg(A), Y = bg(B); let k = 0; for (const g of X) if (Y.has(g)) k++;
  return X.size + Y.size ? (2 * k) / (X.size + Y.size) : 0;
}
// 依順序對齊（序列對齊 DP）：每配一對 +0.3＋相似度，跳過不扣分；保持先後順序
function tiAlign(P, Q) {
  const m = P.length, n = Q.length, S = [];
  for (let i = 0; i <= m; i++) { S.push(new Array(n + 1).fill(0)); }
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) S[i][j] = Math.max(S[i - 1][j], S[i][j - 1], S[i - 1][j - 1] + 0.3 + tiSim(P[i - 1].label, Q[j - 1].label));
  const pairs = []; let i = m, j = n;
  while (i > 0 && j > 0) {
    if (Math.abs(S[i][j] - (S[i - 1][j - 1] + 0.3 + tiSim(P[i - 1].label, Q[j - 1].label))) < 1e-9) { pairs.push([i - 1, j - 1]); i--; j--; }
    else if (S[i][j] === S[i - 1][j]) i--; else j--;
  }
  return pairs.reverse();
}
function tiAlignStates(perDev) {
  const order = ['pc', 'tablet', 'mobile'].filter((d) => perDev[d] && perDev[d].length);
  if (!order.length) return [];
  const master = order[0];
  const states = perDev[master].map((x) => ({ label: x.label, labels: { [master]: x.label }, screens: { [master]: x.id } }));
  for (const d of order.slice(1)) {
    // 先配完全同名的（不管順序），剩下的再依順序＋相似度對齊
    const used = new Set(), taken = new Set();
    perDev[d].forEach((x, b) => { const a = states.findIndex((s, i) => !taken.has(i) && !s.screens[d] && s.label === x.label); if (a >= 0) { states[a].screens[d] = x.id; states[a].labels[d] = x.label; used.add(b); taken.add(a); } });
    const restA = states.map((s, i) => i).filter((i) => !taken.has(i)), restB = perDev[d].map((x, b) => b).filter((b) => !used.has(b));
    const pairs = tiAlign(restA.map((i) => states[i]), restB.map((b) => perDev[d][b])).map(([a, b]) => [restA[a], restB[b]]);
    for (const [a, b] of pairs) { states[a].screens[d] = perDev[d][b].id; states[a].labels[d] = perDev[d][b].label; used.add(b); }
    // 沒配到的：插在前一個已配對狀態之後
    perDev[d].forEach((x, b) => {
      if (used.has(b)) return;
      let at = states.length;
      for (let k = b - 1; k >= 0; k--) { const idx = states.findIndex((s) => s.screens[d] === perDev[d][k].id); if (idx >= 0) { at = idx + 1; break; } }
      if (b === 0) at = 0;
      states.splice(at, 0, { label: x.label, labels: { [d]: x.label }, screens: { [d]: x.id } });
    });
  }
  return states;
}
async function templateIndex(pageIds, opts) {
  opts = opts || {};
  const out = { format: 'bdhm-template-index', version: 1, generatedAt: new Date().toISOString(), file: figma.root.name, plugin: PLUGIN_VERSION, templates: [], skipped: [] };
  for (const pid of pageIds) {
    const page = await figma.getNodeByIdAsync(pid); if (!page || page.type !== 'PAGE') continue;
    if (page.loadAsync) await page.loadAsync();
    const hms = page.children.filter((n) => n.type === 'SECTION' && /^HM_/.test(n.name) && n.visible !== false);
    for (const hm of hms) {
      const m = /^HM_(系統後台|平台後台)-(.+?)--(\d{4}\/\d{2}\/\d{2})/.exec(hm.name);
      const t = { id: hm.id, name: hm.name, page: { id: page.id, name: page.name.trim() }, backend: m ? (m[1] === '系統後台' ? 'system' : 'platform') : '', feature: m ? m[2] : hm.name.replace(/^HM_/, ''), date: m ? m[3] : '', devices: [], dark: false, states: [] };
      const devSecs = hm.children.filter((c) => c.type === 'SECTION' && /^(Light|Dark)--(PC|Tablet|Mobile)/.test(c.name));
      t.dark = devSecs.some((d) => /^Dark--/.test(d.name));
      const lights = devSecs.filter((d) => /^Light--/.test(d.name));
      if (!lights.length) { out.skipped.push({ id: hm.id, name: hm.name, reason: '沒有 Light--PC／Tablet／Mobile 子 Section' }); continue; }
      // v1.5.1：各裝置依畫面位置排序，再把 Tablet／Mobile 對齊到 PC（標籤常常是短版，不能只靠同名）
      const perDev = {};
      for (const sec of lights) {
        const dev = sec.name.split('--')[1].toLowerCase(); if (!t.devices.includes(dev)) t.devices.push(dev);
        const ws = sec.findAll((n) => isScreenWrapper(n)).map((w) => { const b = w.absoluteBoundingBox || { x: w.x, y: w.y }; return { w, x: b.x, y: b.y }; });
        ws.sort((a, b) => (Math.abs(a.y - b.y) > 40 ? a.y - b.y : a.x - b.x));
        perDev[dev] = (perDev[dev] || []).concat(ws.map(({ w }) => ({ label: (w.children[0].type === 'TEXT' ? w.children[0].characters : tiTexts(w.children[0], 1)[0]) || w.name, id: w.children[1].id })));
      }
      t.states = tiAlignStates(perDev);
      const first = t.states.find((x) => x.screens.pc) || t.states[0];
      const scrId = first && (first.screens.pc || first.screens.tablet || first.screens.mobile);
      const scr = scrId ? await figma.getNodeByIdAsync(scrId) : null;
      if (scr) {
        Object.assign(t, await tiScreenFeatures(scr));
        t.baseScreen = { state: first.label, nodeId: scr.id, width: Math.round(scr.width), height: Math.round(scr.height) };
        // 各狀態有沒有彈窗：看狀態名稱與畫面裡有沒有遮罩
        for (const st of t.states) { const n = st.screens.pc || st.screens.tablet || st.screens.mobile; const node = n ? await figma.getNodeByIdAsync(n) : null; st.dialog = !!(node && node.findOne && node.findOne((x) => /overlay|遮罩/i.test(x.name))); if (node && node !== scr) { const base = new Set(t.texts || []); st.texts = tiScreenTexts(node, 80).filter((x) => !base.has(x)).slice(0, 40); } }
        if (opts.thumbs && scr.exportAsync) {
          try { const bytes = await scr.exportAsync({ format: 'PNG', constraint: { type: 'WIDTH', value: 480 } }); t.thumbnail = 'data:image/png;base64,' + figma.base64Encode(bytes); } catch (e) { t.thumbnailError = String(e && e.message || e); }
        }
      }
      out.templates.push(t);
    }
  }
  out.summary = `${out.templates.length} 個模板（${pageIds.length} 個 Page）${out.skipped.length ? `，略過 ${out.skipped.length} 個` : ''}`;
  return out;
}
async function qaReport(page, sectionIds, opts) {
  opts = opts || {};
  const base = await qaSelfcheck(page, sectionIds);
  const issues = base.issues.map((x) => Object.assign({ level: '錯誤', source: '自我檢查' }, x));
  const add = (level, rule, detail) => issues.push({ level, rule, detail, source: '交付稿 QA' });
  const words = opts.oldWords || QA_OLD_WORDS_DEFAULT;
  const roots = [];
  for (const id of sectionIds || []) { const n = await figma.getNodeByIdAsync(id); if (n) roots.push(n); }
  if (!roots.length) for (const n of page.children) if (n.type === 'SECTION' && /^HM_/.test(n.name)) roots.push(n);
  for (const S of roots) {
    const screens = qaScreensIn(S);
    for (const scr of screens) {
      const tag = `${qaStateOf(scr)}／${qaDeviceOfScreen(scr)}${/ — Dark$/.test(scr.name) ? '／Dark' : ''}`;
      for (const t of scr.findAll((n) => n.type === 'TEXT')) {
        if (!qaVisibleIn(t, scr) || !t.characters.trim()) continue;
        const inInst = qaInside(t, /.*/, scr) && (() => { let p = t.parent; while (p && p !== scr) { if (p.type === 'INSTANCE') return true; p = p.parent; } return false; })();
        // 文字超出所在按鈕／儲存格（裁切）
        const rb = t.absoluteRenderBounds; let p = t.parent;
        while (p && p !== scr && !(p.type === 'INSTANCE' && /button|cell|儲存格|按鈕/i.test(p.name))) p = p.parent;
        if (rb && p && p !== scr) { const b = p.absoluteBoundingBox; if (b && rb.x + rb.width > b.x + b.width + 1) add('錯誤', '文字超出按鈕／儲存格', `${tag} 「${t.characters.slice(0, 16)}」`); }
        if (!inInst && (!t.textStyleId || t.textStyleId === figma.mixed)) add('提醒', '未套 Core 文字樣式', `${tag} 「${t.characters.slice(0, 16)}」`);
        const inNav = qaInside(t, /Sidebar|navigate/i, scr);
        if (words.exact.includes(t.characters.trim())) add('錯誤', '佔位字', `${tag} 「${t.characters}」`);
        else if (!inNav) for (const w of words.contains) if (t.characters.includes(w) && !(w === '平台' && /平台後台/.test(S.name))) { add('錯誤', '舊用語', `${tag} 「${t.characters.slice(0, 20)}」含「${w}」`); break; }
      }
      // 非 Library 的實例（main 不是 remote，且不是候選元件）
      for (const inst of scr.findAll((n) => n.type === 'INSTANCE')) {
        let q = inst.parent, nested = false; while (q && q !== scr) { if (q.type === 'INSTANCE') { nested = true; break; } q = q.parent; }
        if (nested) continue;
        const m = await inst.getMainComponentAsync(); if (!m || m.remote) continue;
        const nm = m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent.name : m.name;
        if (!/候選/.test(nm)) add('錯誤', '非 Library 實例', `${tag} ${inst.name}（main：${nm}）`);
      }
      // Mobile 頁首按鈕組：兩顆等寬且合計等於容器寬
      if (qaDeviceOfScreen(scr) === 'mobile') for (const g of scr.findAll((n) => n.type === 'FRAME' && /Group Button|button--group/.test(n.name) && n.layoutMode === 'HORIZONTAL')) {
        const bs = g.children.filter((c) => c.visible !== false);
        if (bs.length === 2) { const sum = bs[0].width + bs[1].width + (g.itemSpacing || 0) + (g.paddingLeft || 0) + (g.paddingRight || 0); if (Math.abs(sum - g.width) > 2) add('錯誤', 'Mobile 按鈕沒有滿版', `${tag} ${g.id}`); }
      }
    }
    // 同一狀態 PC／Tablet／Mobile 的頁首外框一致（框線、圓角、Clip、填色）
    const byState = {};
    for (const scr of screens) if (!/ — Dark$/.test(scr.name)) (byState[qaStateOf(scr)] = byState[qaStateOf(scr)] || []).push(scr);
    for (const [st, list] of Object.entries(byState)) {
      const sig = list.map((scr) => { const h = scr.findOne((n) => n.type === 'INSTANCE' && n.name === 'header'); const f = h && h.parent; return f ? JSON.stringify([Boolean(f.strokes && f.strokes.length), f.cornerRadius, f.clipsContent, Boolean(f.fills && f.fills.length)]) : null; }).filter(Boolean);
      if (new Set(sig).size > 1) add('提醒', '頁首外框三裝置不一致', st);
    }
    // 結果彈窗成功／失敗成對、列表有空狀態
    const labels = new Set(screens.map(qaStateOf));
    for (const l of labels) if (/成功/.test(l) && !labels.has(l.replace(/成功/g, '失敗'))) add('提醒', '結果彈窗沒有成對', `「${l}」沒有對應的「${l.replace(/成功/g, '失敗')}」`);
    const hasList = screens.some((s) => s.findOne((n) => /table|row|表格|列表/i.test(n.name)));
    if (hasList && ![...labels].some((l) => /空|無資料|無交易|查無/.test(l))) add('提醒', '列表沒有空狀態畫面', S.name);
  }
  // 快捷導覽連結
  for (const t of page.findAll((n) => n.type === 'TEXT' && n.hyperlink && n.hyperlink.type === 'NODE')) {
    const target = await figma.getNodeByIdAsync(t.hyperlink.value);
    let archived = false; let q = target; while (q && q.type !== 'PAGE') { if (/^_封存/.test(q.name)) archived = true; q = q.parent; }
    if (!target) add('錯誤', '快捷導覽連結失效', `「${t.characters.slice(0, 20)}」→ ${t.hyperlink.value}`);
    else if (archived) add('錯誤', '快捷導覽連到封存', `「${t.characters.slice(0, 20)}」→ ${target.name}`);
  }
  const acceptedN = applyAccept(issues, opts.accept || ACCEPT_LAST, ['錯誤', '提醒']);
  const accepted = issues.filter((x) => x.level === '預期差異');
  const kept = issues.filter((x) => x.level !== '預期差異');
  issues.length = 0; issues.push(...kept);
  const order = { 錯誤: 0, 提醒: 1 };
  issues.sort((a, b) => order[a.level] - order[b.level]);
  return { generatedAt: new Date().toISOString(), page: page.name, buildErrors: opts.buildErrors || [], accepted: acceptedN, acceptedIssues: accepted.slice(0, 50), total: issues.length, errors: issues.filter((x) => x.level === '錯誤').length, issues: issues.slice(0, 200) };
}

// ===== v1.4.0：基底指紋與比對（SPEC §5-1）；唯讀 =====
const FP_STORE_KEY = 'bdhm-base-fingerprint';
// 插件的 clientStorage 總共只有 5 MB（Hub 指紋索引也放在裡面）。指紋太大就只留在記憶體（關掉插件就沒了），不讓匯出失敗。
const FP_STORE_LIMIT = 1500000;
let FP_MEMORY = null;
async function fpStore(fp) {
  const size = JSON.stringify(fp).length;
  if (size > FP_STORE_LIMIT) { try { await figma.clientStorage.deleteAsync(FP_STORE_KEY); } catch (_) {} return false; }
  try { await figma.clientStorage.setAsync(FP_STORE_KEY, fp); return true; } catch (_) { try { await figma.clientStorage.deleteAsync(FP_STORE_KEY); } catch (__) {} return false; }
}
async function fpLoad() { if (FP_MEMORY) return FP_MEMORY; try { return await figma.clientStorage.getAsync(FP_STORE_KEY); } catch (_) { return null; } }
let LAST_LAYOUT_PLAN = null;
function fpRound(n) { return Math.round(n * 100) / 100; }
async function fingerprintScreen(scr) {
  const items = {};
  const seqs = {};
  // v1.4.6：實例內部只記巢狀實例（為了 BOOLEAN／variant），不記元件內部的框，避免指紋過大（44 張畫面曾超過 5 MB）
  const walk = async (n, pathArr, inInstance) => {
    const kids = n.children || [];
    const count = {};
    for (const c of kids) {
      count[c.name] = (count[c.name] || 0) + 1;
      const p = pathArr.concat(`${c.name}#${count[c.name]}`);
      const key = p.join(' / ');
      if (c.type === 'INSTANCE' || (c.type === 'FRAME' && !inInstance)) {
        const it = {};
        if (c.type === 'INSTANCE') {
          const m = await c.getMainComponentAsync();
          const set = m && m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : null;
          it.set = set ? set.name : (m ? m.name : null); it.variant = set ? m.name : ''; it.key = m ? (set ? set.key : m.key) : null;
          const props = {};
          for (const [k, v] of Object.entries(c.componentProperties || {})) if (v.type === 'VARIANT' || v.type === 'BOOLEAN' || v.type === 'INSTANCE_SWAP') props[k.split('#')[0]] = v.value;
          it.props = props;
        }
        if (c.layoutMode && c.layoutMode !== 'NONE') { it.layoutMode = c.layoutMode; it.itemSpacing = c.itemSpacing; it.padding = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft]; }
        it.sizing = [c.layoutSizingHorizontal, c.layoutSizingVertical]; it.positioning = c.layoutPositioning;
        it.w = fpRound(c.width); it.wRatio = n.width ? fpRound(c.width / n.width) : null;
        it.effects = (c.effects || []).filter((e) => e.visible !== false).map((e) => e.type).join(',');
        it.fillBound = Array.isArray(c.fills) && c.fills.some((f) => f.boundVariables && f.boundVariables.color);
        it.clip = Boolean(c.clipsContent);
        items[key] = it;
      }
      if (c.children && c.visible !== false) await walk(c, p, inInstance || c.type === 'INSTANCE');
    }
    // 同一容器內重複實例的 variant 序列（例：資料列 白→灰→白）
    const insts = kids.filter((c) => c.type === 'INSTANCE');
    if (insts.length >= 3) {
      const vs = [];
      for (const c of insts) { const m = await c.getMainComponentAsync(); vs.push(m ? m.name : ''); }
      if (new Set(vs).size > 1) seqs[pathArr.join(' / ') || '(root)'] = vs.slice(0, 4);
    }
  };
  await walk(scr, [], false);
  return { state: qaStateOf(scr), device: qaDeviceOfScreen(scr), dark: isDarkScreen(scr), name: scr.name, items, seqs };
}
async function screensFromSelection(sel) {
  const out = [];
  for (const n of sel) {
    if (n.type === 'SECTION') out.push(...qaScreensIn(n));
    else if (isScreenWrapper(n)) out.push(n.children[1]);
    else if (n.type === 'FRAME') out.push(n);
  }
  return out;
}
async function exportBaseFingerprint(sel) {
  const screens = await screensFromSelection(sel);
  const out = [];
  for (const s of screens) out.push(await fingerprintScreen(s));
  return { kind: 'bdhm-base-fingerprint', version: 1, fileKey: figma.fileKey || null, exportedAt: new Date().toISOString(), screens: out };
}

// v1.4.11：已接受差異。JSON 根層 accept: [{ what?, rule?, path?, detail?, device?, state?, note? }]，
// 每個欄位都是「包含」比對（path／detail 也可寫 /正規表示式/）。符合的差異改列「預期差異／已接受」，不再算錯誤。
let ACCEPT_LAST = [];
function acceptMatch(rule, x) {
  const has = (field, v) => { if (v == null) return true; const s = String(x[field] || ''); const m = /^\/(.*)\/$/.exec(v); return m ? new RegExp(m[1]).test(s) : s.includes(v); };
  return has('what', rule.what) && has('rule', rule.rule) && has('path', rule.path) && has('detail', rule.detail) && (!rule.device || rule.device === x.device || [].concat(rule.device).includes(x.device)) && has('state', rule.state);
}
function applyAccept(list, accept, levels) {
  let n = 0;
  for (const x of list) {
    if (!levels.includes(x.level)) continue;
    const r = (accept || []).find((a) => acceptMatch(a, x));
    if (r) { x.acceptedFrom = x.level; x.level = '預期差異'; x.accepted = r.note || '已接受'; n++; }
  }
  return n;
}
async function compareFingerprint(base, sel, opts) {
  opts = opts || {};
  const diffs = [];
  const add = (level, state, device, path, what, detail) => diffs.push({ level, state, device, path, what, detail });
  const targets = await screensFromSelection(sel);
  const baseBy = {};
  for (const b of (base && base.screens) || []) baseBy[`${b.state}|${b.device}|${b.dark ? 1 : 0}`] = b;
  const anyBy = {};
  for (const b of (base && base.screens) || []) if (!anyBy[`${b.device}|${b.dark ? 1 : 0}`]) anyBy[`${b.device}|${b.dark ? 1 : 0}`] = b;
  let paired = 0;
  for (const scr of targets) {
    const t = await fingerprintScreen(scr);
    const b = baseBy[`${t.state}|${t.device}|${t.dark ? 1 : 0}`] || (opts.fallbackSameDevice !== false ? anyBy[`${t.device}|${t.dark ? 1 : 0}`] : null);
    if (!b) { add('提醒', t.state, t.device, '', '沒有對應的基底畫面', '依「狀態名稱＋裝置」配對不到'); continue; }
    paired++;
    let expect = { texts: [], rows: [] };
    try { const e = scr.getPluginData('bdhmExpectDiff'); if (e) expect = JSON.parse(e); } catch (_) {}
    const expectRows = new Set(expect.rows || []);
    const rowish = (p) => [...expectRows].some((r) => p.split(' / ').some((seg) => seg.startsWith(r + '#')));
    for (const [p, bi] of Object.entries(b.items)) {
      const ti = t.items[p];
      if (!ti) { if (!rowish(p) && !/#([2-9]|\d{2,})$/.test(p)) add('預期差異', t.state, t.device, p, '基底有、目標沒有', bi.set || ''); continue; }
      if (bi.set !== undefined && (bi.set !== ti.set)) add('錯誤', t.state, t.device, p, '元件組不同', `${bi.set} → ${ti.set}`);
      else if (bi.set !== undefined && bi.variant !== ti.variant) {
        const bv = Object.fromEntries(String(bi.variant).split(',').map((s) => s.split('=').map((x) => x.trim())));
        const tv = Object.fromEntries(String(ti.variant).split(',').map((s) => s.split('=').map((x) => x.trim())));
        const ks = Object.keys(bv).filter((k) => bv[k] !== tv[k]);
        add(ks.every((k) => /State|狀態|背景|Striped|row/i.test(k)) ? '提醒' : '錯誤', t.state, t.device, p, 'variant 不同', ks.map((k) => `${k}: ${bv[k]} → ${tv[k]}`).join('；'));
      }
      for (const [k, v] of Object.entries(bi.props || {})) if (typeof v === 'boolean' && ti.props && ti.props[k] !== undefined && ti.props[k] !== v) add('錯誤', t.state, t.device, p, 'BOOLEAN 不同', `${k}: ${v} → ${ti.props[k]}`);
      if (JSON.stringify(bi.sizing) !== JSON.stringify(ti.sizing)) add('錯誤', t.state, t.device, p, 'layoutSizing 不同', `${bi.sizing} → ${ti.sizing}`);
      if (bi.positioning !== ti.positioning) add('錯誤', t.state, t.device, p, 'layoutPositioning 不同', `${bi.positioning} → ${ti.positioning}`);
      if (bi.effects !== ti.effects) add('錯誤', t.state, t.device, p, bi.effects && !ti.effects ? 'effects 缺少（陰影）' : 'effects 不同', `${bi.effects || '無'} → ${ti.effects || '無'}`);
      if (bi.clip !== ti.clip) add('錯誤', t.state, t.device, p, 'Clip content 不同', `${bi.clip} → ${ti.clip}`);
      if (bi.fillBound && !ti.fillBound) add('錯誤', t.state, t.device, p, '填色沒綁變數', '');
      if (bi.layoutMode && (bi.layoutMode !== ti.layoutMode || bi.itemSpacing !== ti.itemSpacing || JSON.stringify(bi.padding) !== JSON.stringify(ti.padding))) add('錯誤', t.state, t.device, p, 'Auto layout 不同', `${bi.layoutMode}/${bi.itemSpacing}/${bi.padding} → ${ti.layoutMode}/${ti.itemSpacing}/${ti.padding}`);
      if (bi.sizing && bi.sizing[0] === 'FIXED' && Math.abs(bi.w - ti.w) >= 2) add('提醒', t.state, t.device, p, '寬度差 2px 以上', `${bi.w} → ${ti.w}`);
    }
    for (const p of Object.keys(t.items)) if (!b.items[p] && !rowish(p) && !/#([2-9]|\d{2,})$/.test(p)) add('預期差異', t.state, t.device, p, '目標多出', t.items[p].set || '');
    for (const [p, seq] of Object.entries(b.seqs)) {
      const ts = t.seqs[p];
      if (!ts) add('錯誤', t.state, t.device, p, '重複序列不同（例：資料列沒有交錯）', `${seq.join('、')} → 單一 variant`);
      else if (ts.slice(0, 2).join() !== seq.slice(0, 2).join()) add('錯誤', t.state, t.device, p, '重複序列不同', `${seq.join('、')} → ${ts.join('、')}`);
    }
  }
  const lvl = { 錯誤: 0, 提醒: 1, 預期差異: 2 };
  const acceptedN = applyAccept(diffs, opts.accept || ACCEPT_LAST, ['錯誤', '提醒']);
  diffs.sort((a, b) => lvl[a.level] - lvl[b.level]);
  return { comparedAt: new Date().toISOString(), screens: targets.length, paired, accepted: acceptedN, errors: diffs.filter((d) => d.level === '錯誤').length, warnings: diffs.filter((d) => d.level === '提醒').length, expected: diffs.filter((d) => d.level === '預期差異').length, diffs: diffs.slice(0, 300) };
}

// ===== v1.4.0：排版整理（SPEC §4-1，canvas-layout-guidelines §3–§7、§11、§13、§14）=====
// Audit → Plan（只算座標，不寫入）→ Execute（只寫有變更的）→ Verify（重新讀取，檢查重疊）→ Report。
// 只動：Section 的 X／Y／寬高、展示框的 X／Y、展示容器的 Auto Layout 間距、符合 §13 的操作欄；不改產品 UI 內部、不縮放、不改文字。
function layoutSkipPage(p) { return /封存|歷史|history|sketch|wireframe/i.test(p.name); }
function layoutPadOf(sec) {
  const kids = sec.children.filter((c) => c.visible !== false);
  if (!kids.length) return 100;
  const minX = Math.min(...kids.map((c) => c.x)), minY = Math.min(...kids.map((c) => c.y));
  return Math.abs(minX - 80) < 1 && Math.abs(minY - 80) < 1 ? 80 : 100;   // 原本 80 且有規律者維持（§4）
}
function layoutBox(n) { return { x: n.x, y: n.y, w: n.width, h: n.height }; }
function planHmSection(hm, plan) {
  const pad = layoutPadOf(hm);
  const devs = hm.children.filter((c) => c.type === 'SECTION' && /^(Light|Dark)--(PC|Tablet|Mobile)/.test(c.name));
  if (!devs.length) return null;
  const order = ['PC', 'Tablet', 'Mobile'];
  const box = {};
  // 裝置 Section 本身：內容貼齊內距、尺寸＝內容＋內距
  for (const d of devs) {
    const dp = layoutPadOf(d);
    const kids = d.children.filter((c) => c.visible !== false && !c.locked);
    if (!kids.length) { box[d.id] = { w: d.width, h: d.height }; continue; }
    const minX = Math.min(...kids.map((c) => c.x)), minY = Math.min(...kids.map((c) => c.y));
    let r = 0, b = 0;
    for (const c of kids) { const nx = c.x - minX + dp, ny = c.y - minY + dp; if (nx !== c.x || ny !== c.y) plan.moves.push({ id: c.id, name: c.name, kind: 'frame', to: { x: nx, y: ny } }); r = Math.max(r, nx + c.width); b = Math.max(b, ny + c.height); }
    // 展示容器（§11）：Horizontal＋Wrap，Item／Row 36，Start／Start
    for (const c of kids) if (c.type === 'FRAME' && c.layoutMode === 'HORIZONTAL' && c.layoutWrap === 'WRAP' && (c.itemSpacing !== 36 || c.counterAxisSpacing !== 36)) plan.moves.push({ id: c.id, name: c.name, kind: 'container', to: { itemSpacing: 36, counterAxisSpacing: 36 } });
    box[d.id] = { w: r + dp, h: b + dp };
    if (Math.round(box[d.id].w) !== Math.round(d.width) || Math.round(box[d.id].h) !== Math.round(d.height)) plan.moves.push({ id: d.id, name: d.name, kind: 'resize', to: { w: box[d.id].w, h: box[d.id].h } });
  }
  // Light 一列、Dark 一列；同列頂部對齊、間距 36；Dark 在下方 128；同裝置左側對齊（§6）
  const rows = ['Light', 'Dark'].map((t) => order.map((o) => devs.find((d) => d.name.startsWith(t + '--' + o))).filter(Boolean));
  const xOf = {}; let y = pad, right = 0;
  for (const row of rows) {
    if (!row.length) continue;
    let x = pad, rowH = 0;
    for (const d of row) {
      const dev = d.name.split('--')[1];
      if (xOf[dev] !== undefined) x = Math.max(x, xOf[dev]);
      xOf[dev] = x;
      if (d.x !== x || d.y !== y) plan.moves.push({ id: d.id, name: d.name, kind: 'section', to: { x, y } });
      x += box[d.id].w + 36; rowH = Math.max(rowH, box[d.id].h); right = Math.max(right, x - 36);
    }
    y += rowH + 128;
  }
  // 第二輪：Light 的裝置若因 Dark 往右推，重新對齊（同裝置左側對齊）
  for (const row of rows) for (const d of row) { const dev = d.name.split('--')[1]; const m = plan.moves.find((mv) => mv.id === d.id && mv.kind === 'section'); const x = xOf[dev]; if (m) m.to.x = x; else if (d.x !== x) plan.moves.push({ id: d.id, name: d.name, kind: 'section', to: { x, y: d.y } }); }
  right = 0; for (const row of rows) for (const d of row) right = Math.max(right, xOf[d.name.split('--')[1]] + box[d.id].w);
  const others = hm.children.filter((c) => !devs.includes(c) && c.visible !== false);
  if (others.length) plan.unknown.push({ id: hm.id, name: hm.name, note: `HM 內有 ${others.length} 個非裝置 Section 的節點（${others.slice(0, 3).map((o) => o.name).join('、')}），維持原位，請人工確認` });
  return { w: right + pad, h: y - 128 + pad };
}
function planSimpleSection(sec, plan) {
  const pad = layoutPadOf(sec);
  const kids = sec.children.filter((c) => c.visible !== false && !c.locked);
  if (!kids.length) return { w: sec.width, h: sec.height };
  // 子 Section 為 --Light／--Dark 成對：Dark 在 Light 下方 128、左側對齊（§9）
  const pairs = kids.filter((c) => c.type === 'SECTION' && /--Light$/.test(c.name));
  // v1.4.12：成對 Light／Dark 三種排法，依現況判斷，不硬改：
  //  上下整塊：所有 Dark 都在所有 Light 下方（Light 區塊在上、Dark 區塊在下）→ Dark 區塊＝Light 區塊底部＋128，每個 Dark 對齊自己 Light 的 X 與相對 Y
  //  否則逐組：Dark 在 Light 右側同列 → 右側 128、頂部對齊；其他 → 正下方 128（同一個 Section 可混用）
  const pl = pairs.map((l) => [l, kids.find((c) => c.name === l.name.replace(/--Light$/, '--Dark'))]).filter((x) => x[1]);
  if (pl.length) {
    const isSide = (l, d) => Math.abs(d.y - l.y) < l.height && d.x >= l.x + l.width;
    const lights = kids.filter((c) => /--Light$/.test(c.name)), darks = kids.filter((c) => /--Dark$/.test(c.name));
    const band = Math.min(...darks.map((c) => c.y)) > Math.max(...lights.map((c) => c.y));
    const lTop = Math.min(...lights.map((c) => c.y)), lBot = Math.max(...lights.map((c) => c.y + c.height));
    for (const [l, d] of pl) {
      // 整塊上下優先；否則逐組判斷：在右側同列＝左右，其他＝正下方
      const to = band ? { x: l.x, y: l.y - lTop + lBot + 128 } : isSide(l, d) ? { x: l.x + l.width + 128, y: l.y } : { x: l.x, y: l.y + l.height + 128 };
      if (d.x !== to.x || d.y !== to.y) plan.moves.push({ id: d.id, name: d.name, kind: 'section', to });
    }
  }
  const pos = (c) => { const m = plan.moves.find((mv) => mv.id === c.id && mv.to.x !== undefined); return m ? m.to : { x: c.x, y: c.y }; };
  const minX = Math.min(...kids.map((c) => pos(c).x)), minY = Math.min(...kids.map((c) => pos(c).y));
  let r = 0, b = 0;
  for (const c of kids) {
    const p = pos(c); const nx = p.x - minX + pad, ny = p.y - minY + pad;
    const m = plan.moves.find((mv) => mv.id === c.id && mv.to.x !== undefined);
    if (m) { m.to.x = nx; m.to.y = ny; } else if (nx !== c.x || ny !== c.y) plan.moves.push({ id: c.id, name: c.name, kind: c.type === 'SECTION' ? 'section' : 'frame', to: { x: nx, y: ny } });
    r = Math.max(r, nx + c.width); b = Math.max(b, ny + c.height);
  }
  return { w: r + pad, h: b + pad };
}
function planOperationColumns(page, plan) {
  // §13：40 寬 Hug、ABSOLUTE、約束水平 Right（MAX）、垂直 Top（MIN）；X＝Content 寬−16−40；Y＝表頭 Y
  for (const op of page.findAll((n) => n.layoutPositioning === 'ABSOLUTE' && /^操作/.test(n.name) && n.type !== 'TEXT')) {
    const P = op.parent; if (!P || P.type === 'INSTANCE') continue;
    const hdr = P.children.find((c) => c !== op && /header|表頭/i.test(c.name) && c.layoutPositioning !== 'ABSOLUTE' && c.visible !== false);
    if (!hdr) continue;
    const to = { x: Math.round(P.width - 16 - op.width), y: hdr.y, constraints: { horizontal: 'MAX', vertical: 'MIN' } };
    if (Math.abs(op.x - to.x) > 0.5 || Math.abs(op.y - to.y) > 0.5 || !op.constraints || op.constraints.horizontal !== 'MAX' || op.constraints.vertical !== 'MIN') plan.moves.push({ id: op.id, name: op.name, kind: 'operation', to });
  }
}
async function planLayout(pageIds) {
  const plan = { createdAt: new Date().toISOString(), pages: [], moves: [], unknown: [] };
  for (const id of pageIds || []) {
    const page = await figma.getNodeByIdAsync(id); if (!page || page.type !== 'PAGE') continue;
    if (layoutSkipPage(page)) { plan.unknown.push({ id: page.id, name: page.name, note: '封存／歷史／Sketch／Wireframe Page，跳過' }); continue; }
    await page.loadAsync();
    plan.pages.push({ id: page.id, name: page.name });
    const tops = page.children.filter((n) => n.type === 'SECTION' && n.visible !== false && !n.locked && !/^_封存/.test(n.name));
    const sizes = {};
    for (const s of tops) {
      const sz = s.children.some((c) => c.type === 'SECTION' && /^(Light|Dark)--/.test(c.name)) ? planHmSection(s, plan) : planSimpleSection(s, plan);
      if (sz) { sizes[s.id] = sz; if (Math.round(sz.w) !== Math.round(s.width) || Math.round(sz.h) !== Math.round(s.height)) plan.moves.push({ id: s.id, name: s.name, kind: 'resize', to: { w: sz.w, h: sz.h } }); }
    }
    // 頂層（v1.4.12）：照 Daigu 標準頁（報表查詢檔「跨站賠付報表」）排：
    // 📌 userstory → HM_（依原本左到右）→ User Flows/Story → 其他狀態呈現 → 元件 → 畫面內容組件 → 其他；間距 128（同一功能大型分類，指南 §3、§5）、頂部對齊。
    // 多功能頁（頂部相差 > 400 分成多列，且每一列都有 HM_）：每個功能一列，各列各自排、不動列的垂直位置；
    // 單一功能頁：全部排成一列。只有含 HM_ 的頁才重排；認不出類型的頂層排在該列最後並列入人工確認。
    if (tops.some((t) => /^HM_/.test(t.name))) {
      const rank = (t) => /userstory/.test(t.name) ? 0 : /^HM_/.test(t.name) ? 1 : /^User Flows/.test(t.name) ? 2 : /^其他狀態呈現/.test(t.name) ? 2.5 : /^元件/.test(t.name) ? 3 : /^畫面內容組件/.test(t.name) ? 4 : 5;
      const byY = tops.slice().sort((a2, b2) => a2.y - b2.y || a2.x - b2.x);
      let rows = [];
      for (const t of byY) { const r = rows[rows.length - 1]; if (r && t.y - r.top <= 400) r.items.push(t); else rows.push({ top: t.y, items: [t] }); }
      const multi = rows.length > 1 && rows.every((r) => r.items.some((t) => /^HM_/.test(t.name)));
      if (!multi) rows = [{ top: byY[0].y, items: tops.slice() }];
      for (const r of rows) {
        const order = r.items.slice().sort((a2, b2) => rank(a2) - rank(b2) || a2.x - b2.x || a2.y - b2.y);
        for (const t of order) if (rank(t) === 5) plan.unknown.push({ id: t.id, name: t.name, note: '不是標準頂層（userstory／HM／User Flows／其他狀態呈現／元件／畫面內容組件），已排在該列最後，請確認位置' });
        const y0 = Math.min(...r.items.map((t) => t.y));
        let x = Math.min(...r.items.map((t) => t.x));
        for (const t of order) {
          if (Math.round(t.x) !== Math.round(x) || Math.round(t.y) !== Math.round(y0)) plan.moves.push({ id: t.id, name: t.name, kind: 'section', to: { x, y: y0 } });
          sizes[t.id] = Object.assign({ w: t.width, h: t.height }, sizes[t.id] || {}, { x, y: y0 });
          x += sizes[t.id].w + 128;
        }
      }
      const order = [].concat(...rows.map((r) => r.items));
      const y0 = Math.min(...order.map((t) => sizes[t.id].y));
      const x = Math.max(...order.map((t) => sizes[t.id].x + sizes[t.id].w)) + 128;
      // _封存--（含隱藏）：和新排列重疊才移到最右側（間距 256、頂部對齊），不改內容
      let right = x - 128 + 256;
      for (const a2 of page.children.filter((n) => /^_封存/.test(n.name))) {   // 隱藏的封存也算：只改位置，避免日後顯示時重疊
        const hit = order.some((t) => { const b = sizes[t.id]; return a2.x < b.x + b.w && b.x < a2.x + a2.width && a2.y < b.y + b.h && b.y < a2.y + a2.height; });
        if (hit) { plan.moves.push({ id: a2.id, name: a2.name, kind: 'section', to: { x: right, y: y0 } }); sizes[a2.id] = { w: a2.width, h: a2.height, x: right, y: y0 }; right += a2.width + 256; }
      }
    }
    // 最後檢查：快捷導覽放在最上方內容的上方 256；排完若仍有頂層（含 _封存--）重疊，列入 unknown 請人工處理。
    const all = page.children.filter((n) => n.visible !== false && n !== page.children.find((q) => q.name === '快捷導覽'));
    const box = (n) => ({ x: sizes[n.id] && sizes[n.id].x != null ? sizes[n.id].x : n.x, y: sizes[n.id] && sizes[n.id].y != null ? sizes[n.id].y : n.y, width: sizes[n.id] ? sizes[n.id].w : n.width, height: sizes[n.id] ? sizes[n.id].h : n.height });
    const hitB = (a, b) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const A = box(all[i]), B = box(all[j]);
      if (hitB(A, B)) plan.unknown.push({ id: all[i].id, name: all[i].name, note: '和「' + all[j].name.slice(0, 30) + '」重疊（頂層不自動搬移，請手動拉開，間距 256）' });
    }
    const quick = page.children.find((n) => n.name === '快捷導覽');
    if (quick && tops.length) {
      const first = tops.slice().sort((a, b) => box(a).y - box(b).y || box(a).x - box(b).x)[0];
      const to = { x: box(first).x, y: box(first).y - 256 - quick.height };
      const qb = { x: to.x, y: to.y, width: quick.width, height: quick.height };
      const clash = all.find((n) => hitB(qb, box(n)));
      if (clash) plan.unknown.push({ id: quick.id, name: quick.name, note: '移到最上方內容上方 256 會和「' + clash.name.slice(0, 30) + '」重疊，未移動' });
      else if (quick.x !== to.x || quick.y !== to.y) plan.moves.push({ id: quick.id, name: quick.name, kind: 'frame', to });
    }
    planOperationColumns(page, plan);
  }
  plan.summary = `${plan.pages.length} 個 Page，預計調整 ${plan.moves.length} 項，無法辨識 ${plan.unknown.length} 項`;
  return plan;
}
async function executeLayout(plan) {
  resetWriteStats();
  const done = [];
  for (const m of plan.moves || []) {
    const n = await figma.getNodeByIdAsync(m.id); if (!n) continue;
    const t = m.to;
    if (m.kind === 'resize') resizeSectionIfChanged(n, t.w, t.h);
    else if (m.kind === 'container') { const ch = n.itemSpacing !== t.itemSpacing || n.counterAxisSpacing !== t.counterAxisSpacing; if (ch) { n.itemSpacing = t.itemSpacing; n.counterAxisSpacing = t.counterAxisSpacing; } noteNodeWrite(n, ch); }
    else {
      moveIfChanged(n, t.x, t.y);
      if (t.constraints) { const ch = !n.constraints || n.constraints.horizontal !== t.constraints.horizontal || n.constraints.vertical !== t.constraints.vertical; if (ch) n.constraints = t.constraints; noteNodeWrite(n, ch); }
    }
    done.push(m.id);
  }
  // Verify：重新讀取，檢查頂層與 Section 內重疊
  const overlaps = [];
  const hit = (a, b) => a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;
  for (const p of plan.pages) {
    const page = await figma.getNodeByIdAsync(p.id); if (!page) continue;
    const check = (list, where) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (hit(list[i], list[j])) overlaps.push(`${where}：${list[i].name.slice(0, 24)} × ${list[j].name.slice(0, 24)}`); };
    check(page.children.filter((n) => n.visible !== false), page.name);
    for (const s of page.findAllWithCriteria({ types: ['SECTION'] })) check(s.children.filter((n) => n.visible !== false), s.name);
  }
  const ws = writeStatsSummary();
  return { executedAt: new Date().toISOString(), applied: done.length, written: ws.written, skipped: ws.skipped, writeSummary: ws.text, geometry: { overlaps: overlaps.slice(0, 50), ok: overlaps.length === 0 }, needScreenshot: (plan.unknown || []).map((u) => `${u.name}：${u.note}`) };
}

// ===== v1.2.0：Screen Builder（畫面生成，原 Backoffice Screen Builder v0.6）=====
// 包在 SB 命名空間，避免和 Hub Manager 的函式名稱衝突。原始碼：screen-builder/builder.js（改完執行 node screen-builder/sync.js）。
const SB = (() => {
// ===== Backoffice Screen Builder — core =====
// Shared by the Figma plugin (code.js) and MCP tests. Pure Figma Plugin API.

const REG = {
  vars: {
    bg: '053a7538da97b68bed148dfcfeede8616d4bc565',      // Base/base-0
    page: 'bfc239d4cdc47f9c3dcf5be5cb953b45eecc09db',    // Background/background-20（畫面底色；navigate、footer、卡片為白色）
    rowBorder: '8607016372de0d14f599e6012683a69e54eb0a3f', // Base/base-200（卡片列外框）
    rowOpen: '7a61b931c78b6bf68b0467c39d4b4c9eccc1c71d',   // Base/base-50（投分時間已過期的卡片列）
    subArea: 'cb4ae482bd68d1c2c3349b17bde5072ffc4aeb0c',   // Base/base-alpha-5（選項子表格底色）
    leadSelect: '5b681a53b3ad92b11bf8e057c5d23fdf669de594', // Base/base-alpha-20（未上架勾選欄底色）
    subHeader: '168abf5533a36fbb94cafe04255160ae7b0c834e',  // Base/base-550（選項子表格的表頭文字）
    border: '8c1f718dd252406df7fc8b7035208cd84f2bd8ca',  // Base/base-100
    text: 'dc90e4f5d3e1a8ca7762c87ffd396cc65eddff10',    // Base/base-600
    s8: '7dd92bccdd54c8d99050e497b3721c652da6d379',
    s12: '807eaf5fd11e4bf5d072b48191bf308012fd3866',
    s16: '269777aae02ec623873ce8543fbb81349bc955bb',
    s32: '8cb22523799d079a403723f2fe5c8a63c0692720',
    strong: 'e75cc85388160034ba9366b5b19ea7e99a7f5796',  // Base/base-700
    title: '00bc519fd59478e872a2e6477b96fdea53499114',   // Base/base-800
    muted: '67e7d8a9e5317de8e367272a3f55508e83550350',   // Base/base-500（儀表板說明文字、區塊副標）
    skeleton: '8c1f718dd252406df7fc8b7035208cd84f2bd8ca' // Base/base-100（載入骨架）
  },
  styles: {
    group: '10a52a77209f6d72b48a5d50d62653cfccbf7cd2',   // Semi Bold 600/11
    caption: '09b1fe229599d9fafabc2862fa1f4a47309c1c18', // Medium 500/10
    filterTitle: '8dd7566bd48b8084450aeec90313dab2d1b41fd3', // Semi Bold 600/12
    title: 'fc8922f4c34e36e77a7934c39650fa9e4ceb075e',       // Bold 700/12 (published)
    sectionTitle: 'a085b20fc341d539f1ef74260609a27333af47a5' // Semi Bold 600/14（儀表板區塊標題）
  },
  // v1.4.0：表格改用 Hub 儲存格（表頭 700/12、內容 600/12），取代 DataTable（10px）。
  hubTable: {
    header: '8cb8d47f1d515b5209d72928ebed583814f61786',   // [report-column-header]（類別=…）
    cell: 'ef5c107de52dc173f49cf75e463e945d9f1a390e'      // [report-identifier-and-value]（類型=名稱／數值／無數值…）
  },
  // v1.4.0：Light／Dark 成對生成。Dark 用 Color Mode 變數模式，設在畫面框上（不設在說明標籤上）。
  colorMode: { varKey: '7f53dfba97683f80f0543125f325db05480a5eb6', light: '3876:0', dark: '3876:1' },
  buttons: {
    'button.primary': { key: '21ab50de4bb6e7cfaabf0f75b4fd67838d9330b3', label: true },
    'button.secondary': { key: 'd0f85395c5d7ddb39c7ff64ae2361ba5937441b9', label: true },
    'button.secondary.compact': { key: 'cff6adbe88b5bc43b828187cdecc2fb640257cc7', label: true },
    'button.icon': { key: 'f37bf897312e98dad1bb536fefa53f6630aac030' },
    'button.icon.compact': { key: '03b7f98f15264c6de4f9e65b2e18e7a2b8a81db9' }
  },
  comps: {
    search: '83e90362a4728b561c3451d166c5167b8449e7cb',     // Input + Select / Default
    select: '58c8afcbc5342f22f9e62b1d696bc11090925819',     // Input + Select / Filled
    pagination: '204ef6796e7ca7b0ef3ca5cfcca13b36996bb63e',
    navigate: '60afe5d346c5b8a8732b27c9b3f09fef621c41eb',
    userInfo: '8fe163a8d9a01efffb87e2ab36f63f485f465f18',   // user-information--system-backend / Property 1=Default（系統／平台後台共用）
    sideNav: 'b1abe0acdb25787da157181a47b706d35d9a8f12',
    breadcrumb: 'abca2eefbeb3fba85b9632a02e8bcb2e9af88780',
    cardHeader: '62f4a1c02a0fe0b064611b1d3245f445a37ca141',
    footer: '91f1cd5708155e1cd07344fddbd5d067418deab3',
    footerMobile: '8bdf67801733f7f4cc31c18b1401e2e77180cdd9',
    filterToggleOpen: '1b53a928a65ad3a481ace4533769707cdba76378',   // merchat-select--mobile / 篩選器--open (tablet & mobile)
    filterToggleClose: 'bbb7e63802ff4fd324614d032724c650b57ff151'
  },
  // DataTable sets: until published, looked up by node id (AI Sandbox) or by name on the current page.
  table: {
    header: { name: 'DataTable/Header Cell', node: '96:31', key: '8d4f96bdb7b67f218f483b876564e33e442857a3' },
    body: { name: 'DataTable/Body Cell', node: '96:62', key: '6a4dbd77bcddda77a24b0aa8c01c33940025c524' },
    status: { name: 'DataTable/Status Cell', node: '97:3160', key: 'b397bf5dca8fdd087b6cc91c56486ec707d27ebf' },
    badge: { name: 'DataTable/Badge Cell', node: '97:3182', key: '5083d4829c126638a48dec6a165815c71507937e' },
    checkbox: { name: 'DataTable/Checkbox Cell', node: '97:3135', key: 'cf90d8003364d101a21515a125c1894b65e86de8' },
    action: { name: 'DataTable/Action Cell', node: '96:81', key: '86a594f841e3b71f03e8696ed71fa42497766b86' }
  },
  // Variable modes set on every screen, same as the delivery files: Gray Theme = Blue Gray (偏藍的灰), Color Mode = Light.
  // Without this the file default (Pure Gray) makes every Base/* color a neutral gray.
  modes: [
    { varKey: 'ee07235177a456e6ac51883cf37df706e312b270', modeId: '6736:0', name: 'Gray Theme / Blue Gray' },
    { varKey: '7f53dfba97683f80f0543125f325db05480a5eb6', modeId: '3876:0', name: 'Color Mode / Light' }
  ],
  // Card table (Core: CardTable--System backend) — 事件管理列表等卡片式表格
  cardTable: {
    header: '7bb50bffc616caed805badde718ea7be41feb5dc',   // CardTable/Header Cell（淺色文字）
    stripe: '384e8ff0096635e42581f3ccbce7b059a1ed5c36',   // CardTable/Stripe（Tone）
    status: 'c12ca9d22db0f4aecb33000612057f81a42bf467',   // CardTable/Status（Tone；Label）
    cell: 'cfa8a2e515405a225f5e78611d59e565e3bcfdaa',     // CardTable/Cell（Weight × Tone；Value、Sub、Show Sub）
    expand: '012c6f2ed440cc1482c525cd358cd9b8d182344d',   // CardTable/Expand（State=Closed/Open；Label）
    checkbox: 'bffd05bee290842573eaaeb57a2dbcf1d0054268', // Checkbox（Status=Default/Checked）
    iconButton: '81d32a7b97f7509929332e11ee0cbf8e0040d3a6' // Secondary Button / Icon, Extra Small, Rectangle
  },
  // Tabs & stats (Core: Tab & Stat--System backend)
  tabs: {
    item: '02b655178c72f8bcb6e49decdd39402725dbf4e8',   // Tab/Item（State=Default/Selected；Label、Count、Show Count）
    stat: '884d96a326a957697d36063a08cac74021c87847'    // Stat/Item（Tone=Success/Warning/Info/Neutral/Danger；Label、Value）
  },
  // Dialog parts (Core: Dialog--System backend). Sets are imported with importComponentSetByKeyAsync.
  dialog: {
    head: 'fe5fbeeadc78b2d623dcc9c440e854bdc1d4b39c',          // head--dialog（標題＋關閉）
    item: '7d4308718d6dd9ddff69d6509ab7c1b7aacc4126',          // Item--dialog（選項列）
    checkbox: '230a4bbd04fa6b6613dfe4f8780725a7e2886637',      // item--checkbox--dialog
    radioSet: '1aed36b21a4c4557eed208b651c92f8e412054a0',      // radio--dialog（item=on/off）
    hintSet: '2c45c8f457e49bda670edc12c9ede2cbf5f4b104',       // alert-title--dialog
    fieldSet: '9c77136fe28d681914f3f93f1df7b57e5afc6011',      // content--dialog（Default/title）
    groupSet: '704b8fe999eb41c2cc92dfe760a8004c78a68a8f',      // item--group（merchant/language）
    outcomeSet: '81a4cf61b8acb33bc341e3cbba1f6402b6907c16',    // outcome--dialog
    detailRowSet: '997d683af77a9ccca098338a84a5a553aa67e33a',  // Hub [detail-info-row]（位置=上/中/下，外框＋分隔線）
    detailContentSet: '2aae70e176b80b51c338abfea14694ea41eef38e', // Hub [detail-info-content]（類型／狀態）
    buttonSet: 'e8856fe5c9781bde620526041ff95b1e5696b275',     // secondary button--dialog（type × status）
    overlay: 'b614bc8b6afd8988290c86e77769d231cf1eda24',       // Black/black-alpha-30
    overlayDark: 'a771aea95afb11f5b90f8f5217e1a24e45559511',   // Black/black-alpha-60（Dark 遮罩，比 Light 深）
    shadow: 'd53f8f79e2fd4029970893fb540b8063f7446dec',        // Shadows/shadow-base
    danger: '3a5a991d4ba7f4f8c4fd8f8d047c1bc01f2985d4'         // Red/red-600
  },
  icons: {
    'arrow_down': '1f03372036628a34cc2f2e863f483258dc4961e5', 'arrow_left': '9bdb99daf433193406fbd32fe809cb09a337fd1f',
    'arrow_right': '71bbc8aaec86d5a4ac8cbace1ef22314f74e55be', 'back': '1323d14edfb702366a801f49b5bc4a521e219df5',
    'person': '623488183f6aa51efd271d972010a20e3b62f559', 'filter': '42571173745511f82830ddde7bc96cdc23796355',
    'add': 'bcfb5006c1100d268331836825a608fb4c82c318', 'edit': 'ece232a243e97f873c1fbcfe8e0847f666aeaafb',
    'delete': 'b731ac81f870c1261942b1e0677b0e8d617d3c81', 'refresh': '73d13cd4afb2dd77a3d1a5a74f5552191b98ba30',
    'search': 'd705ac42113ad5828c51fdd721534bc9eec8be94', 'download': 'daa64c9413ce87d0fa1ae597ef5c47ce5d99cfa6',
    'upload': 'c42f5cbdb4824e08a1e6059533132864ce7b8355', 'close': '4d298083e3679ff3a4abaff0276485b61cf8107b',
    'more': 'b07c4f489911b18ac28a34b5665a1f70fb463f74', 'menu': '8af87a95885cce3c37c20e9e9beb600f7f2081dd', 'view': '9caa8bbdb32c85c60fdeccf7b0250d9a8d1d41ed',
    'settings': '9e04153c86b7f7405517db235cb9f8f1b867f0d2', 'info': '5a8b61772916b767ee96785611828151270f8dc7',
    'add_circle': '2dd0fcfe99ccfbba4ef693f48cd679d026209367', 'sync': '23e43b5aae96df8fbe64b59adc5daf956f3096ef',
    'arrow_up': 'a6de6768c31ca493cb1c2591995ebc92aa7c44d9'
  },
  // Sidebar navigation building blocks (Core: navigate--list-item--main-component)
  nav: {
    parentDefault: '96ddf902a33a6ef61f04711ac0eb8e14ff0e91be',
    parentSelect: '266a4b154c71a1748e9863a6ec6c224c8fdb2d34',
    childDefault: 'b349c2f05cf1a0e95917e04df34af481fdba9ad5',
    childSelect: 'bac138623cb3c6626674122c7b5c2e0f665f7800',
    headStyle: 'fc8922f4c34e36e77a7934c39650fa9e4ceb075e',   // Bold 700/12
    headColor: 'e75cc85388160034ba9366b5b19ea7e99a7f5796',   // Base/base-700
    headIcon: 'a6de6768c31ca493cb1c2591995ebc92aa7c44d9'     // Hardware/keyboard_arrow_up
  },
  // Menu tree = single source of truth for sidebar, breadcrumb and page titles.
  // 系統後台選單（registry/v1.0/sidebar-navigation.md）。variant＝navigate--list-item--system-backend 的群組值；child＝展開後子頁清單 Instance 名稱。
  navTree: [
    { group: '首頁', variant: '首頁', child: '首頁', icon: 'f95f31ca467c4a73362619469cf60bc484aa3345', pages: [
      { id: 'home.dashboard', label: '數據總覽' } ] },
    { group: '系統帳號', variant: '系統帳號', child: '系統帳號', icon: '7d43ca9f42d63ca7e957afa0d74ef7eb612767d4', pages: [
      { id: 'system-account.list', label: '帳號管理列表' },
      { id: 'system-account.roles', label: '角色管理列表' } ] },
    { group: '平台帳號', variant: '平台帳號', child: '平台帳號', icon: '9bb3cd26510595273e320e56d450707a4aa5bb96', pages: [
      { id: 'platform-account.list', label: '平台帳號管理列表' },
      { id: 'platform-account.roles', label: '平台角色管理列表' } ] },
    { group: '事件設置', variant: '事件設置', child: '事件設置', icon: 'fd6ada3a5b60b8fceecec150b8289dc90918fa2a', pages: [
      { id: 'event.list', label: '事件管理列表' },
      { id: 'event.inventory', label: '庫存管理' },
      { id: 'event.create', label: '新增事件' },
      { id: 'event.review', label: '建議事件審核列表' },
      { id: 'event.params', label: '事件參數管理' },
      { id: 'event.history', label: '事件異動歷史' } ] },
    { group: '其他設定', variant: '其他設定', child: '其他設定', icon: '929891f4becdb17bd234e591670d6ccfb90c46ab', pages: [
      { id: 'settings.notifications', label: '系統通知' },
      { id: 'settings.sports', label: '運動設定' },
      { id: 'settings.futures-rate', label: 'Futures 匯率紀錄' } ] },
    { group: '資料庫管理', variant: '資料庫管理', child: '資料庫管理', icon: '1b03f85aff3ab420474fadf973ad8baa6241874b', pages: [
      { id: 'database.params', label: '事件參數管理' },
      { id: 'database.param-categories', label: '參數類別管理' },
      { id: 'database.sub-categories', label: '事件次類別管理' },
      { id: 'database.main-categories', label: '事件主類別管理' },
      { id: 'database.image-paths', label: '圖片路徑管理' } ] },
    { group: '報表紀錄', variant: '報表紀錄', child: '報表', icon: 'a86cc95bfeec97b4e8d8a43ff0017e3b035f6767', pages: [
      { id: 'report.pnl', label: '事件損益查詢' },
      { id: 'report.bet-history', label: '投分歷史紀錄' },
      { id: 'report.reconciliation', label: '對帳報表' },
      { id: 'report.cross-site', label: '跨站賠付報表' } ] },
    { group: '客服服務', variant: '客服服務', child: '客服', icon: 'ea6dd0243c2366b37f85d6d1ced2ace566ef3d6e', pages: [
      { id: 'support.member-orders', label: '會員訂單紀錄' } ] },
    { group: '平台服務', variant: '平台服務', child: '商戶顯示隱藏事件管理列表', icon: 'bd699a1344c7971e4c739b4509597be459c454e3', pages: [
      { id: 'merchant.event-visibility', label: '平台事件顯示管理列表' } ] },
    { group: '介面圖片管理', variant: '圖片管理', child: '圖片管理', icon: 'ef65d817626e4f5c4a45a7ff20681d504a89c5de', pages: [
      { id: 'images.iframe', label: 'iframe' },
      { id: 'images.widget', label: 'Widget', option: 'Widget(V2)' } ] },
    // 個人設定不在選單內（入口是側欄上方的使用者資訊卡），側欄群組全部收合
    { group: '個人設定', menu: false, pages: [
      { id: 'system.profile', label: '個人設定' } ] }
  ],
  // 平台後台選單（Core navigate--list-item--merchant-backend）。個人設定不在選單，從使用者資訊卡進入。
  platformNavTree: [
    // 營運總覽：與報表查詢／帳號管理同層的獨立項目（無子頁），麵包屑為「首頁 › 營運總覽」
    { group: '營運總覽', variant: '營運總覽', crumb: '首頁', pages: [
      { id: 'platform.overview', label: '營運總覽' } ] },
    { group: '報表查詢', variant: '報表查詢', child: '報表查詢', pages: [
      { id: 'platform.report.event', label: '事件報表' },
      { id: 'platform.report.member-bets', label: '會員注單' },
      { id: 'platform.report.reconciliation', label: '對帳報表' },
      { id: 'platform.report.cross-site', label: '跨站賠付報表' } ] },
    { group: '帳號管理', variant: '帳號管理', child: '帳號管理', pages: [
      { id: 'platform.account.list', label: '帳號管理列表' },
      { id: 'platform.account.roles', label: '角色管理列表' } ] },
    { group: '個人設定', menu: false, pages: [
      { id: 'platform.profile', label: '個人設定' } ] }
  ],
  shells: {
    'system-backend': { appTitle: '系統後台', sideRoot: 'b1abe0acdb25787da157181a47b706d35d9a8f12', itemName: 'navigate--list-item--system-backend', user: { name: 'admin01', mail: 'admin01@example.com', role: 'Admin Group' } },
    'platform-backend': { appTitle: '平台後台', sideSwitch: 'fcf94f2859219bd04e1ec6eaac223dabb3ea0469', itemSet: '93e2e3ed55fe8b64754438ccdd5bfd61db43aa84', user: { name: 'pa_finance', mail: 'pa_finance@example.com', role: '平台A｜財務' } }
  },
  badges: {
    'Primary Soft': '20268db041dea5bcd3a6decd00e25a75b2ecf95a', 'Green Soft': 'cd1bfb5828bf59c29e1c4f56f69b83f071d2c421',
    'Orange Soft': 'a9822c29471c074aacf36de62f39987ab116bd30', 'Purple Soft': '771f8a8d95410b3cddd43533866fe1d9c280cd4a',
    'Red Soft': 'fd7122a8173c5126ce9a2535d25609ba7dfd4bd7', 'Yellow Soft': '7de5e4ab5a87f9494df5f18a5a50a9dcf939180b',
    'Sky Soft': '670773ec8445309ff3e052d6dc2eeb5b15e34681', 'Pink Soft': '98699fbe58d9440604b2cab394ea2e487d8b318d',
    'Rose Soft': '927dba89c6d1cdf968e0e62ccd7e271798e08e5c', 'Amber Soft': 'aa03404a8dc32bb9460238b86d6fbcae33f85696'
  }
};

const KINDS = ['text', 'number', 'profit', 'datetime', 'status', 'badge'];
const TONES = ['Success', 'Danger', 'Warning', 'Neutral'];
const ROW_STATES = ['Default', 'Hover', 'Selected'];
const DEVICES = { pc: { width: 1600, label: 'PC' }, tablet: { width: 768, label: 'Tablet' }, mobile: { width: 360, label: 'Mobile' } };   // 'Striped' is applied automatically to every other row

// ===== Library import cache =====
// Each Library import costs ~200 ms and Figma does not cache them, so the builder imports every key once per
// plugin run (shared by all devices), preloads in parallel, and gives up after 20 s instead of hanging.
let PROGRESS = () => {};
const LIB = (() => {
  const memo = {};
  // At most 6 imports at a time: firing ~80 at once makes Figma queue them and late ones hit the timeout.
  let running = 0; const waiting = [];
  const slot = () => new Promise(res => { if (running < 6) { running++; res(); } else waiting.push(res); });
  const release = () => { const next = waiting.shift(); if (next) next(); else running--; };
  const timeout = (p, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('匯入逾時（30 秒）：' + what)), 30000))]);
  const get = (kind, fn) => (key) => {
    const id = kind + ':' + key;
    if (!memo[id]) {
      memo[id] = slot().then(() => timeout(fn(key), key)).finally(release);
      memo[id].catch(() => { delete memo[id]; });
    }
    return memo[id];
  };
  return {
    comp: get('c', k => figma.importComponentByKeyAsync(k)),
    set: get('s', k => figma.importComponentSetByKeyAsync(k)),
    v: get('v', k => figma.variables.importVariableByKeyAsync(k)),
    st: get('t', k => figma.importStyleByKeyAsync(k))
  };
})();
// v1.4.0：Hub 指紋索引（換成 Hub 用的那份，存在 clientStorage）也拿來解析 component.ref／hub
let HUB_INDEX_CACHE = null;
async function hubIndex() {
  if (HUB_INDEX_CACHE) return HUB_INDEX_CACHE;
  let idx = null;
  try { idx = await figma.clientStorage.getAsync('bdhm-hub-swap-index'); } catch (_) { idx = null; }
  HUB_INDEX_CACHE = idx && Array.isArray(idx.sets) ? idx.sets : [];
  return HUB_INDEX_CACHE;
}
async function preloadLibrary() {
  const jobs = [];
  const add = (f, k) => { if (k) jobs.push(f(k).catch(() => null)); };
  Object.values(REG.vars).forEach(k => add(LIB.v, k));
  Object.values(REG.styles).forEach(k => add(LIB.st, k));
  Object.values(REG.table).forEach(e => add(LIB.set, e.key));
  Object.values(REG.tabs).forEach(k => add(LIB.set, k));
  Object.values(REG.hubTable).forEach(k => add(LIB.set, k));
  ['header', 'stripe', 'status', 'cell', 'expand', 'checkbox'].forEach(k => add(LIB.set, REG.cardTable[k]));
  add(LIB.comp, REG.cardTable.iconButton);
  Object.values(REG.comps).forEach(k => add(LIB.comp, k));
  Object.values(REG.buttons).forEach(b => add(LIB.comp, b.key));
  Object.values(REG.icons).forEach(k => add(LIB.comp, k));
  ['parentDefault', 'parentSelect', 'childDefault', 'childSelect', 'headIcon'].forEach(n => add(LIB.comp, REG.nav[n]));
  add(LIB.st, REG.nav.headStyle); add(LIB.v, REG.nav.headColor);
  REG.navTree.filter(g => g.icon).forEach(g => add(LIB.comp, g.icon));
  add(LIB.comp, REG.shells['system-backend'].sideRoot); add(LIB.comp, REG.shells['platform-backend'].sideSwitch); add(LIB.set, REG.shells['platform-backend'].itemSet);
  await Promise.all(jobs);
}

async function buildOne(spec, targetPage, D, anchorNode, R) {
  const page = targetPage || figma.currentPage;
  const cap = s => (typeof s === 'string' && s.length) ? s[0].toUpperCase() + s.slice(1) : s;
  const cache = {};
  const imp = async (key, what) => {
    if (cache[key]) return cache[key];
    try { cache[key] = await LIB.comp(key); return cache[key]; }
    catch (e) { R.errors.push('無法匯入 ' + what + '（Library 未啟用或無權限）'); return null; }
  };

  // Foundations
  const V = {};
  for (const [k, key] of Object.entries(REG.vars)) V[k] = await LIB.v(key);
  // Text styles: if a style can't be imported in this file (some files time out on specific styles),
  // fall back to a local style with the same name, then to the raw font so the build still finishes.
  const STYLE_FALLBACK = { group: ['Semi Bold 600/11', 'Semi Bold', 11], caption: ['Medium 500/10', 'Medium', 10], filterTitle: ['Semi Bold 600/12', 'Semi Bold', 12], title: ['Bold 700/12', 'Bold', 12], sectionTitle: ['Semi Bold 600/14', 'Semi Bold', 14] };
  const ST = {};
  for (const [k, key] of Object.entries(REG.styles)) {
    ST[k] = await LIB.st(key).catch(() => null);
    if (!ST[k]) {
      const fb = STYLE_FALLBACK[k];
      const local = fb && (await figma.getLocalTextStylesAsync()).find(x => x.name === fb[0]);
      ST[k] = local || { fallback: fb };
      if (!R.warnings.some(w => w.includes('文字樣式'))) R.warnings.push('部分文字樣式無法從 Core 匯入（逾時），已改用相同字型與大小，文字未綁定樣式');
    }
  }
  await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
  const T = {};
  for (const [k, e] of Object.entries(REG.table)) {
    let set = null;
    if (e.key) { try { set = await LIB.set(e.key); } catch (_) { } }
    if (!set && e.node) { const n = await figma.getNodeByIdAsync(e.node); if (n && n.type === 'COMPONENT_SET') set = n; }
    if (!set) set = page.findOne(n => n.type === 'COMPONENT_SET' && n.name === e.name);
    T[k] = set;
  }

  // Helpers
  const paint = v => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }, 'color', v);
  const spaceVar = n => ({ 8: V.s8, 12: V.s12, 16: V.s16, 32: V.s32 })[n];
  const pad = (f, p) => {
    if (p == null) return;
    const [t, r, b, l] = typeof p === 'number' ? [p, p, p, p] : p;
    const sides = { paddingTop: t, paddingRight: r, paddingBottom: b, paddingLeft: l };
    for (const [k, v] of Object.entries(sides)) { f[k] = v; const sv = spaceVar(v); if (sv) f.setBoundVariable(k, sv); }
  };
  const gap = (f, g) => { if (g == null) return; f.itemSpacing = g; const sv = spaceVar(g); if (sv) f.setBoundVariable('itemSpacing', sv); };
  const border = (f, sides) => {
    f.strokes = [paint(V.border)]; f.strokeAlign = 'INSIDE';
    const all = sides === 'all';
    f.strokeTopWeight = all || sides.includes('t') ? 1 : 0; f.strokeRightWeight = all || sides.includes('r') ? 1 : 0;
    f.strokeBottomWeight = all || sides.includes('b') ? 1 : 0; f.strokeLeftWeight = all || sides.includes('l') ? 1 : 0;
  };
  const frame = (dir, name, o = {}) => {
    // Standard Plugin API only (figma.createAutoLayout exists only in the MCP runtime)
    const f = figma.createFrame();
    f.name = name;
    f.layoutMode = dir === 'H' ? 'HORIZONTAL' : 'VERTICAL';
    f.primaryAxisSizingMode = 'AUTO';
    f.counterAxisSizingMode = 'AUTO';
    f.clipsContent = false;
    f.fills = o.fill ? [paint(V[o.fill])] : [];
    pad(f, o.pad); gap(f, o.gap);
    if (o.border) border(f, o.border);
    if (o.radius) { f.cornerRadius = o.radius; f.clipsContent = true; }
    if (o.align) f.counterAxisAlignItems = o.align;
    R.counts.frames++;
    return f;
  };
  const place = (parent, node, w, h) => {
    parent.appendChild(node);
    if (w && typeof w === 'object') w = (w[D] !== undefined ? w[D] : (w.pc !== undefined ? w.pc : 'fill'));
    if (w === 'fill') node.layoutSizingHorizontal = 'FILL';
    else if (typeof w === 'number') { node.resize(w, node.height); node.layoutSizingHorizontal = 'FIXED'; }
    if (h === 'fill') node.layoutSizingVertical = 'FILL';
    return node;
  };
  const inst = (comp) => {
    const i = comp.createInstance(); R.counts.instances++;
    if (comp.remote) R.counts.library++; else R.counts.local++;
    return i;
  };
  const propKey = (i, base) => Object.keys(i.componentProperties).find(k => k === base || k.split('#')[0] === base);
  const setProp = (i, base, value, quiet) => {
    const k = propKey(i, base);
    if (!k) { if (!quiet) R.warnings.push(i.name + ' 沒有屬性「' + base + '」'); return; }
    i.setProperties({ [k]: value });
  };
  const findVariant = (set, props, label) => {
    if (!set) return null;
    const c = set.children.find(ch => {
      const m = {}; ch.name.split(',').forEach(p => { const [k, v] = p.split('=').map(x => x.trim()); m[k] = v; });
      return Object.entries(props).every(([k, v]) => m[k] === v);
    });
    if (!c) R.errors.push((label || set.name) + ' 沒有 Variant：' + JSON.stringify(props));
    return c;
  };
  const setNestedText = async (node, value) => {
    const t = node.type === 'TEXT' ? node : node.findOne(n => n.type === 'TEXT' && n.visible);
    if (!t) return;
    await figma.loadFontAsync(t.fontName);
    t.characters = String(value);
  };
  const icon = async (name, where) => {
    if (!name) return null;
    const key = REG.icons[name];
    if (!key) { R.errors.push(where + '：未定義的圖示「' + name + '」，可用：' + Object.keys(REG.icons).join(', ')); return null; }
    return imp(key, 'icon ' + name);
  };
  const text = async (parent, value, style, w, color) => {
    const t = figma.createText();
    t.fontName = { family: 'Inter', style: style === 'caption' ? 'Medium' : style === 'title' ? 'Bold' : 'Semi Bold' };
    if (style === 'sectionTitle') t.fontSize = 14;
    if (ST[style] && ST[style].id) await t.setTextStyleIdAsync(ST[style].id);
    else if (ST[style] && ST[style].fallback) { t.fontName = { family: 'Inter', style: ST[style].fallback[1] }; t.fontSize = ST[style].fallback[2]; }
    t.characters = String(value); t.fills = [paint(V[color || 'text'])];
    place(parent, t, w);
    return t;
  };

  // v1.4.0：component.ref／hub 解析（見 render 的 component）
  async function resolveRef(node, where) {
    const idx = await hubIndex();
    const importEntry = async (e) => {
      if (!e || !e.key) return null;
      try { return await LIB.set(e.key); } catch (_) { try { return await LIB.comp(e.key); } catch (__) { return null; } }
    };
    if (node.hub) {
      const e = idx.find(x => x.canonicalId === node.hub);
      const c = await importEntry(e);
      if (c) { R.counts.hub = (R.counts.hub || 0) + 1; return c; }
      if (!node.ref) { R.errors.push(where + '：Hub 指紋索引裡找不到「' + node.hub + '」或無法匯入（請在 Hub 檔把該頁加入指紋索引，並確認已發布）'); return null; }
    }
    const ref = String(node.ref || '');
    const base = ref.replace(/（候選）|\(候選\)|（區域元件[^）]*）/g, '').trim();
    if (base && !/區域元件/.test(ref)) {
      const hits = idx.filter(x => x.canonicalId === base || x.canonicalId.endsWith('-' + base));
      if (hits.length === 1) {
        const c = await importEntry(hits[0]);
        if (c) { R.counts.hub = (R.counts.hub || 0) + 1; return c; }
      } else if (hits.length > 1) R.warnings.push(where + '：「' + ref + '」對到多個 Hub 元件（' + hits.map(h => h.canonicalId).join('、') + '），改用 hub 欄位指定 canonicalId');
    }
    const isMaster = n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET'));
    const find = (name) => { const f = n => isMaster(n) && n.name === name; return page.findOne(f) || (figma.currentPage !== page ? figma.currentPage.findOne(f) : null); };
    let c = find(ref);
    if (!c) { c = find('_封存/' + ref); if (c) R.warnings.push(where + '：「' + ref + '」只找到已封存的本地元件，已暫用；建議改用 Hub 元件（hub 欄位）'); }
    if (!c) R.errors.push(where + '：找不到元件「' + ref + '」：Hub 指紋索引沒有對應元件，目前頁也沒有同名的候選元件');
    return c;
  }

  // Lay out filter fields: PC as given; tablet 2 per row; mobile 1 per row (full width)
  async function renderFields(children, parent, where, pcWidth) {
    if (D === 'pc') { for (const [i, ch] of children.entries()) await render(pcWidth ? Object.assign({ width: pcWidth }, ch) : ch, parent, where + '[' + i + ']'); return; }
    const cols = D === 'tablet' ? 2 : 1;
    parent.layoutMode = 'HORIZONTAL'; parent.layoutWrap = 'WRAP'; parent.counterAxisSpacing = 12;
    parent.itemSpacing = 12; parent.setBoundVariable('itemSpacing', V.s12); parent.setBoundVariable('counterAxisSpacing', V.s12);
    parent.counterAxisAlignItems = 'MIN';
    // After switching to a wrapping row: width fills the parent, height follows the wrapped rows
    parent.primaryAxisSizingMode = 'FIXED'; parent.counterAxisSizingMode = 'AUTO';
    parent.layoutSizingHorizontal = 'FILL'; parent.layoutSizingVertical = 'HUG';
    const inner = parent.width - parent.paddingLeft - parent.paddingRight;
    const w = Math.floor((inner - 12 * (cols - 1)) / cols);
    for (const [i, ch] of children.entries()) await render(Object.assign({}, ch, { width: w }), parent, where + '[' + i + ']');
  }

  // Renderers
  async function render(node, parent, path) {
    const where = path + '/' + (node.type || '?');
    switch (node.type) {
      case 'row': case 'column': {
        // row.stack：手機版（或指定的裝置）改成直向堆疊；row.wrap：放不下時換行
        const stacked = node.type === 'row' && node.stack && (node.stack === true ? D === 'mobile' : [].concat(node.stack).includes(D));
        const dv = v => (v && typeof v === 'object' && !Array.isArray(v)) ? (v[D] !== undefined ? v[D] : v.pc) : v;   // { pc, tablet, mobile }
        const f = place(parent, frame(node.type === 'row' && !stacked ? 'H' : 'V', node.name || node.type, { pad: dv(node.pad), gap: dv(node.gap) != null ? dv(node.gap) : (stacked ? 16 : undefined), fill: node.fill, border: node.border, radius: node.radius }), node.width || 'fill');
        if (node.height === 'fill') { try { f.layoutSizingVertical = 'FILL'; } catch (_) {} }
        if (node.type === 'row' && node.wrap && !stacked) { f.layoutWrap = 'WRAP'; f.primaryAxisSizingMode = 'FIXED'; f.layoutSizingHorizontal = 'FILL'; f.counterAxisSpacing = dv(node.gap) || 0; const sv = spaceVar(dv(node.gap)); if (sv) f.setBoundVariable('counterAxisSpacing', sv); }
        if (node.align === 'center' && !stacked) f.counterAxisAlignItems = 'CENTER';
        // 兩端對齊：間距必須是 Auto（不能綁 spacing 變數），否則 Figma 重新排版時會退回靠左；直向堆疊時不套用
        if (node.justify === 'between' && !stacked) { f.setBoundVariable('itemSpacing', null); f.itemSpacing = 0; f.primaryAxisAlignItems = 'SPACE_BETWEEN'; }
        for (const [i, ch] of (node.children || []).entries()) await render(stacked && ch.width && typeof ch.width !== 'object' && ch.width !== 'fill' ? Object.assign({}, ch, { width: 'fill' }) : ch, f, where + '[' + i + ']');
        break;
      }
      case 'block': {          // 白底區塊（儀表板區塊）：外框＋圓角 6，內距 PC 20／手機 16，間距 16
        const f = place(parent, frame('V', node.name || 'Block', { fill: 'bg', border: 'all', radius: 6, pad: D === 'mobile' ? 16 : 20, gap: node.gap || 16 }), node.width || 'fill');
        f.clipsContent = false;
        // v1.4.0：開頭的「區塊標題＋說明」合成一組（間距 2），和交付稿的區塊標題一致
        const kidsB = (node.children || []).slice();
        let lead = 0;
        while (lead < kidsB.length && kidsB[lead].type === 'text' && (lead === 0 ? kidsB[lead].style === 'section-title' : kidsB[lead].style === 'caption')) lead++;
        if (lead) {
          const head = place(f, frame('V', '區塊標題', { gap: 2 }), 'fill');
          for (let i = 0; i < lead; i++) await render(kidsB[i], head, where + '[' + i + ']');
        }
        for (let i = lead; i < kidsB.length; i++) await render(kidsB[i], f, where + '[' + i + ']');
        break;
      }
      case 'component': {      // 引用元件：key（Library componentKey／componentSetKey）或 ref（本檔元件名稱，如候選元件）
        let c = null;
        if (node.key) {
          try { c = await LIB.set(node.key); } catch (e) { try { c = await LIB.comp(node.key); } catch (e2) { c = null; } }
          if (!c) { R.errors.push(where + '：無法匯入元件 key ' + node.key + '（未發布或 Library 未啟用）'); break; }
        } else if (node.nodeId) {
          // v1.4.5：同檔案的元件（任何 Page），例：交付稿自己的本地元件「搜尋篩選--請輸入使用者名稱或帳號」
          const n = await figma.getNodeByIdAsync(node.nodeId);
          c = n && (n.type === 'COMPONENT' && n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent : n);
          if (!c || (c.type !== 'COMPONENT' && c.type !== 'COMPONENT_SET')) { R.errors.push(where + '：nodeId ' + node.nodeId + ' 不是這個檔案的元件'); break; }
          if (n.type === 'COMPONENT' && n.parent.type === 'COMPONENT_SET' && !node.variant) node = Object.assign({}, node, { variant: Object.fromEntries(n.name.split(',').map(x => x.split('=').map(y => y.trim()))) });
        } else if (node.ref || node.hub) {
          // v1.4.0：ref／hub 解析順序
          //  1. hub: '<canonicalId>' → Hub 指紋索引裡的 key（在 Hub 檔建過索引就讀得到）
          //  2. ref 的候選元件已收錄進 Hub（例：overview-kpi-card（候選）→ platform-overview-kpi-card）→ 用 Hub
          //  3. 同頁的本地元件（名稱完全相同）
          //  4. 已封存的本地元件（_封存/<名稱>），會列警告
          c = await resolveRef(node, where);
          if (!c) break;
        } else { R.errors.push(where + '：component 需要 key、hub、ref 或 nodeId'); break; }
        let comp = c;
        if (c.type === 'COMPONENT_SET') {
          const want = Object.assign({}, node.variant || {});
          if (node.variantByDevice && node.variantByDevice[D]) Object.assign(want, node.variantByDevice[D]);
          comp = Object.keys(want).length ? findVariant(c, Object.assign(want, Object.fromEntries((c.defaultVariant.name.split(',').map(p => p.split('=').map(x => x.trim()))).filter(([k]) => !(k in want)))), node.ref || node.key) : c.defaultVariant;
          if (!comp) break;
        }
        const i = inst(comp); place(parent, i, node.width);
        for (const [k, v] of Object.entries(node.props || {})) setProp(i, k, v);
        for (const [n2, v] of Object.entries(node.texts || {})) { const t = i.findOne(x => x.type === 'TEXT' && x.name === n2); if (t) await setNestedText(t, v); else R.warnings.push(where + '：元件內沒有文字圖層「' + n2 + '」'); }
        // v1.4.3：直向容器裡元件比可用寬度還寬時（例：手機的「更新失敗，目前顯示…」），改滿版並讓文字換行，不要超出卡片內距
        if (parent.layoutMode === 'VERTICAL' && node.width == null) {
          const inner = parent.width - (parent.paddingLeft || 0) - (parent.paddingRight || 0);
          if (i.width > inner + 0.5) {
            i.layoutSizingHorizontal = 'FILL';
            for (const t of i.findAll(x => x.type === 'TEXT' && x.textAutoResize === 'WIDTH_AND_HEIGHT')) {
              try { if (t.parent.layoutMode && t.parent.layoutMode !== 'NONE') t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; } catch (_) {}
            }
          }
        }
        break;
      }
      case 'breadcrumb': {
        const c = await imp(REG.comps.breadcrumb, 'Breadcrumb'); if (!c) break;
        const i = inst(c); parent.appendChild(i);
        const items = (node.items || []).slice(0, 6);
        if ((node.items || []).length > 6) R.warnings.push(where + '：麵包屑最多 6 層');
        for (let n = 1; n <= 6; n++) setProp(i, 'Show ' + n, n <= items.length, true);
        for (let n = 0; n < items.length; n++) {
          const it = i.findChild(ch => ch.type === 'INSTANCE' && ch.name === String(n + 1));
          if (!it) continue;
          const last = n === items.length - 1;
          setProp(it, 'State', last ? 'Selected' : 'Default', true);
          setProp(it, 'Show Icon', false, true);
          setProp(it, 'Show Arrow', !last, true);
          setProp(it, 'Heading', items[n]);
        }
        break;
      }
      case 'card': {
        const card = place(parent, frame('V', node.name || 'Card', { fill: 'bg', border: 'all', radius: 6 }), 'fill');
        const acts = node.actions || [];
        if (acts.length > 2) R.errors.push(where + '：標題列最多 2 個按鈕（目前 ' + acts.length + ' 個）');
        const roleActs = [];
        for (const [n, a] of acts.slice(0, 2).entries()) {
          const use = a.use || 'button.primary';
          if (!['button.primary', 'button.secondary'].includes(use)) { R.errors.push(where + '.actions[' + n + ']：標題列按鈕只能是 button.primary（主要功能）或 button.secondary（次要功能）'); continue; }
          if (roleActs.some(x => x.use === use)) { R.errors.push(where + '.actions[' + n + ']：標題列 ' + use + ' 只能有一個'); continue; }
          roleActs.push(Object.assign({}, a, { use }));
        }
        roleActs.sort((x, y) => (x.use === 'button.primary') - (y.use === 'button.primary'));   // secondary left, primary right
        // Mobile: header shows the title only; actions become full-width buttons below it (primary first)
        const headActs = D === 'mobile' ? [] : roleActs;
        // Prefer the Library header; fall back to a composed header only if this file still has
        // an outdated header whose button group has fewer slots than requested actions.
        let useLib = false;
        const hc = await imp(REG.comps.cardHeader, 'Card Header');
        if (hc) {
          const h = inst(hc); place(card, h, 'fill');
          const slots = h.findAll(n => n.type === 'INSTANCE' && n.name === 'Primary Action Button');
          if (slots.length >= Math.min(headActs.length, 2)) {
            useLib = true;
            for (const [k, v] of Object.entries(h.componentProperties)) if (v.type === 'BOOLEAN') h.setProperties({ [k]: false });
            setProp(h, 'title', node.title || '');
            if (node.back) setProp(h, 'Show Back', true);
            if (headActs.length) setProp(h, 'Show Button 群組', true);
            // Role → slot: secondary function = Button 1, primary function (theme colour) = Button 2
            const slotFor = (n) => slots.find(x => (x.componentPropertyReferences && x.componentPropertyReferences.visible || '').startsWith('Show Button ' + n)) || slots[n - 1];
            for (const a of headActs) {
              const n = a.use === 'button.primary' ? 2 : 1, slot = slotFor(n);
              setProp(h, 'Show Button ' + n, true);
              const want = await imp(REG.buttons[a.use].key, a.use);
              if (want && slot) slot.swapComponent(want);
              setProp(slot, 'Text', a.label || '');
              const ic = await icon(a.icon, where + '.actions');
              setProp(slot, 'Show Left Icon', !!ic, true); if (ic) setProp(slot, 'Left Icon', ic.id, true);
            }
          } else {
            h.remove(); R.counts.instances--; R.counts.library--;
          }
        }
        if (!useLib) {
          // Composed header, same spec as Core header 類型=通用/PC: h64, pad 16, bottom border, [back + title] ... [actions]
          const head = place(card, frame('H', 'Card Header', { fill: 'bg', pad: 16, gap: 16, border: 'b', align: 'CENTER' }), 'fill');
          head.primaryAxisAlignItems = 'SPACE_BETWEEN';
          const left = place(head, frame('H', 'Left', { gap: 16, align: 'CENTER' }));
          if (node.back) {
            const bc = await imp(REG.buttons['button.icon'].key, 'back button');
            const bi = await icon('back', where);
            if (bc) { const b = inst(bc); left.appendChild(b); if (bi) setProp(b, 'Left Icon', bi.id, true); }
          }
          const tf = place(left, frame('H', 'Title', { pad: [6, 10, 6, 10] }));
          await text(tf, node.title || '', 'title', undefined, 'title');
          const right = place(head, frame('H', 'Actions', { gap: 8, align: 'CENTER' }));
          for (const a of headActs) {
            const c = await imp(REG.buttons[a.use].key, a.use); if (!c) continue;
            const b = inst(c); right.appendChild(b);
            setProp(b, 'Text', a.label || '');
            const ic = await icon(a.icon, where + '.actions');
            setProp(b, 'Show Left Icon', !!ic, true); if (ic) setProp(b, 'Left Icon', ic.id, true);
          }
          R.warnings.push('此檔案的 header 元件是舊版（沒有按鈕位置），已改用 Library 按鈕組成標題列。請在 Assets 面板接受 Core 的 Library 更新。');
        }
        if (D === 'mobile' && roleActs.length) {
          const g = place(card, frame('V', 'Mobile Actions', { fill: 'bg', pad: [10, 16, 10, 16], gap: 8, border: 'b' }), 'fill');
          for (const a of roleActs.slice().reverse()) {
            const c = await imp(REG.buttons[a.use].key, a.use); if (!c) continue;
            const b = inst(c); place(g, b, 'fill'); b.primaryAxisAlignItems = 'CENTER';
            setProp(b, 'Text', a.label || '');
            const ic = await icon(a.icon, where + '.actions');
            setProp(b, 'Show Left Icon', !!ic, true); if (ic) setProp(b, 'Left Icon', ic.id, true);
          }
        }
        // PC: a side filter panel comes with its collapse toggle at the start of the main toolbar.
        // Tablet/Mobile: the panel is stacked above the table instead (see 'panel').
        const kidsC = (node.children || []).map(ch => Object.assign({}, ch));
        const stacked = D !== 'pc' && kidsC.some(ch => ch.type === 'panel');
        if (D === 'pc' && kidsC.some(ch => ch.type === 'panel')) {
          const m = kidsC.find(ch => ch.type === 'main');
          if (!m) R.warnings.push(where + '：有 panel 但沒有 main，無法放置篩選收合鈕');
          else {
            m.children = (m.children || []).slice();
            let tb = m.children.find(ch => ch.type === 'toolbar');
            if (!tb) { tb = { type: 'toolbar', children: [] }; m.children.unshift(tb); }
            else { const idx = m.children.indexOf(tb); tb = Object.assign({}, tb, { children: (tb.children || []).slice() }); m.children[idx] = tb; }
            if (!tb.children.some(ch => ch.type === 'panel-toggle')) {
              // 交付稿：有分頁籤時收合鈕在分頁籤右邊，否則在最前面
              const ti = tb.children.findIndex(ch => ch.type === 'tabs');
              tb.children.splice(ti >= 0 ? ti + 1 : 0, 0, { type: 'panel-toggle' });
            }
          }
        }
        // v1.4.0：儀表板卡片（直向、內含 block）內距與間距 PC／平板 20、手機 16；也可用 card.pad／gap 指定
        const dash = node.direction === 'column' && kidsC.some(ch => ch.type === 'block');
        const dvC = v => (v && typeof v === 'object' && !Array.isArray(v)) ? (v[D] !== undefined ? v[D] : v.pc) : v;
        const bodyPad = node.pad != null ? dvC(node.pad) : (dash ? (D === 'mobile' ? 16 : 20) : undefined);
        const bodyGap = node.gap != null ? dvC(node.gap) : (dash ? (D === 'mobile' ? 16 : 20) : undefined);
        const body = place(card, frame(node.direction === 'column' || stacked ? 'V' : 'H', 'Card Body', { pad: bodyPad, gap: bodyGap }), 'fill');
        for (const [i, ch] of kidsC.entries()) await render(ch, body, where + '[' + i + ']');
        break;
      }
      case 'panel': {
        if (D !== 'pc') {
          // Tablet/Mobile: filters stacked above the table, led by the「篩選器」collapse bar
          const f = place(parent, frame('V', 'Filter Area', { fill: 'bg', pad: [12, 16, 12, 16], gap: 12, border: 'b' }), 'fill');
          const tg = await imp(node.collapsed ? REG.comps.filterToggleClose : REG.comps.filterToggleOpen, '篩選器收合列');
          if (tg) place(f, inst(tg), 'fill');
          if (!node.collapsed) for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
          break;
        }
        const f = place(parent, frame('V', node.name || 'Filter Panel', { fill: 'bg', pad: 12, gap: 12, border: 'r' }), node.width || 272, 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'main': {
        const f = place(parent, frame('V', node.name || 'Main'), 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'group': {
        // Filter group: [filter icon + title ........ arrow_up] / divider / fields
        const f = place(parent, frame('V', node.title || 'Filter Group', { pad: [4, 6, 4, 6], border: 'all', radius: 8 }), 'fill');
        if (node.title) {
          const head = place(f, frame('H', 'Filter Title', { pad: [8, 0, 8, 0], gap: 12, border: 'b', align: 'CENTER' }), 'fill');
          head.primaryAxisAlignItems = 'SPACE_BETWEEN';
          const left = place(head, frame('H', 'Title', { gap: 4, align: 'CENTER' }));
          const fi = await icon('filter', where); if (fi) { const i = inst(fi); left.appendChild(i); i.resize(20, 20); }
          await text(left, node.title, 'filterTitle', undefined, 'strong');
          const up = await icon(node.collapsed ? 'arrow_down' : 'arrow_up', where); if (up) { const i = inst(up); head.appendChild(i); i.resize(20, 20); }
        }
        if (!node.collapsed) {
          const content = place(f, frame('V', 'Filter Content', { pad: [8, 0, 8, 0], gap: 12 }), 'fill');
          await renderFields(node.children || [], content, where);
        }
        break;
      }
      case 'panel-toggle': {
        // Collapse/expand toggle for the side filter panel: bordered [arrow + filter]
        const f = frame('H', 'Filter Panel Toggle', { fill: 'bg', pad: 8, border: 'all', radius: 6, align: 'CENTER' });
        parent.appendChild(f);
        for (const nm of [node.collapsed ? 'arrow_right' : 'arrow_left', 'filter']) { const c = await icon(nm, where); if (c) { const i = inst(c); f.appendChild(i); i.resize(20, 20); } }
        break;
      }
      case 'filterbar': {
        // Ungrouped filters laid out across the top of the card
        const f = place(parent, frame('H', 'Filter Bar', { fill: 'bg', pad: [12, 16, 12, 16], gap: 8, border: 'b' }), 'fill');
        f.counterAxisAlignItems = 'MAX';
        await renderFields(node.children || [], f, where, 240);
        break;
      }
      case 'toolbar': {
        const f = place(parent, frame('H', 'Toolbar', { fill: 'bg', pad: [10, 16, 10, 16], gap: 16, border: 'b', align: 'CENTER' }), 'fill');
        for (const [i, ch] of (node.children || []).entries()) await render(ch, f, where + '[' + i + ']');
        break;
      }
      case 'tabs': {           // 分頁籤列：相鄰項目重疊 1px、外框圓角 6；手機版平分整列
        const set = await LIB.set(REG.tabs.item).catch(() => null);
        if (!set) { R.errors.push('無法匯入 Tab/Item（請確認 Core 已發布 Tab & Stat 元件）'); break; }
        const items = node.items || [];
        if (!items.length) { R.warnings.push(where + '：分頁籤沒有 items'); break; }
        const g = frame('H', 'Tabs'); g.itemSpacing = -1; g.cornerRadius = 6; g.clipsContent = true;
        if (D === 'mobile') place(parent, g, 'fill'); else parent.appendChild(g);
        for (const [n, it0] of items.entries()) {
          const it = typeof it0 === 'string' ? { label: it0 } : it0;
          const v = findVariant(set, { State: (node.selected || 0) === n ? 'Selected' : 'Default' }); if (!v) continue;
          const i = inst(v); g.appendChild(i);
          if (D === 'mobile') { i.layoutSizingHorizontal = 'FILL'; i.paddingLeft = i.paddingRight = 4; }   // 手機：3 個分頁籤放得下 360 寬
          setProp(i, 'Label', it.label || '');
          setProp(i, 'Show Count', it.count != null, true);
          if (it.count != null) setProp(i, 'Count', String(it.count));
        }
        break;
      }
      case 'stats': {          // 統計摘要列：例「投分中事件數: 1」；平板／手機自動換行
        const set = await LIB.set(REG.tabs.stat).catch(() => null);
        if (!set) { R.errors.push('無法匯入 Stat/Item（請確認 Core 已發布 Tab & Stat 元件）'); break; }
        const STAT_TONES = { success: 'Success', warning: 'Warning', info: 'Info', neutral: 'Neutral', danger: 'Danger' };
        const f = place(parent, frame('H', 'Stats', { fill: 'bg', pad: [12, 16, 12, 16], gap: 12, border: 'b', align: 'CENTER' }), 'fill');
        if (D !== 'pc') { f.layoutWrap = 'WRAP'; f.counterAxisSpacing = 8; f.primaryAxisSizingMode = 'FIXED'; f.layoutSizingHorizontal = 'FILL'; }
        for (const [n, it] of (node.items || []).entries()) {
          const tone = STAT_TONES[(it.tone || 'neutral').toLowerCase()];
          if (!tone) R.errors.push(where + '.items[' + n + ']：tone 只能是 ' + Object.keys(STAT_TONES).join('/'));
          const v = findVariant(set, { Tone: tone || 'Neutral' }); if (!v) continue;
          const i = inst(v); f.appendChild(i);
          const label = String(it.label || ''); setProp(i, 'Label', /[:：]$/.test(label) ? label : label + ':');
          setProp(i, 'Value', it.value == null ? '-' : String(it.value));
        }
        break;
      }
      case 'search': case 'select': {
        const c = await imp(REG.comps[node.type], node.type === 'search' ? 'Input + Select (Default)' : 'Input + Select (Filled)'); if (!c) break;
        // v1.4.0：放在橫向列裡（例：統計日期＋更新時間）預設 240 寬，手機改滿版
        const i = inst(c); place(parent, i, node.width || (parent.layoutMode === 'HORIZONTAL' && D !== 'mobile' ? 240 : 'fill'));
        for (const b of ['Show Required', 'Show Add Text Top', 'Show Add Text Bottom', 'Show Left Icon', 'Show Right Icon', 'Show Top Icon']) setProp(i, b, false, true);
        if (node.type === 'search') {
          setProp(i, 'Show Top', !!node.label, true); if (node.label) setProp(i, 'Label Text', node.label); setProp(i, 'Text', node.placeholder || '');
          const ic = await icon(node.icon || 'person', where);
          if (ic) { setProp(i, 'Show Left Icon', true, true); setProp(i, 'Left Icon', ic.id, true); }
        } else {
          setProp(i, 'Show Top', !!node.label, true); setProp(i, 'Label Text', node.label || ''); setProp(i, 'Text', node.value || '');
          const ic = await icon('arrow_down', where);
          if (ic) { setProp(i, 'Show Right Icon', true, true); setProp(i, 'Right Icon', ic.id, true); }
        }
        break;
      }
      case 'button': {
        const b = REG.buttons[node.use];
        if (!b) { R.errors.push(where + '：未定義的按鈕用途「' + node.use + '」，可用：' + Object.keys(REG.buttons).join(', ')); break; }
        const c = await imp(b.key, node.use); if (!c) break;
        const i = inst(c); parent.appendChild(i);
        if (b.label) setProp(i, 'Text', node.label || '');
        else if (node.label) R.warnings.push(where + '：圖示按鈕不顯示文字（' + node.label + '）');
        if (!b.label && !node.icon) R.warnings.push(where + '：圖示按鈕沒有指定 icon');
        const ic = await icon(node.icon, where);
        if (ic) { if (b.label) setProp(i, 'Show Left Icon', true, true); setProp(i, 'Left Icon', ic.id, true); }
        break;
      }
      case 'text': {
        // v1.4.0：style＝section-title（儀表板區塊標題 600/14，base-800）、caption（說明 500/10，base-500）、group
        const st = { group: 'group', 'section-title': 'sectionTitle', caption: 'caption' }[node.style] || 'caption';
        const color = node.style === 'section-title' ? 'title' : node.style === 'caption' ? 'muted' : 'text';
        const t = await text(parent, node.text || '', st, parent.layoutMode === 'VERTICAL' ? 'fill' : undefined, color);
        if (t.layoutSizingHorizontal === 'FILL') t.textAutoResize = 'HEIGHT';
        break;
      }
      case 'table': await renderTable(node, parent, where); break;
      case 'cardtable': await renderCardTable(node, parent, where); break;
      case 'pagination': {
        if (!node._inTable && /card|block|main/.test(path)) R.warnings.push(where + '：pagination 應放在根 children、card 之後（放在卡片內會緊貼表格）');
        if (D === 'mobile') {
          const f = place(parent, frame('H', 'Pagination', { align: 'CENTER' }), 'fill'); f.primaryAxisAlignItems = 'CENTER';
          const c = await imp(REG.comps.pagination, 'pagination');
          if (c) {
            // Mobile pagination: keep the arrows and pages 1–3; hide 4, 5, …, 10 and the「跳頁至」input
            const i = inst(c); f.appendChild(i);
            for (const k of i.children) {
              const t = k.type === 'TEXT' ? k : (k.findOne ? k.findOne(n => n.type === 'TEXT') : null);
              const label = t ? t.characters.trim() : '';
              const keep = !t || ['1', '2', '3'].includes(label);   // arrow buttons have no text
              if (!keep) k.visible = false;
            }
          }
          break;
        }
        // [flex spacer][pagination (centered)][flex spacer → summary right-aligned]
        const f = place(parent, frame('H', 'Pagination', { gap: 8, align: 'CENTER' }), 'fill');
        const spacer = frame('H', 'Spacer'); spacer.resize(1, 1);   // empty auto-layout frames keep a 100px default height
        place(f, spacer, 'fill');
        const c = await imp(REG.comps.pagination, 'pagination');
        if (c) { const i = inst(c); f.appendChild(i); }
        const rightSide = place(f, frame('H', 'Summary', { align: 'CENTER' }), 'fill');
        rightSide.primaryAxisAlignItems = 'MAX';
        if (node.summary) await text(rightSide, node.summary, 'caption');
        break;
      }
      case 'empty': {          // v1.4.0：空狀態（rules「內容不足時撐滿、空狀態置中」）：撐滿剩餘高度，文字水平垂直置中
        const f = place(parent, frame('V', node.name || '空狀態', { gap: 8 }), 'fill', 'fill');
        f.primaryAxisAlignItems = 'CENTER'; f.counterAxisAlignItems = 'CENTER'; f.minHeight = node.minHeight || 240;
        await text(f, node.text || '目前沒有資料', 'caption', undefined, 'muted');
        break;
      }
      default:
        R.errors.push(where + '：未知的節點類型「' + node.type + '」');
    }
  }

  // ---------- Card table（卡片式表格：事件管理列表） ----------
  // 業務規則（設計師確認）：
  //  - 已上架（lead 為狀態色條）：單一事件 → 色條＋狀態依投分狀態；多選項主事件 → 主題色色條＋「• 投分狀態 ⌄ / N 個時間軸」，展開後每個選項有自己的狀態色條。
  //  - 未上架（select: true）：左側灰底勾選欄；多選項的「顯示 N 個時間軸 ⌄」在事件名稱下方。
  //  - expired: true（投分時間已過期）→ 該列底色變灰（base-50）；全部過期時整張卡片一致為灰，部分過期只有過期的選項列是灰。
  //  - 展開不改變主列底色；選項子表格固定淺灰底（base-alpha-5）。
  async function applyModes(node) {
    for (const m of REG.modes) {
      try {
        const v = await LIB.v(m.varKey);
        const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
        node.setExplicitVariableModeForCollection(col, m.modeId);
      } catch (e) { if (!R.warnings.some(w => w.includes(m.name))) R.warnings.push('無法套用變數模式 ' + m.name + '（顏色可能偏純灰）'); }
    }
  }

  async function renderCardTable(node, parent, where) {
    const K = REG.cardTable;
    const sets = {};
    for (const k of ['header', 'stripe', 'status', 'cell', 'expand', 'checkbox']) {
      sets[k] = await LIB.set(K[k]).catch(() => null);
      if (!sets[k]) { R.errors.push('無法匯入 CardTable 元件（請確認 Core 已發布 CardTable--System backend）'); return; }
    }
    const iconBtn = await LIB.comp(K.iconButton).catch(() => null);
    const CT_TONES = { success: 'Success', warning: 'Warning', info: 'Info', neutral: 'Neutral', danger: 'Danger', primary: 'Primary' };
    const CELL_TONES = { default: 'Default', primary: 'Primary', danger: 'Danger', success: 'Success', muted: 'Muted' };
    const KINDS_CT = ['status', 'image', 'text', 'strong', 'number', 'datetime'];
    const cols = (node.columns || []).map(c => c.kind === 'image' && !c.width ? Object.assign({}, c, { width: 76 }) : c);
    cols.forEach((c, n) => { if (!KINDS_CT.includes(c.kind)) R.errors.push(where + '.columns[' + n + ']：卡片表格的 kind 只能是 ' + KINDS_CT.join('/')); });
    const mode = node.select ? 'select' : 'status';   // 左側：勾選欄（未上架）或狀態色條（已上架）
    const actions = node.actions === true ? ['edit', 'menu'] : (node.actions || []);
    const ACT_W = actions.length ? 16 + actions.length * 32 + (actions.length - 1) * 12 : 0;
    const toneOf = (v, dflt) => CT_TONES[String((v && v.tone) || dflt || 'neutral').toLowerCase()] || 'Neutral';

    const sizeCell = (i, c) => { if (c.width) { i.resize(c.width, i.height); i.layoutSizingHorizontal = 'FIXED'; } else i.layoutSizingHorizontal = 'FILL'; };
    const headerRow = (p2, columns, opts) => {
      const hr = place(p2, frame('H', 'Header'), 'fill');
      if (opts.border) { hr.strokes = [paint(V.border)]; hr.strokeAlign = 'INSIDE'; hr.strokeTopWeight = hr.strokeLeftWeight = hr.strokeRightWeight = 0; hr.strokeBottomWeight = 1; hr.paddingLeft = hr.paddingRight = 16; }
      const add = (label, c, align, sort) => {
        const v = findVariant(sets.header, { Align: align, Sort: sort ? 'Sortable' : 'None' }); if (!v) return;
        const i = inst(v); hr.appendChild(i); setProp(i, 'Label', label); i.resize(i.width, opts.h); if (c) sizeCell(i, c);
      };
      add('', { width: mode === 'select' ? 36 : 8 }, 'Left', false);
      for (const c of columns) add(c.title || '', c, c.kind === 'number' ? 'Right' : 'Left', c.sortable);
      if (opts.act) add('操作', { width: opts.act }, 'Center', false);
    };
    const leadFor = (holder, row, isGroup, h) => {
      if (mode === 'select') {
        // 勾選欄：灰底，勾選框置中於主列高度（主列 70、選項列 52），展開時仍停在主列位置
        const box = frame('V', 'Select'); holder.appendChild(box);
        box.resize(36, box.height); box.layoutSizingHorizontal = 'FIXED'; box.layoutSizingVertical = 'FILL';
        box.fills = [paint(V.leadSelect)];
        const cellBox = frame('H', 'Checkbox Cell'); box.appendChild(cellBox);
        cellBox.resize(36, h); cellBox.primaryAxisSizingMode = 'FIXED'; cellBox.counterAxisSizingMode = 'FIXED';
        cellBox.primaryAxisAlignItems = 'CENTER'; cellBox.counterAxisAlignItems = 'CENTER';
        const v = findVariant(sets.checkbox, { Status: row.checked ? 'Checked' : 'Default' }); if (v) cellBox.appendChild(inst(v));
      } else {
        const statusCol = cols.find(c => c.kind === 'status');
        const tone = isGroup ? 'Primary' : toneOf(statusCol ? row[statusCol.key] : null);
        const v = findVariant(sets.stripe, { Tone: tone }); if (v) { const s = inst(v); holder.appendChild(s); s.layoutSizingVertical = 'FILL'; }
      }
    };
    const statusCell = (val, group) => {
      const tone = group ? 'Primary' : toneOf(val);
      const v = findVariant(sets.status, { Tone: tone }); if (!v) return null;
      const i = inst(v);
      setProp(i, 'Label', group ? (group.status || '投分狀態') : (typeof val === 'object' ? val.text : String(val == null ? '-' : val)));
      if (group) {
        setProp(i, 'Show Down', !group.open, true); setProp(i, 'Show Up', group.open, true);
        setProp(i, 'Show Sub', true, true); setProp(i, 'Sub', group.label, true);
      }
      return i;
    };
    const cell = (c, val) => {
      const obj = val && typeof val === 'object' ? val : { text: val };
      let text = obj.text == null || obj.text === '' ? '-' : String(obj.text), sub = obj.sub;
      if (c.kind === 'datetime' && sub == null && text.includes(' ')) { [text, sub] = text.split(' '); }
      const tone = CELL_TONES[String(obj.tone || 'default').toLowerCase()] || 'Default';
      const v = findVariant(sets.cell, { Weight: c.kind === 'strong' ? 'Strong' : 'Regular', Tone: tone }); if (!v) return null;
      const i = inst(v); setProp(i, 'Value', text); setProp(i, 'Show Sub', sub != null); if (sub != null) setProp(i, 'Sub', String(sub));
      if (c.kind === 'number') i.counterAxisAlignItems = 'MAX';
      return i;
    };
    const imageCell = () => {   // 事件圖片：48×48 圓角 4 的佔位
      const box = frame('H', 'Event Image', { pad: [10, 8, 10, 8] });
      const img = figma.createRectangle(); img.name = 'Image'; img.resize(48, 48); img.cornerRadius = 4; img.fills = [paint(V.border)];
      box.appendChild(img); return box;
    };
    const fillRow = async (rowFrame, columns, row, group, compact) => {
      for (const c of columns) {
        let i = null;
        if (c.kind === 'status') i = statusCell(row[c.key], group);
        else if (c.kind === 'image') i = imageCell();
        else i = cell(c, row[c.key]);
        if (!i) continue;
        R.counts.tableCells++;
        if (c.kind === 'strong' && group && mode === 'select') {
          // 未上架：「顯示 N 個時間軸 ⌄」在事件名稱下方
          const nm = frame('V', 'Name', { pad: [12, 8, 12, 8], gap: 4 }); rowFrame.appendChild(nm); sizeCell(nm, c);
          nm.appendChild(i); i.layoutSizingHorizontal = 'FILL'; i.paddingTop = i.paddingBottom = i.paddingLeft = i.paddingRight = 0;
          const ev = findVariant(sets.expand, { State: group.open ? 'Open' : 'Closed' });
          if (ev) { const e = inst(ev); nm.appendChild(e); setProp(e, 'Label', group.label); }
        } else { rowFrame.appendChild(i); sizeCell(i, c); }
        if (compact && i.type === 'INSTANCE') { i.paddingTop = i.paddingBottom = 5; }   // 選項列高 52（兩行文字約 42＋上下 5）
      }
    };
    const cardFrame = (name, expired) => {
      const f = frame('H', name); f.cornerRadius = 6; f.clipsContent = true;
      f.strokes = [paint(expired ? V.border : V.rowBorder)]; f.strokeWeight = 1; f.strokeAlign = 'INSIDE';   // 過期列外框較淡（base-100）
      f.fills = [paint(expired ? V.rowOpen : V.bg)];
      return f;
    };

    const wrap = place(parent, frame('V', node.name || 'CardTable'), 'fill');
    headerRow(wrap, cols, { border: true, h: 44, act: ACT_W || null });
    const list = place(wrap, frame('V', 'List', { pad: 16, gap: 4 }), 'fill');
    list.clipsContent = true;
    const rows = node.rows || [];
    if (!rows.length) R.warnings.push(where + '：卡片表格沒有資料列（請另外提供空狀態畫面）');

    for (const [ri, row] of rows.entries()) {
      R.counts.tableRows++;
      const kids = row.children;
      const group = kids ? { open: !!row.expanded, label: kids.label || ((kids.rows || []).length + ' 個選項'), status: kids.status } : null;
      const allExpired = !!row.expired || !!(kids && (kids.rows || []).length && kids.rows.every(r => r.expired));
      // 全部過期：整張卡片用和選項區相同的淺底（base-alpha-5），不分層；單一事件過期則整列 base-50
      const card = place(list, cardFrame('Row ' + (ri + 1) + (group ? (group.open ? ' / 展開' : ' / 收合') : '') + (allExpired ? ' / 已過期' : ''), allExpired && !group), 'fill');
      if (allExpired && group) card.strokes = [paint(V.border)];
      card.counterAxisAlignItems = 'MIN';
      leadFor(card, row, !!group, 70);
      const body = place(card, frame('V', 'Body'), 'fill');
      if (allExpired && group) body.fills = [paint(V.subArea)];
      const main = place(body, frame('H', 'Main', { align: 'CENTER' }), 'fill');
      main.minHeight = 70;
      await fillRow(main, cols, row, group);
      if (actions.length) {
        const act = frame('H', 'Actions', { pad: [0, 8, 0, 8], gap: 12, align: 'CENTER' }); main.appendChild(act); act.resize(ACT_W, 36); act.primaryAxisSizingMode = 'FIXED'; act.primaryAxisAlignItems = 'CENTER';
        for (const a of actions) { if (!iconBtn) break; const ic = await icon(a, where + '.actions'); const b = inst(iconBtn); act.appendChild(b); if (ic) setProp(b, 'Left Icon', ic.id, true); }
      }
      if (group && group.open) {
        const sub = place(body, frame('V', 'Options', { pad: [8, 16, 16, 16], gap: 4 }), 'fill');
        sub.fills = allExpired ? [] : [paint(V.subArea)];   // 全部過期時淺底已在 Body，不重複疊色
        const scols = kids.columns || cols.filter(c => c.kind !== 'image');
        const hr = place(sub, frame('H', 'Header'), 'fill');
        const addH = (label, c, align, sort) => {
          const v = findVariant(sets.header, { Align: align, Sort: sort ? 'Sortable' : 'None' }); if (!v) return;
          const i = inst(v); hr.appendChild(i); setProp(i, 'Label', label); i.resize(i.width, 32); sizeCell(i, c);
          const t = i.findOne(n => n.type === 'TEXT'); if (t) t.fills = [paint(V.subHeader)];   // 選項子表格表頭用較深的 base-550
        };
        addH('', { width: mode === 'select' ? 36 : 8 }, 'Left', false);
        for (const c of scols) addH(c.title || '', c, c.kind === 'number' ? 'Right' : 'Left', c.sortable);
        for (const sr of (kids.rows || [])) {
          const rc = place(sub, cardFrame('Option' + (sr.expired ? ' / 已過期' : ''), sr.expired), 'fill');
          rc.counterAxisAlignItems = 'CENTER';
          leadFor(rc, sr, false, 52);
          rc.minHeight = 52;
          await fillRow(rc, scols, sr, null, true);
        }
      }
    }
    // 超出可視寬度時：彈性欄固定 140，其餘裁切
    const need = cols.reduce((sum, c) => sum + (c.width || 140), 0) + (mode === 'select' ? 36 : 8) + ACT_W + 32;
    if (need > wrap.width) {
      for (const n of wrap.findAll(x => x.type === 'FRAME' && (x.name === 'Header' || x.name === 'Main'))) n.children.forEach(ch => { if (ch.layoutSizingHorizontal === 'FILL') { ch.layoutSizingHorizontal = 'FIXED'; ch.resize(140, ch.height); } });
      wrap.clipsContent = true;
      R.warnings.push(where + '：欄寬合計 ' + need + 'px 超過可視寬度 ' + Math.round(wrap.width) + 'px，超出部分裁切');
    }
  }

  // ---------- v1.4.0：Hub 表格（表頭 report-column-header 700/12、內容 report-identifier-and-value 600/12） ----------
  // 規則（rules v1.0.8「表格字級與列高」、SPEC §8-2）：
  //  - 表頭：類別＝欄名的 variant；沒有對應值時用同一對齊方式的 variant 覆寫文字，並列為「共用層代用」。
  //  - 金額：類型＝數值，「58,188.00」拆成 數值 58,188＋數值2 00；筆數：數值且 Show 小數後四位＝false；空值：無數值（-）。
  //  - 表格區開 clip；PC／平板欄寬平分（FILL），手機依內容量欄寬、放得下時補滿可視寬度，放不下就裁切成橫向捲動。
  //  - 超過 pageSize（預設 10）筆：只顯示第一頁，表格下方加 Core 分頁（rules v1.0.6 預設做法）。
  //  - loading：表頭保留，資料列換成骨架；emptyRow：保留表頭，一列「-」。
  const HUB_HEADER_RIGHT_FALLBACK = '投分', HUB_HEADER_LEFT_FALLBACK = '商戶';
  function splitAmount(v) {
    const t = String(v).trim();
    const m = /^([+-]?)([\d,]+)(?:\.(\d+))?$/.exec(t);
    if (!m) return null;
    return { sign: m[1], int: m[2], dec: m[3] };
  }
  async function renderHubTable(node, parent, where) {
    const hset = await LIB.set(REG.hubTable.header).catch(() => null);
    const cset = await LIB.set(REG.hubTable.cell).catch(() => null);
    if (!hset || !cset) { R.errors.push(where + '：無法匯入 Hub 表格元件（report-column-header／report-identifier-and-value），請確認此檔案已啟用 Core Components Hub Library'); return; }
    const cols = node.columns || [];
    if (!cols.length) { R.errors.push(where + '：表格沒有 columns'); return; }
    const pageSize = node.pageSize || 10;
    let rows = node.rows || [];
    const total = node.total || rows.length;
    if (rows.length > pageSize) rows = rows.slice(0, pageSize);
    if (!rows.length && node.emptyRow) rows = [Object.fromEntries(cols.map(c => [c.key, '-']))];
    if (!rows.length && !node.loading) R.warnings.push(where + '：表格沒有資料列（空狀態請用 emptyRow: true 保留表頭並顯示「-」）');
    const tbl = place(parent, frame('V', node.name || '表格'), 'fill'); tbl.clipsContent = true;
    const right = c => c.kind === 'number' || c.kind === 'profit';
    const headerVariant = (c) => {
      const exact = hset.children.find(v => v.name === '類別=' + (c.title || ''));
      if (exact) return { v: exact, override: false };
      const fb = right(c) ? HUB_HEADER_RIGHT_FALLBACK : HUB_HEADER_LEFT_FALLBACK;
      return { v: hset.children.find(v => v.name === '類別=' + fb), override: true };
    };
    const hr = place(tbl, frame('H', '表頭'), 'fill'); hr.clipsContent = true;
    const headCells = [];
    for (const c of cols) {
      const { v, override } = headerVariant(c); if (!v) { R.errors.push(where + '：report-column-header 沒有可用的 variant'); return; }
      const i = inst(v); hr.appendChild(i); i.layoutSizingHorizontal = 'HUG';
      if (override) {
        const t = i.findOne(n => n.type === 'TEXT'); if (t) await setNestedText(t, c.title || '');
        R.warnings.push('共用層代用：表頭「' + (c.title || '') + '」沒有專屬 variant，用「類別=' + (right(c) ? HUB_HEADER_RIGHT_FALLBACK : HUB_HEADER_LEFT_FALLBACK) + '」覆寫文字（' + where + '）');
      }
      headCells.push(i);
    }
    const cellFor = async (c, raw) => {
      const val = raw === undefined || raw === null || raw === '' ? '-' : (typeof raw === 'object' ? raw.text : raw);
      const pickV = (name) => cset.children.find(v => v.name === '類型=' + name);
      const missing = { createInstance: () => { throw new Error('report-identifier-and-value 沒有 variant'); } };
      const pick = (name) => { const v = pickV(name); if (!v) R.errors.push(where + '：report-identifier-and-value 沒有「類型=' + name + '」'); return v || missing; };
      let i;
      if (c.kind === 'number' || c.kind === 'profit') {
        const a = val === '-' ? null : splitAmount(val);
        if (!a) { i = inst(pick(c.kind === 'profit' ? '無盈虧' : '無數值')); return i; }
        if (c.kind === 'profit' && (a.sign === '+' || a.sign === '-')) {
          i = inst(pick(a.sign === '+' ? '盈虧-正' : '盈虧-負'));
          setProp(i, a.sign === '+' ? '正數' : '負數', a.int, true);
        } else {
          i = inst(pick('數值'));
          setProp(i, '數值', a.int, true);
        }
        setProp(i, 'Show 小數後四位', a.dec != null, true);
        if (a.dec != null) setProp(i, '數值2', a.dec, true);
        return i;
      }
      if (c.kind === 'datetime' && val !== '-') {
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(String(val));
        if (m) {
          i = inst(pick('時間'));
          [['年', m[1]], ['月', m[2]], ['日', m[3]], ['時', m[4] || '00'], ['分', m[5] || '00'], ['秒', m[6] || '00']].forEach(([k, v]) => setProp(i, k, v, true));
          return i;
        }
      }
      if (val === '-') return inst(pick('無名稱'));
      i = inst(pick('名稱')); setProp(i, '名稱', String(val), true);
      return i;
    };
    const bodyRows = [];
    if (node.loading && node.skeleton) {
      // v1.4.2：表頭照常，資料列換成指定的骨架元件（例：platform-overview-table-skeleton）
      await render(Object.assign({ width: 'fill' }, node.skeleton), tbl, where + '/skeleton');
    } else if (node.loading) {
      // 骨架：3 列，每格一條 base-100 圓角條，寬度隨欄位填滿
      for (let r = 0; r < 3; r++) {
        const row = place(tbl, frame('H', '骨架列', { pad: [12, 8, 12, 8], gap: 16 }), 'fill');
        for (const c of cols) { const bar = figma.createRectangle(); bar.name = 'skeleton'; bar.resize(60, 16); bar.cornerRadius = 4; bar.fills = [paint(V.skeleton)]; place(row, bar, 'fill'); }
      }
    } else {
      for (const [ri, row] of rows.entries()) {
        const rf = place(tbl, frame('H', '列'), 'fill'); rf.clipsContent = true;
        const cells = [];
        for (const c of cols) { const i = await cellFor(c, row[c.key]); if (!i) continue; rf.appendChild(i); i.layoutSizingHorizontal = 'HUG'; cells.push(i); R.counts.tableCells++; }
        bodyRows.push({ rf, cells }); R.counts.tableRows++;
      }
    }
    // 欄寬：先依內容量（HUG），再決定 FILL（PC／平板）或固定寬（手機）
    // 欄寬需求＝可見文字的實際字寬＋左右內距＋間距。儲存格裡的文字圖層常是固定寬（例：名稱 73），
    // 不能直接用儲存格 HUG 寬，所以用一個暫時文字量字寬（v1.4.3）。
    const measure = async (t) => {
      if (t.fontName === figma.mixed || t.textAutoResize === 'WIDTH_AND_HEIGHT') return t.width;
      try { await figma.loadFontAsync(t.fontName); const m = figma.createText(); m.fontName = t.fontName; m.fontSize = t.fontSize; if (t.letterSpacing !== figma.mixed) m.letterSpacing = t.letterSpacing; m.characters = t.characters; const w = m.width; m.remove(); return w; } catch (_) { return t.width; }
    };
    // 依 auto layout 結構遞迴計算：橫向＝內距＋子層合計＋間距；直向＝內距＋最寬子層；文字＝實際字寬
    const need = async (n) => {
      if (n.type === 'TEXT') return n.characters ? await measure(n) : 0;
      if (!n.children || !n.layoutMode || n.layoutMode === 'NONE') return n.width;
      const kids = n.children.filter(c => c.visible && c.layoutPositioning !== 'ABSOLUTE');
      const ws = []; for (const c of kids) ws.push(await need(c));
      const pad = (n.paddingLeft || 0) + (n.paddingRight || 0);
      return n.layoutMode === 'HORIZONTAL' ? pad + ws.reduce((a, b) => a + b, 0) + Math.max(0, kids.length - 1) * (n.itemSpacing || 0) : pad + Math.max(0, ...ws);
    };
    const natural = [];
    for (const [k] of cols.entries()) {
      let m = await need(headCells[k]);
      for (const r of bodyRows) if (r.cells[k]) m = Math.max(m, await need(r.cells[k]));
      natural.push(Math.max(node.minColWidth || 72, Math.ceil(m)));
    }
    const avail = tbl.width;
    const sum = natural.reduce((a, b) => a + b, 0);
    const setW = (i, w) => { i.resize(w, i.height); i.layoutSizingHorizontal = 'FIXED'; };
    if (D !== 'mobile' && sum <= avail) {
      headCells.forEach(i => { i.layoutSizingHorizontal = 'FILL'; });
      bodyRows.forEach(r => r.cells.forEach(i => { i.layoutSizingHorizontal = 'FILL'; }));
    } else {
      // 放得下時，多出的寬度只分給數值欄（依需求比例），文字欄維持需求寬（對照 MCP 版 72／104／76）
      const widths = natural.slice();
      if (sum < avail) {
        const grow = cols.map((c, k) => (right(c) ? k : -1)).filter(k => k >= 0);
        const idx = grow.length ? grow : cols.map((_, k) => k);
        const base = idx.reduce((a, k) => a + natural[k], 0);
        let extra = avail - sum;
        idx.forEach((k, j) => { const add = j === idx.length - 1 ? extra : Math.floor((avail - sum) * natural[k] / base); widths[k] += add; extra -= add; });
      }
      headCells.forEach((i, k) => setW(i, widths[k]));
      bodyRows.forEach(r => r.cells.forEach((i, k) => setW(i, widths[k])));
      if (sum > avail) {
        hr.layoutSizingHorizontal = 'HUG'; bodyRows.forEach(r => { r.rf.layoutSizingHorizontal = 'HUG'; });
        R.warnings.push(where + '：欄寬合計 ' + sum + 'px 超過可視寬度 ' + Math.round(avail) + 'px，表格區裁切成橫向捲動');
      } else { hr.layoutSizingHorizontal = 'HUG'; bodyRows.forEach(r => { r.rf.layoutSizingHorizontal = 'HUG'; }); }
    }
    headCells.forEach(i => { i.resize(i.width, 40); i.layoutSizingVertical = 'FIXED'; });
    if ((node.rows || []).length > pageSize) {
      await render({ type: 'pagination', summary: '顯示第 1－' + pageSize + ' 筆，共 ' + total + ' 筆', _inTable: true }, parent, where + '/pagination');
    }
  }

  async function renderTable(node, parent, where) {
    // v1.4.0：預設用 Hub 儲存格；欄位有 status／badge、或指定 source: 'datatable' 時才走舊的 DataTable（10px）
    const legacy = node.source === 'datatable' || (node.columns || []).some(c => c.kind === 'status' || c.kind === 'badge') || node.select || node.actions;
    if (!legacy) return renderHubTable(node, parent, where);
    R.warnings.push(where + '：表格含狀態／標籤欄、勾選或操作欄，仍使用 DataTable（10px）；表格字級規則要求 12px，請改用對應的 Hub 表格元件');
    for (const k of Object.keys(REG.table)) if (!T[k]) { R.errors.push('找不到表格元件：' + REG.table[k].name + '（請確認此檔案已啟用 Constructor X - Core Library）'); return; }
    const cols = node.columns || [];
    if (!cols.length) { R.errors.push(where + '：表格沒有 columns'); return; }
    cols.forEach((c, n) => { if (!KINDS.includes(c.kind)) R.errors.push(where + '.columns[' + n + ']：未知的 kind「' + c.kind + '」，可用：' + KINDS.join(', ')); });
    const rows = node.rows || [];
    if (!rows.length) R.warnings.push(where + '：表格沒有資料列（請另外提供空狀態畫面）');
    // Layout: [Scroll Area (clips overflowing columns)] [Action Column (sticky, always visible at the right)]
    const tbl = place(parent, frame('H', node.name || 'DataTable', { pad: [0, 16, 0, 16] }), 'fill');
    tbl.counterAxisAlignItems = 'MIN';
    const scroll = place(tbl, frame('V', 'Scroll Area'), 'fill');
    scroll.clipsContent = true;
    let actCol = null;
    if (node.actions) {
      actCol = frame('V', 'Action Column (sticky)');
      tbl.appendChild(actCol);
      actCol.effects = [{ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 0.08 }, offset: { x: -4, y: 0 }, radius: 8, spread: 0, visible: true, blendMode: 'NORMAL' }];
    }
    // Header row
    const hr = place(scroll, frame('H', 'Header Row'), 'fill');
    if (node.select) { const v = findVariant(T.checkbox, { Check: 'Unchecked', State: 'Default' }); if (v) hr.appendChild(inst(v)); }
    for (const c of cols) {
      const right = c.kind === 'number' || c.kind === 'profit';
      const v = findVariant(T.header, { Sort: c.sortable ? 'Sortable' : 'None', Align: right ? 'Right' : 'Left' }); if (!v) continue;
      const i = inst(v); place(hr, i, c.width || 'fill'); setProp(i, 'Label', c.title || '');
    }
    if (actCol) { const v = findVariant(T.header, { Sort: 'None', Align: 'Center' }); if (v) { const i = inst(v); place(actCol, i, 40); setProp(i, 'Label', '操作'); } }
    // Body rows
    for (const [ri, row] of rows.entries()) {
      const state = cap(row.state || 'default');
      if (!ROW_STATES.includes(state)) R.errors.push(where + '.rows[' + ri + ']：state 只能是 ' + ROW_STATES.join('/'));
      let st = ROW_STATES.includes(state) ? state : 'Default';
    if (st === 'Default' && node.striped !== false && ri % 2 === 1) st = 'Striped';
      const r = place(scroll, frame('H', 'Row ' + (ri + 1) + ' / ' + st), 'fill');
      R.counts.tableRows++;
      if (node.select) { const v = findVariant(T.checkbox, { Check: row.checked ? 'Checked' : 'Unchecked', State: st }); if (v) r.appendChild(inst(v)); }
      for (const c of cols) {
        let val = row[c.key];
        if (val === undefined || val === null || val === '') { R.warnings.push(where + '.rows[' + ri + ']：缺少「' + c.key + '」，以 - 顯示'); val = '-'; }
        const w = c.width || 'fill';
        let i = null;
        if (c.kind === 'status') {
          const tone = typeof val === 'object' ? cap(val.tone) : 'Neutral';
          if (!TONES.includes(tone)) R.errors.push(where + '.rows[' + ri + '].' + c.key + '：tone 只能是 ' + TONES.join('/'));
          const v = findVariant(T.status, { Tone: TONES.includes(tone) ? tone : 'Neutral', State: st }); if (!v) continue;
          i = inst(v); place(r, i, w); setProp(i, 'Value', typeof val === 'object' ? val.text : val);
        } else if (c.kind === 'badge' && val !== '-') {
          const v = findVariant(T.badge, { State: st }); if (!v) continue;
          i = inst(v); place(r, i, w);
          const b = i.findOne(n => n.type === 'INSTANCE' && n.name === 'Badge');
          const color = typeof val === 'object' ? val.color : null;
          if (color) {
            if (!REG.badges[color]) R.errors.push(where + '.rows[' + ri + '].' + c.key + '：badge color 只能是 ' + Object.keys(REG.badges).join(', '));
            else { const bc = await imp(REG.badges[color], 'Badge ' + color); if (bc && b) b.swapComponent(bc); }
          }
          if (b) await setNestedText(b, typeof val === 'object' ? val.text : val);
        } else {
          const s = String(typeof val === 'object' ? val.text : val);
          let type = { text: 'Text', number: 'Number', datetime: 'Datetime', badge: 'Text' }[c.kind];
          if (c.kind === 'profit') type = s === '-' ? 'Number' : (s.startsWith('-') ? 'Profit-' : 'Profit+');
          const v = findVariant(T.body, { Type: type, State: st }); if (!v) continue;
          i = inst(v); place(r, i, w); setProp(i, 'Value', s);
        }
        R.counts.tableCells++;
      }
      if (actCol) { const v = findVariant(T.action, { State: st }); if (v) actCol.appendChild(inst(v)); }
    }
    // Too wide for the visible area: rows keep their real width and the overflow is clipped
    // (flexible columns get a 120px minimum instead of being squashed). The action column stays visible.
    const minW = node.minColWidth || 120;   // 彈性欄最小寬度（欄數少的表格可在手機調小以免裁切）
    const need = cols.reduce((sum, c) => sum + (c.width || minW), 0) + (node.select ? 40 : 0);
    if (need > scroll.width) {
      const off = node.select ? 1 : 0;
      for (const row of scroll.children) {
        row.layoutSizingHorizontal = 'HUG';
        row.children.forEach((cell, idx) => { const c = cols[idx - off]; if (c && !c.width) { cell.resize(minW, cell.height); cell.layoutSizingHorizontal = 'FIXED'; } });
      }
      R.warnings.push(where + '：欄寬合計 ' + need + 'px 超過可視寬度 ' + Math.round(scroll.width) + 'px，超出部分裁切（操作欄固定在右側）');
    }
  }

  // Page lookup (menu tree)
  let current = null;
  if (spec.page) {
    const tree = (spec.shell && spec.shell.type === 'platform-backend') ? REG.platformNavTree : REG.navTree;
    for (const g of tree) for (const p of g.pages) if (p.id === spec.page) current = { group: g, page: p };
    if (!current) R.errors.push('未知的 page「' + spec.page + '」，可用：' + tree.map(g => g.pages.map(p => p.id).join(', ')).join(', '));
  }

  // v1.2.0：側欄改用 Core 具名選單元件（與交付稿相同），做法見 registry/v1.0/sidebar-navigation.md。
  async function selectChild(item, g, pg) {
    if (!g.child) return;
    const list = item.findOne(n => n.type === 'INSTANCE' && n.name === g.child);
    if (!list) { R.warnings.push('側欄：找不到「' + g.group + '」的子頁清單（' + g.child + '）'); return; }
    try { list.setProperties({ 'Property 1': pg.option || pg.label }); } catch (e) { R.errors.push('側欄：「' + g.group + '」沒有子頁「' + (pg.option || pg.label) + '」'); }
  }
  async function renderNamedSidebar(side, cur, shellType) {
    const S = REG.shells[shellType];
    if (shellType === 'system-backend') {
      const rootC = await imp(S.sideRoot, '側欄 navigate--開關--system-backend'); if (!rootC) return false;
      const root = inst(rootC); place(side, root, 'fill');
      if (cur && cur.group.variant) {
        const item = root.findAll(n => n.type === 'INSTANCE' && n.name === S.itemName).find(n => { const v = n.componentProperties['Property 1']; return v && v.value === cur.group.variant; });
        if (!item) { R.errors.push('側欄：找不到群組「' + cur.group.group + '」'); return true; }
        try { item.setProperties({ 'Property 1': cur.group.variant + ' - Select' }); } catch (e) { R.errors.push('側欄：群組「' + cur.group.group + '」無法展開'); return true; }
        await selectChild(item, cur.group, cur.page);
      }
      if (!cur) R.warnings.push('沒有指定 page，側邊選單全部收合');
      return true;
    }
    // platform-backend：框「navigate--平台後台」＝標題 Navigate ＋每個群組一個具名項目
    const sw = await imp(S.sideSwitch, '側欄 navigate--開關--merchant-backend');
    let set = null; try { set = await LIB.set(S.itemSet); } catch (e) { R.errors.push('無法匯入 navigate--list-item--merchant-backend（Library 未啟用或無權限）'); }
    if (!sw || !set) return false;
    const box = place(side, frame('V', 'navigate--平台後台', { gap: 4 }), 'fill');
    place(box, inst(sw), 'fill');
    for (const g of REG.platformNavTree.filter(x => x.menu !== false)) {
      const active = cur && cur.group === g;
      const v = set.children.find(c => c.name === 'Property 1=' + g.variant + (active ? ' - Select' : ''));
      if (!v) { R.errors.push('側欄：平台後台沒有群組「' + g.variant + '」'); continue; }
      const item = inst(v); place(box, item, 'fill');
      if (active) await selectChild(item, g, cur.page);
    }
    return true;
  }
  async function renderSidebarNav(side, cur) {
    const N = REG.nav;
    const pD = await imp(N.parentDefault, 'nav 父級'), pS = await imp(N.parentSelect, 'nav 父級選取');
    const cD = await imp(N.childDefault, 'nav 子級'), cS = await imp(N.childSelect, 'nav 子級選取');
    if (!pD || !pS || !cD || !cS) return;
    const nav = place(side, frame('V', 'Navigate'), 'fill');
    // Head: "Navigate" + collapse arrow
    const head = place(nav, frame('H', 'Head', { pad: 12, align: 'CENTER' }), 'fill');
    const hs = await LIB.st(N.headStyle).catch(() => null);
    await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
    const ht = figma.createText(); ht.fontName = { family: 'Inter', style: 'Bold' };
    if (hs) await ht.setTextStyleIdAsync(hs.id); else ht.fontSize = 12;
    ht.characters = 'Navigate'; ht.fills = [paint(await LIB.v(N.headColor))];
    place(head, ht, 'fill');
    const ha = await imp(N.headIcon, 'arrow_up'); if (ha) head.appendChild(inst(ha));
    // Items
    const list = place(nav, frame('V', 'Items', { gap: 4 }), 'fill');
    for (const g of REG.navTree.filter(x => x.menu !== false)) {
      const active = cur && cur.group === g;
      const ic = await imp(g.icon, 'icon ' + g.group);
      const wrap = active ? place(list, frame('V', g.group, { gap: 4 }), 'fill') : list;
      const p = inst(active ? pS : pD); place(wrap, p, 'fill');
      setProp(p, '標題', g.group); setProp(p, 'Show Right', true, true);
      if (ic) setProp(p, '標題Icon', ic.id, true);
      if (active) {
        const kids = place(wrap, frame('V', g.group + ' / pages', { gap: 4 }), 'fill');
        for (const pg of g.pages) { const c = inst(pg === cur.page ? cS : cD); place(kids, c, 'fill'); setProp(c, '子標題', pg.label); }
      }
    }
    if (!cur) R.warnings.push('沒有指定 page，側邊選單全部收合');
  }

  // Auto breadcrumb / card title from the menu tree
  const kids = (spec.children || []).slice().filter(n => !(D === 'mobile' && n.type === 'breadcrumb'));
  if (current) {
    // 有分頁籤時，麵包屑最後一層是目前的分頁籤（例：事件設置 > 事件管理列表 > 已上架事件）
    const findTabs = (n) => n && (n.type === 'tabs' ? n : (n.children || []).map(findTabs).find(Boolean));
    const tabs = (spec.children || []).map(findTabs).find(Boolean);
    const crumbs = [current.group.crumb || current.group.group, current.page.label];
    if (tabs && (tabs.items || []).length) { const it = tabs.items[tabs.selected || 0]; if (it) crumbs.push(typeof it === 'string' ? it : it.label); }
    if (D !== 'mobile' && !kids.some(n => n.type === 'breadcrumb')) kids.unshift({ type: 'breadcrumb', items: crumbs });
    for (const n of kids) if (n.type === 'card' && !n.title) n.title = current.page.label;
  }

  // ---------- Dialog (overlay + centered dialog on top of the screen) ----------
  const DLG_TONES = ['default', 'active', 'warning'];
  // 彈窗擺法（SPEC §4）：水平置中；垂直置中於 min(畫面高, 1000)（Mobile 800）；彈窗比畫面高時畫面改固定高（彈窗高＋80）
  function centerDialog(root, box) {
    if (box.height > root.height) {   // v1.4.10：只有彈窗比畫面高時才加高（原本 +80 的判斷讓 652 高的彈窗把 700 的平板畫面撐成 732）
      root.primaryAxisSizingMode = 'FIXED'; root.resize(root.width, box.height + 80);
      const ov = root.findChild(n => n.name === 'overlay'); if (ov) ov.resize(root.width, root.height);
    }
    const frameH = Math.min(root.height, D === 'mobile' ? 800 : 1000);
    box.x = Math.round((root.width - box.width) / 2); box.y = Math.max(0, Math.round((frameH - box.height) / 2));
    box.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
  }
  async function addDialog(root, dl, where) {
    const K = REG.dialog;
    const setCache = {};
    const impSet = async (key, what) => {
      if (setCache[key]) return setCache[key];
      try { setCache[key] = await LIB.set(key); return setCache[key]; }
      catch (e) { R.errors.push('無法匯入 ' + what + '（Library 未啟用或無權限）'); return null; }
    };
    const variant = (set, props) => set && set.children.find(ch => Object.entries(props).every(([k, v]) => ch.name.split(',').map(x => x.trim()).includes(k + '=' + v)));
    const W = D === 'mobile' ? 320 : 344;

    // Overlay (black 30%) covering the whole screen
    const ov = figma.createRectangle(); ov.name = 'overlay';
    root.appendChild(ov); ov.layoutPositioning = 'ABSOLUTE';
    ov.resize(root.width, root.height); ov.x = 0; ov.y = 0;
    ov.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
    try { ov.fills = [paint(await LIB.v(K.overlay))]; }
    catch (e) { ov.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0.3 }]; }

    // v1.4.0：dialog.node＝現成的彈窗元件（例：系統角色權限概況（候選）），直接放上去置中
    if (dl.node) {
      const before = root.children.length;
      await render(dl.node, root, where + '.node');
      const added = root.children.slice(before);
      const hv = dl.node.height && (typeof dl.node.height === 'object' ? dl.node.height[D] : dl.node.height);
      for (const n of added) {
        n.layoutPositioning = 'ABSOLUTE';
        // v1.4.8：彈窗內容很長時（例：權限概況），依畫面固定高度，內部捲動
        if (typeof hv === 'number') { try { n.resize(n.width, hv); n.layoutSizingVertical = 'FIXED'; } catch (_) {} }
        centerDialog(root, n);
      }
      return;
    }

    // Dialog shell
    const box = frame('V', '彈窗-' + (dl.title || 'Dialog'), { fill: 'bg', radius: 6 });
    root.appendChild(box); box.layoutPositioning = 'ABSOLUTE';
    box.resize(W, 100); box.primaryAxisSizingMode = 'AUTO'; box.counterAxisSizingMode = 'FIXED';
    try {
      const sv = await LIB.v(K.shadow);
      box.effects = [figma.variables.setBoundVariableForEffect({ type: 'DROP_SHADOW', color: { r: 0.376, g: 0.42, b: 0.5, a: 0.05 }, offset: { x: 0, y: 16 }, radius: 24, spread: 0, visible: true, blendMode: 'NORMAL' }, 'color', sv)];
    } catch (e) { }

    const hc = await imp(K.head, 'head--dialog');
    if (hc) {
      const h = inst(hc); place(box, h, 'fill');
      const tc = h.findOne(n => n.type === 'INSTANCE' && n.name === 'text cell--dialog');
      if (tc) setProp(tc, 'title', dl.title || '');
    }
    const content = place(box, frame('V', 'Content', { pad: 12, gap: 12, align: 'CENTER' }), 'fill');

    for (const [bi, b] of (dl.content || []).entries()) {
      const w2 = where + '.content[' + bi + ']/' + (b.type || '?');
      switch (b.type) {
        case 'hint': {           // 提示說明（驚嘆號＋文字）
          const set = await impSet(K.hintSet, 'alert-title--dialog'); const v = variant(set, { 'Property 1': 'Default' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'Text', b.text || ''); }
          break;
        }
        case 'field': {          // 欄位：名稱（左）＋值（右）
          const set = await impSet(K.fieldSet, 'content--dialog'); const v = variant(set, { 'Property 1': 'Default' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'item', b.label || ''); setProp(i, 'status', b.value == null ? '-' : String(b.value)); }
          break;
        }
        case 'title': {          // 區塊小標題（例：事件名稱）
          const set = await impSet(K.fieldSet, 'content--dialog'); const v = variant(set, { 'Property 1': 'title' });
          if (v) { const i = inst(v); place(content, i, 'fill'); setProp(i, 'item', b.text || ''); }
          break;
        }
        case 'options': {        // 選項清單（單選：selected 顯示勾選；danger 顯示紅字）
          const c = await imp(K.item, 'Item--dialog'); if (!c) break;
          let red = null;
          for (const [oi, o] of (b.items || []).entries()) {
            const it = typeof o === 'string' ? { label: o } : o;
            const i = inst(c); place(content, i, 'fill');
            setProp(i, 'item', it.label || '');
            setProp(i, 'Show Right Icon', b.selected === oi, true);
            if (it.danger) {
              if (!red) red = await LIB.v(K.danger);
              const t = i.findOne(n => n.type === 'TEXT'); if (t) t.fills = [paint(red)];
            }
          }
          break;
        }
        case 'radio': {          // 單選按鈕組
          const set = await impSet(K.radioSet, 'radio--dialog');
          for (const [oi, o] of (b.items || []).entries()) {
            const v = variant(set, { item: b.selected === oi ? 'on' : 'off' }); if (!v) continue;
            const i = inst(v); place(content, i, 'fill'); setProp(i, 'Text', String(o));
          }
          break;
        }
        case 'checkboxes': {     // 複選清單（有 label 時用有底色的群組樣式；最多 3 項，超過顯示捲軸）
          const set = await impSet(K.groupSet, 'item--group');
          const v = variant(set, { 'Property 1': b.label ? 'language' : 'merchant' }); if (!v) break;
          const i = inst(v); place(content, i, 'fill');
          if (b.label) { const t = i.findChild(n => n.type === 'TEXT'); if (t) await setNestedText(t, b.label); }
          const boxes = i.children.filter(n => n.type === 'INSTANCE' && n.name === 'item--checkbox--dialog');
          const items = b.items || [];
          boxes.forEach((bx, n) => { if (n < items.length) setProp(bx, 'item', String(items[n])); else bx.visible = false; });
          if (items.length > boxes.length) R.warnings.push(w2 + '：複選清單最多顯示 ' + boxes.length + ' 項（其餘以捲軸表示）');
          const sc = i.findChild(n => n.name === 'Scroll'); if (sc) sc.visible = items.length > boxes.length;
          break;
        }
        case 'input': {          // 輸入框（Core Input + Select；label 選填）
          const c = await imp(REG.comps.search, 'Input + Select'); if (!c) break;
          const i = inst(c); place(content, i, 'fill');
          for (const k of ['Show Required', 'Show Add Text Top', 'Show Add Text Bottom', 'Show Left Icon', 'Show Right Icon', 'Show Top Icon']) setProp(i, k, false, true);
          setProp(i, 'Show Top', !!b.label, true); if (b.label) setProp(i, 'Label Text', b.label);
          setProp(i, 'Text', b.value || b.placeholder || '');
          break;
        }
        case 'outcome': {        // 結果圖示＋訊息（成功／失敗）
          const set = await impSet(K.outcomeSet, 'outcome--dialog');
          const v = variant(set, { 'Property 1': b.result });
          if (!v) { R.errors.push(w2 + '：outcome 沒有「' + b.result + '」，可用：' + (set ? set.children.map(c => c.name.replace('Property 1=', '')).join('、') : '')); break; }
          place(content, inst(v));
          break;
        }
        case 'details': {        // v1.5.5：詳細資訊（Hub detail-info-row：有外框與分隔線，同帳號詳細資訊）
          const set = await impSet(K.detailRowSet, 'detail-info-row（Hub）'); if (!set) break;
          const items = b.items || [];
          if (!items.length) { R.errors.push(w2 + '：details 需要 items'); break; }
          const grp = place(content, frame('V', '詳細資訊', { gap: 0 }), 'fill');
          const KIND = { text: { '類型': '文字' }, number: { '類型': '數值' }, datetime: { '類型': '時間' }, 'profit+': { '類型': '盈虧-正' }, 'profit-': { '類型': '盈虧-負' }, yes: { '類型': 'Yes' }, no: { '類型': 'No' }, enabled: { '類型': '帳號狀態', '狀態': '已啟用' }, disabled: { '類型': '帳號狀態', '狀態': '已停用' } };
          for (const [ii, it] of items.entries()) {
            const pos = items.length === 1 ? '中' : ii === 0 ? '上' : ii === items.length - 1 ? '下' : '中';
            const v = variant(set, { '位置': pos }); if (!v) { R.errors.push(w2 + '：detail-info-row 沒有 位置=' + pos); break; }
            const r = inst(v); place(grp, r, 'fill'); R.counts.hub++;
            const lt = r.findOne(n => n.type === 'TEXT' && n.name === '標題') || r.findOne(n => n.type === 'TEXT');
            if (lt) await setNestedText(lt, it.label || '');
            const ci = r.findOne(n => n.type === 'INSTANCE' && /detail-info-content/.test(n.name));
            if (!ci) continue;
            const kind = it.kind || 'text';
            if (!KIND[kind]) R.errors.push(w2 + '.items[' + ii + ']：kind「' + kind + '」不存在，可用：' + Object.keys(KIND).join(', '));
            else if (kind !== 'text') { try { ci.setProperties(KIND[kind]); } catch (e) { R.warnings.push(w2 + '.items[' + ii + ']：無法切換成 ' + JSON.stringify(KIND[kind])); } }
            const val = it.value == null || it.value === '' ? '-' : String(it.value);
            const vis = (n) => { let q = n; while (q && q !== ci) { if (q.visible === false) return false; q = q.parent; } return true; };
            const texts = ci.findAll(n => n.type === 'TEXT').filter(vis);
            const setT = async (t, v) => { await loadTextFonts(t); t.characters = v; };
            if (/^(enabled|disabled|yes|no)$/.test(kind)) { /* variant 自帶文字 */ }
            else if (kind === 'datetime') {
              // v1.5.6：時間類型拆成 YYYY - MM - DD 00 : 00 : 00 多個圖層
              const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(val);
              if (!m) { R.warnings.push(w2 + '.items[' + ii + ']：時間格式要 YYYY-MM-DD HH:mm:ss，收到「' + val + '」'); if (texts[0]) await setT(texts[0], val); }
              else {
                const parts = [m[4] || '00', m[5] || '00', m[6] || '00']; let pi = 0;
                for (const t of texts) {
                  if (t.name === 'YYYY') await setT(t, m[1]); else if (t.name === 'MM') await setT(t, m[2]); else if (t.name === 'DD') await setT(t, m[3]);
                  else if (t.name === '00' && pi < 3) await setT(t, parts[pi++]);
                }
              }
            } else if (/^(number|profit\+|profit-)$/.test(kind)) {
              // 數值類型：數值（整數）＋「.」＋數值2（小數）；沒有小數就隱藏小數點與小數
              const mm = /^[+-]?([\d,]+)(?:\.(\d+))?$/.exec(val.trim());
              const ti = texts.find(t => t.name === '數值'), td = texts.find(t => t.name === '數值2'), dot = texts.find(t => t.name === '.');
              if (!mm || !ti) { if (ti || texts[0]) await setT(ti || texts[0], val); }
              else { await setT(ti, mm[1]); if (mm[2] && td) await setT(td, mm[2]); else { if (td) td.visible = false; if (dot) dot.visible = false; } }
            } else { const vt = texts[0]; if (vt) await setT(vt, val); }
          }
          break;
        }
        case 'text': { await text(content, b.text || '', 'caption', 'fill'); break; }
        default: R.errors.push(w2 + '：未知的彈窗內容類型，可用：hint, title, field, details, options, radio, checkboxes, input, outcome, text');
      }
    }

    // Buttons: PC/Tablet hug & centered, Mobile split full width
    const btns = dl.buttons == null ? [{ label: '取消' }, { label: '確認', tone: 'active' }] : dl.buttons;
    if (btns.length) {
      const set = await impSet(K.buttonSet, 'secondary button--dialog');
      const g = place(content, frame('H', 'button--group', { align: 'CENTER' }), 'fill');
      g.itemSpacing = 10; g.primaryAxisAlignItems = 'CENTER';
      for (const bt of btns.slice(0, 2)) {
        const tone = bt.tone || 'default';
        if (!DLG_TONES.includes(tone)) R.errors.push(where + '.buttons：tone「' + tone + '」不存在，可用：default, active, warning');
        const v = variant(set, { type: DLG_TONES.includes(tone) ? tone : 'default', status: bt.disabled ? 'disable' : 'default' }); if (!v) continue;
        const i = inst(v); setProp(i, 'text', bt.label || '');
        if (D === 'mobile') { i.maxWidth = null; place(g, i, 'fill'); } else g.appendChild(i);   // 元件預設 maxWidth 72
      }
    }

    centerDialog(root, box);
  }

  // Dialog on top of an existing screen (selection): clone it, then add the dialog
  // v1.4.0：從模板生成的 ops 會借用這裡的 render（insert／nav／dialog），在既有畫面上局部修改
  if (spec._edit) return applyEdit(spec._edit);
  async function applyEdit(E) {
    if (E.kind === 'insert') {
      const P = E.parent; const before = P.children.length;
      await render(E.node, P, 'insert');
      const added = P.children.slice(before);
      if (E.index != null) added.forEach((n, k) => P.insertChild(E.index + k, n));
      return added;
    }
    if (E.kind === 'dialog') { await addDialog(E.root, E.dialog, 'dialog'); return E.root; }
    if (E.kind === 'nav') {
      const root = E.root;
      if (!current) return null;
      // 側欄：保留使用者資訊卡，其餘選單重建
      const side = root.findOne(n => n.type === 'FRAME' && n.name === 'Sidebar');
      if (side) {
        // 保留原本選單項目的尺寸設定（手做稿多為 HUG），重建後套回同名項目
        const keepSz = {}; for (const ch of side.children) if (!/user-information/.test(ch.name)) keepSz[ch.name] = [ch.layoutSizingHorizontal, ch.layoutSizingVertical];
        for (const ch of side.children.slice()) if (!/user-information/.test(ch.name)) ch.remove();
        E._keepSz = keepSz;
        if (!(await renderNamedSidebar(side, current, (spec.shell || {}).type || E.shellType))) await renderSidebarNav(side, current);
        for (const ch of side.children) { const k = E._keepSz[ch.name]; if (k) { try { ch.layoutSizingHorizontal = k[0]; ch.layoutSizingVertical = k[1]; } catch (_) {} } }
      } else if (D === 'pc') R.warnings.push('nav：畫面裡找不到名稱為「Sidebar」的側欄框，側欄未更新');
      // 麵包屑：換成新的（Mobile 沒有）
      const old = root.findOne(n => n.type === 'INSTANCE' && /^Breadcrumb/.test(n.name));
      if (old && D !== 'mobile') {
        const P = old.parent, idx = P.children.indexOf(old);
        const before = P.children.length;
        await render({ type: 'breadcrumb', items: [current.group.crumb || current.group.group, current.page.label] }, P, 'nav');
        const nb = P.children.slice(before)[0];
        if (nb) { P.insertChild(idx, nb); if (old.layoutPositioning === 'ABSOLUTE') { nb.layoutPositioning = 'ABSOLUTE'; nb.x = old.x; nb.y = old.y; } old.remove(); }
      }
      return root;
    }
    return null;
  }

  if (spec._base) {
    const root = spec._base.clone(); page.appendChild(root);
    root.name = spec.name || (spec._base.name + ' — 彈窗-' + ((spec.dialog && spec.dialog.title) || ''));
    R.frameIds.push(root.id); if (!R.frameId) R.frameId = root.id;
    await addDialog(root, spec.dialog, 'dialog');
    // Copies go in a row below the selected screens, each under its original
    root.x = spec._base.x; root.y = spec._rowY;
    const hit = () => page.children.find(n => n !== root && n.x < root.x + root.width && n.x + n.width > root.x && n.y < root.y + root.height && n.y + n.height > root.y);
    for (let g = 0, o; (o = hit()) && g < 100; g++) root.y = o.y + o.height + 100;
    return root;
  }

  // Root
  const shell = spec.shell || {};
  const width = D === 'pc' ? (shell.width || 1600) : DEVICES[D].width;
  const root = frame('V', spec.name || 'Screen', { fill: 'page' });
  page.appendChild(root);
  await applyModes(root);
  root.resize(width, 100); root.primaryAxisSizingMode = 'AUTO'; root.counterAxisSizingMode = 'FIXED';
  const anchor = anchorNode;
  let right = 0; for (const n of page.children) if (n !== root) right = Math.max(right, n.x + n.width);
  root.x = right ? right + 200 : 0; root.y = 0;
  R.frameIds.push(root.id); if (!R.frameId) R.frameId = root.id;

  let main = root, bodyRow = null;
  const SHELL = REG.shells[shell.type];
  if (SHELL) {
    const nav = await imp(REG.comps.navigate, 'navigate');
    if (nav) { const i = inst(nav); place(root, i, 'fill'); setProp(i, 'title', shell.appTitle || SHELL.appTitle); }
    if (D !== 'pc') {
      // Tablet/Mobile: no sidebar (menu lives behind the ☰ in the top bar)
      main = place(root, frame('V', 'Content', D === 'mobile' ? { pad: [16, 20, 16, 20], gap: 16 } : { pad: 32, gap: 8 }), 'fill');
    } else {
    const body = place(root, frame('H', 'Body'), 'fill'); bodyRow = body;
    const side = place(body, frame('V', 'Sidebar', { pad: 16, gap: 8, border: 'r' }), 300, 'fill');
    const ui = await imp(REG.comps.userInfo, 'user-information');
    if (ui) {
      const i = inst(ui); place(side, i, 'fill'); const u = Object.assign({}, SHELL.user, shell.user || {});
      // Core 已發布的版本沒有文字屬性：改寫內層文字（name／mail／帳號類別 佔位字一律換成範例資料）
      const map = { name: u.name, mail: u.mail, '帳號類別': u.role };
      const hasProps = Object.keys(i.componentProperties).some(k => /^(name|mail|帳號類別)#/.test(k));
      if (hasProps) { setProp(i, 'name', u.name, true); setProp(i, 'mail', u.mail, true); setProp(i, '帳號類別', u.role, true); }
      else for (const t of i.findAll(n => n.type === 'TEXT' && map[n.characters] !== undefined)) { try { await figma.loadFontAsync(t.fontName); t.characters = map[t.characters]; } catch (e) { R.warnings.push('使用者資訊卡文字無法改寫：' + t.characters); } }
    }
    if (!(await renderNamedSidebar(side, current, shell.type))) await renderSidebarNav(side, current);
    main = place(body, frame('V', 'Content', { pad: 32, gap: 8 }), 'fill');
    }
  } else if (shell.type) {
    R.errors.push('未知的 shell「' + shell.type + '」，可用：system-backend、platform-backend');
  }

  for (const [i, ch] of kids.entries()) { PROGRESS(DEVICES[D].label + '：' + ch.type); await render(ch, main, 'children[' + i + ']'); }

  if (SHELL) {
    const ft = await imp(D === 'mobile' ? REG.comps.footerMobile : REG.comps.footer, D === 'mobile' ? 'Footer--mobile' : 'Footer--pc');
    if (ft) { const i = inst(ft); place(root, i, 'fill'); i.fills = [paint(V.bg)]; setProp(i, 'content', shell.footer || '© 2025 XXX Ltd.', true); }
  }
  // Desktop screens share one height (default 900): the last card stretches so pagination sits at the bottom.
  const targetH = shell.height || (SHELL ? 900 : null);
  if (targetH && SHELL) {
    if (root.height <= targetH) {
      root.primaryAxisSizingMode = 'FIXED'; root.resize(root.width, targetH);
      if (bodyRow) bodyRow.layoutSizingVertical = 'FILL';
      main.layoutSizingVertical = 'FILL';
      const cards = main.children.filter(n => n.type === 'FRAME' && n.name === 'Card');
      const card = cards[cards.length - 1];
      if (card) {
        card.layoutSizingVertical = 'FILL';
        const cb = card.findChild(n => n.name === 'Card Body');
        if (cb) { cb.layoutSizingVertical = 'FILL'; for (const ch of cb.children) if (ch.type === 'FRAME' && cb.layoutMode === 'HORIZONTAL') ch.layoutSizingVertical = 'FILL'; }
      }
    } else R.warnings.push('畫面內容高度 ' + Math.round(root.height) + 'px 超過 ' + targetH + 'px，保留內容實際高度');
  }
  if (spec.dialog) await addDialog(root, spec.dialog, 'dialog');
  // Place next to the anchor (100px gap, top-aligned); move down until nothing overlaps.
  if (anchor) {
    root.x = anchor.x + anchor.width + 100; root.y = anchor.y;
    const hit = () => page.children.find(n => n !== root && n.x < root.x + root.width && n.x + n.width > root.x && n.y < root.y + root.height && n.y + n.height > root.y);
    for (let g = 0, o; (o = hit()) && g < 100; g++) root.y = o.y + o.height + 100;
  }
  return root;
}

// Build one screen spec for one or more devices, placed side by side (PC → Tablet → Mobile).
async function buildScreen(spec, targetPage) {
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [] };
  const page = targetPage || figma.currentPage;
  const devices = spec.devices && spec.devices.length ? spec.devices : ['pc'];
  for (const d of devices) if (!DEVICES[d]) R.errors.push('未知的 device「' + d + '」，可用：pc, tablet, mobile');
  const list = devices.filter(d => DEVICES[d]);
  // Anchor for the first screen: top-level node of the current selection
  let anchor = (() => {
    const sel = page.selection && page.selection[0];
    if (!sel) return null;
    let n = sel; while (n.parent && n.parent.type !== 'PAGE') n = n.parent;
    return n.parent && n.parent.type === 'PAGE' ? n : null;
  })();
  // Dialog-only JSON (no children): put the dialog over each selected screen (copies, originals untouched)
  if (spec.dialog && !(spec.children && spec.children.length)) {
    const tops = [];
    for (const sel of page.selection) { let n = sel; while (n.parent && n.parent.type !== 'PAGE') n = n.parent; if (n.type === 'FRAME' && !tops.includes(n)) tops.push(n); }
    if (!tops.length) { R.errors.push('只有 dialog 的 JSON 需要先選取要疊加彈窗的畫面（可多選 PC／Tablet／Mobile）'); return R; }
    const rowY = Math.max(...tops.map(t => t.y + t.height)) + 200;
    PROGRESS('載入彈窗元件…');
    for (const base of tops) {
      const d = base.width <= 400 ? 'mobile' : base.width <= 1000 ? 'tablet' : 'pc';
      await buildOne(Object.assign({}, spec, { _base: base, _rowY: rowY, name: spec.name ? spec.name + ' — ' + DEVICES[d].label : null }), page, d, null, R);
    }
    return R;
  }
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  for (const d of list) {
    PROGRESS(DEVICES[d].label + '：建立中');
    const s = Object.assign({}, spec, { name: (spec.name || 'Screen') + (list.length > 1 ? ' — ' + DEVICES[d].label : '') });
    const before = R.warnings.length;
    const root = await buildOne(s, page, d, anchor, R);
    // De-duplicate identical warnings produced by every device
    const seen = new Set(R.warnings.slice(0, before));
    R.warnings = R.warnings.slice(0, before).concat(R.warnings.slice(before).filter(w => !seen.has(w) && (seen.add(w), true)));
    anchor = root;
  }
  return R;
}

// ===== v1.4.0：多狀態 × 多裝置 × Light／Dark，依畫布排版指南排成整組 Section =====
// canvas-layout-guidelines：裝置 Section 內距 100、Light--PC → Tablet → Mobile 間距 36、Light 與 Dark 之間 128；
// Section 內每張畫面上方是情境標籤（92 高、Semi Bold 18、base-800），畫面之間 36、超過欄數自動換行。
const BATCH_COLS = { pc: 2, tablet: 4, mobile: 7 };
function todayStamp() { const d = new Date(); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0'); }
function pageLabelOf(spec) {
  const tree = (spec.shell && spec.shell.type === 'platform-backend') ? REG.platformNavTree : REG.navTree;
  for (const g of tree) for (const p of g.pages) if (p.id === spec.page) return p.label;
  return spec.page || '';
}
function stateLabelOf(spec, d) {
  if (spec.labelShort && spec.labelShort[d]) return spec.labelShort[d];
  if (spec.label) return spec.label;
  const parts = String(spec.name || '').split(/\s+—\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : (spec.name || '畫面');
}
async function setColorMode(node, mode, R) {
  try {
    const v = await LIB.v(REG.colorMode.varKey);
    const col = await figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId);
    node.setExplicitVariableModeForCollection(col, mode === 'dark' ? REG.colorMode.dark : REG.colorMode.light);
  } catch (e) { R.errors.push('無法套用 Color Mode「' + mode + '」（請確認 Core 變數可用）'); }
}
async function darkenOverlays(root, R) {
  const ovs = root.findAll(n => n.type === 'RECTANGLE' && n.name === 'overlay');
  if (!ovs.length) return;
  try {
    const v = await LIB.v(REG.dialog.overlayDark);
    for (const o of ovs) o.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)];
  } catch (e) { R.errors.push('無法匯入 Black/black-alpha-60（Dark 遮罩）'); }
}
async function labelFrame(text, width) {
  await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
  const f = figma.createFrame(); f.name = '說明標籤'; f.layoutMode = 'HORIZONTAL'; f.fills = [];
  f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(width, 92);
  f.primaryAxisAlignItems = 'CENTER'; f.counterAxisAlignItems = 'CENTER';
  const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; t.characters = text;
  try { const v = await LIB.v(REG.vars.title); t.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; } catch (_) {}
  f.appendChild(t);
  return f;
}
function wrapperFor(name) {
  const w = figma.createFrame(); w.name = name; w.layoutMode = 'VERTICAL'; w.fills = [];
  w.primaryAxisSizingMode = 'AUTO'; w.counterAxisSizingMode = 'AUTO'; w.itemSpacing = 0; w.clipsContent = false;
  return w;
}

// v1.4.0：Dark 複本。darkModes（{ collectionId: modeId }，交付稿模式從檔案既有的 Dark Section 讀）優先，否則用 Core Color Mode＝Dark
async function makeDarkCopies(page, built, R, darkModes) {
  const out = { pc: [], tablet: [], mobile: [] };
  for (const d of Object.keys(built)) for (const wrap of built[d]) {
    const dup = wrap.clone(); page.appendChild(dup);
    const scr = dup.children[dup.children.length - 1];
    if (!/ — Dark$/.test(scr.name)) scr.name = scr.name + ' — Dark';
    if (darkModes && Object.keys(darkModes).length) {
      for (const [cid, mid] of Object.entries(darkModes)) {
        try { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) scr.setExplicitVariableModeForCollection(col, mid); } catch (e) { R.errors.push('無法套用 Dark 變數模式（collection ' + cid + '）'); }
      }
    } else await setColorMode(scr, 'dark', R);
    await darkenOverlays(scr, R);
    out[d].push(dup);
  }
  return out;
}
// v1.5.11：Dark--<裝置> Section 本身也切 Dark 變數模式（QA mode-name 檢查 Section 與上層；只設在畫面框上會被判錯）
async function markDarkSections(hm, R, darkModes) {
  for (const sec of hm.children) {
    if (sec.type !== 'SECTION' || !/^Dark--/.test(sec.name)) continue;
    if (darkModes && Object.keys(darkModes).length) {
      for (const [cid, mid] of Object.entries(darkModes)) {
        try { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) sec.setExplicitVariableModeForCollection(col, mid); } catch (e) { R.errors.push('無法在「' + sec.name + '」套用 Dark 變數模式'); }
      }
    } else await setColorMode(sec, 'dark', R);
  }
}
// v1.4.0：依畫布排版指南把「說明標籤＋畫面」包裝框排成 HM Section（§6、§7、§11）
function layoutHM(page, hmName, built, darkBuilt, R, place) {
  const hm = figma.createSection(); hm.name = hmName; page.appendChild(hm);
  const rows = [['Light', built]].concat(darkBuilt ? [['Dark', darkBuilt]] : []);
  let y = 100, right = 0;
  const xByDevice = {};
  for (const [theme, set] of rows) {
    let x = 100, rowH = 0;
    for (const d of ['pc', 'tablet', 'mobile']) {
      const items = set[d]; if (!items.length) continue;
      if (xByDevice[d] !== undefined) x = Math.max(x, xByDevice[d]);
      const sec = figma.createSection(); sec.name = theme + '--' + DEVICES[d].label; hm.appendChild(sec);
      // 換行容器：先固定寬度（欄數 × 畫面寬）再開 WRAP，最後放入畫面，高度跟著內容
      const cols = Math.min(items.length, BATCH_COLS[d]);
      const w = Math.max(...items.map(it => it.width));
      const box = figma.createFrame(); box.name = DEVICES[d].label; box.fills = []; box.clipsContent = false;
      box.layoutMode = 'HORIZONTAL'; box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'AUTO';
      box.resize(cols * w + (cols - 1) * 36, 100);
      box.layoutWrap = 'WRAP'; box.itemSpacing = 36; box.counterAxisSpacing = 36;
      sec.appendChild(box); box.x = 100; box.y = 100;
      for (const it of items) box.appendChild(it);
      sec.resizeWithoutConstraints(box.width + 200, box.height + 200);
      sec.x = x; sec.y = y;
      xByDevice[d] = x;
      x = sec.x + sec.width + 36; rowH = Math.max(rowH, sec.height); right = Math.max(right, sec.x + sec.width);
      R.frameIds.push(sec.id);
    }
    y += rowH + 128;
  }
  hm.resizeWithoutConstraints(right + 100, y - 128 + 100);
  if (place !== false) {
    // 放在頁面現有內容右邊（獨立群組間距 256），頂端對齊最上方的內容
    let pageRight = 0, pageTop = null;
    for (const n of page.children) if (n !== hm) { pageRight = Math.max(pageRight, n.x + n.width); pageTop = pageTop === null ? n.y : Math.min(pageTop, n.y); }
    hm.x = pageRight ? pageRight + 256 : 0; hm.y = pageTop || 0;
  }
  R.hmId = hm.id; R.frameId = hm.id; R.frameIds.unshift(hm.id);
  return hm;
}

async function buildBatch(specs, targetPage, opts) {
  opts = opts || {};
  HUB_INDEX_CACHE = null;
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null };
  const first = specs[0] || {};
  const themes = (first.themes && first.themes.length ? first.themes : (opts.dark ? ['light', 'dark'] : ['light'])).filter(t => t === 'light' || t === 'dark');
  if (!themes.includes('light')) themes.unshift('light');
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  // 1) Light：每個狀態、每個裝置各一張
  const built = { pc: [], tablet: [], mobile: [] };
  for (const [n, spec] of specs.entries()) {
    const devices = (spec.devices && spec.devices.length ? spec.devices : ['pc']).filter(d => DEVICES[d]);
    for (const d of devices) {
      PROGRESS('［' + (n + 1) + '/' + specs.length + '］' + DEVICES[d].label + '：' + stateLabelOf(spec, d));
      const tag = specs.length > 1 ? '［' + (spec.name || ('#' + (n + 1))) + '］' : '';
      const sub = { errors: [], warnings: [], counts: R.counts, frameId: null, frameIds: [] };
      const root = await buildOne(Object.assign({}, spec, { name: (spec.name || 'Screen') + ' — ' + DEVICES[d].label }), page, d, null, sub);
      R.errors.push(...sub.errors.map(x => tag + x));
      for (const w of sub.warnings.map(x => tag + x)) if (!R.warnings.includes(w)) R.warnings.push(w);
      const wrap = wrapperFor(stateLabelOf(spec, d)); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(stateLabelOf(spec, d), root.width));
      wrap.appendChild(root);
      root.setPluginData('bdhmScreen', d);
      await setColorMode(root, 'light', R);   // Light 也明確指定，避免放進 Dark Section 時跟著父層變色
      built[d].push(wrap);
    }
  }
  // 2) Dark：複製 Light，畫面框切 Color Mode＝Dark，遮罩換 black-alpha-60
  const darkBuilt = themes.includes('dark') ? await makeDarkCopies(page, built, R, opts.darkModes) : null;
  // 3) 排成 HM Section
  const shellType = first.shell && first.shell.type;
  const backend = shellType === 'platform-backend' ? '平台後台' : '系統後台';
  const hmName = opts.hmName || first.hm || ('HM_' + backend + '-' + pageLabelOf(first) + '--' + todayStamp() + ' 修正');
  const hmNode = layoutHM(page, hmName, built, darkBuilt, R);
  if (darkBuilt) await markDarkSections(hmNode, R, opts.darkModes);
  R.themes = themes;
  return R;
}


// ===== v1.4.0：從模板生成（SPEC §2）=====
// 模板必須在目前檔案；每個裝置各自 clone 一份再套 ops。find 找不到或數量不符就停止該狀態（不猜）。
const CORE_ALERT_SET = 'c14d68ab37e6633a0165202b3b66edfb5cd382a5';   // Constructor X - Core「Alert」（空狀態）
function deviceOfWidth(w) { return w >= 1200 ? 'pc' : w >= 600 ? 'tablet' : 'mobile'; }
function visibleWithin(n, root) { let q = n; while (q && q !== root) { if (q.visible === false) return false; q = q.parent; } return true; }
function hasInstanceAncestor(n, stop) { let p = n.parent; while (p && p !== stop) { if (p.type === 'INSTANCE') return true; p = p.parent; } return false; }
function ancestorNamed(n, name, stop) { let p = n.parent; while (p && p !== stop) { if (p.name === name) return true; p = p.parent; } return false; }
async function mainInfo(inst) {
  const m = await inst.getMainComponentAsync(); if (!m) return null;
  const set = m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : null;
  return { main: m, set, key: m.key, setKey: set ? set.key : null, setName: set ? set.name : m.name, variant: set ? m.name : '' };
}
async function findTargets(root, f, R, where) {
  if (!f) { R.errors.push(where + '：缺少 find'); return null; }
  if (f.root) return [root];
  // v1.4.8：path＝從畫面根往下的圖層名稱（用 / 分隔），例 "Content/Content/Group/Content"
  if (f.path) {
    const segs = String(f.path).split('/').map(x => x.trim());
    let cur = [root];
    for (const sname of segs) cur = [].concat(...cur.map(n => (n.children || []).filter(c => c.name === sname)));
    const hits = f.index != null ? (cur[f.index] ? [cur[f.index]] : []) : cur;
    if (!hits.length) { R.errors.push(where + '：找不到路徑「' + f.path + '」'); return null; }
    if (f.expect != null && hits.length !== f.expect) { R.errors.push(where + '：路徑「' + f.path + '」找到 ' + hits.length + ' 個，預期 ' + f.expect); return null; }
    return hits;
  }
  // v1.5.13：text＝依看得到的文字找（例：「新增角色」）。目標是最近一層名稱含 button／按鈕 的祖先，沒有就是文字本身
  if (f.text) {
    const out = [];
    for (const t of root.findAllWithCriteria({ types: ['TEXT'] })) {
      if (t.characters !== f.text || !visibleWithin(t, root)) continue;
      let tgt = t, p = t.parent;
      while (p && p !== root) { if (/button|按鈕/i.test(p.name)) { tgt = p; break; } p = p.parent; }
      if (!out.includes(tgt)) out.push(tgt);
    }
    const hits = f.index != null ? (out[f.index] ? [out[f.index]] : []) : out;
    if (!hits.length) { R.errors.push(where + '：找不到文字「' + f.text + '」'); return null; }
    return hits;
  }
  let keys = null;
  if (f.canonicalId) {
    const e = (await hubIndex()).find(x => x.canonicalId === f.canonicalId);
    if (!e) { R.errors.push(where + '：Hub 指紋索引沒有 canonicalId「' + f.canonicalId + '」'); return null; }
    keys = [e.key];
  }
  const out = [];
  for (const n of root.findAll(() => true)) {
    if (!f.nested && hasInstanceAncestor(n, root)) continue;
    if (f.within && !ancestorNamed(n, f.within, root)) continue;
    if (f.componentSetKey || f.componentKey || keys) {
      if (n.type !== 'INSTANCE') continue;
      const mi = await mainInfo(n); if (!mi) continue;
      const ok = (f.componentKey && mi.key === f.componentKey) || (f.componentSetKey && mi.setKey === f.componentSetKey) || (keys && (keys.includes(mi.key) || keys.includes(mi.setKey)));
      if (!ok) continue;
      if (f.name && n.name !== f.name) continue;
    } else if (f.name) { if (n.name !== f.name) continue; }
    else { R.errors.push(where + '：find 需要 componentSetKey／componentKey／canonicalId／name'); return null; }
    out.push(n);
  }
  let hits = f.index != null ? (out[f.index] ? [out[f.index]] : []) : out;
  if (!hits.length) { R.errors.push(where + '：找不到 ' + JSON.stringify(f)); return null; }
  if (f.expect != null && hits.length !== f.expect) { R.errors.push(where + '：' + JSON.stringify(f) + ' 找到 ' + hits.length + ' 個，預期 ' + f.expect); return null; }
  return hits;
}
async function loadTextFonts(t) {
  if (t.fontName === figma.mixed) { for (const f of t.getRangeAllFontNames(0, t.characters.length)) await figma.loadFontAsync(f); }
  else await figma.loadFontAsync(t.fontName);
}
function propKeyOf(inst, base) { return Object.keys(inst.componentProperties || {}).find(k => k === base || k.split('#')[0] === base); }
async function setRowData(row, data, R, where) {
  for (const [k, v] of Object.entries(data)) {
    const pk = propKeyOf(row, k);
    if (pk) { try { row.setProperties({ [pk]: v }); } catch (e) { R.errors.push(where + '：屬性「' + k + '」無法設定為 ' + JSON.stringify(v)); } continue; }
    // v1.4.5：同名文字圖層用「名稱[序號]」指定第幾個（從 0 起，依圖層順序），例：日期欄的 YYYY[1]、00[3]
    // v1.4.10：只算看得見的文字圖層（元件裡常有隱藏的同名圖層，例：隱藏的「0」「00」會讓序號錯位）
    const mm = /^(.*)\[(\d+)\]$/.exec(k);
    const visIn = (n) => { let q = n; while (q && q !== row) { if (q.visible === false) return false; q = q.parent; } return true; };
    const named = (nm) => row.findAll(n => n.type === 'TEXT' && n.name === nm);
    const pickVis = (list) => { const v = list.filter(visIn); return v.length ? v : list; };
    const t = mm ? pickVis(named(mm[1]))[Number(mm[2])] : pickVis(named(k))[0];
    if (t) {
      await loadTextFonts(t); t.characters = String(v);
      // v1.5.7：填完檢查有沒有被儲存格裁切（模板資料列的欄寬是照原本資料設計的，例：角色的「帳號數量」欄只有 80）
      try {
        let c = t.parent; while (c && c !== row && !c.clipsContent) c = c.parent;
        if (c && c.clipsContent && t.width > c.width + 0.5) {
          const key = (c.name || '') + '|' + k;
          if (!R._clipSeen) Object.defineProperty(R, '_clipSeen', { value: new Set(), enumerable: false });
          if (!R._clipSeen.has(key)) { R._clipSeen.add(key); R.warnings.push(where + '：「' + v + '」被儲存格「' + c.name + '」裁切（文字寬 ' + Math.round(t.width) + '，儲存格 ' + Math.round(c.width) + '）。模板欄寬放不下這種資料，建議在 Hub 新增這個功能專用的資料列，或縮短示意資料'); }
        }
      } catch (_) {}
      continue;
    }
    // v1.5.4：要清空的圖層不存在就略過（本來就沒有東西要清）
    if (v === '' || v === null) { R.warnings.push(where + '：資料列沒有文字圖層「' + k + '」，略過清空'); continue; }
    R.errors.push(where + '：資料列沒有屬性或文字圖層「' + k + '」');
  }
}
async function swapKeep(inst, comp) {
  // swapComponent／resetOverrides 會把 layoutPositioning 等重設，換前記錄、換後還原（SPEC §2 注意事項）
  const keep = {};
  for (const k of ['layoutPositioning', 'x', 'y', 'layoutGrow', 'layoutAlign', 'layoutSizingHorizontal', 'layoutSizingVertical', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'constraints']) { try { keep[k] = inst[k]; } catch (_) {} }
  const w = inst.width, h = inst.height;
  inst.swapComponent(comp);
  try { inst.layoutPositioning = keep.layoutPositioning; } catch (_) {}
  for (const k of ['layoutGrow', 'layoutAlign', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'constraints']) { try { if (keep[k] !== undefined) inst[k] = keep[k]; } catch (_) {} }
  try { if (keep.layoutSizingHorizontal === 'FIXED' || keep.layoutSizingVertical === 'FIXED' || keep.layoutPositioning === 'ABSOLUTE') inst.resize(keep.layoutSizingHorizontal === 'FIXED' || keep.layoutPositioning === 'ABSOLUTE' ? w : inst.width, keep.layoutSizingVertical === 'FIXED' ? h : inst.height); } catch (_) {}
  for (const k of ['layoutSizingHorizontal', 'layoutSizingVertical']) { try { if (keep[k]) inst[k] = keep[k]; } catch (_) {} }
  if (keep.layoutPositioning === 'ABSOLUTE') { inst.x = keep.x; inst.y = keep.y; }
}
async function runOps(scr, ops, ctx) {
  const { R, D, spec, page, where0, expect } = ctx;
  for (const [i, op] of (ops || []).entries()) {
    const where = where0 + '.ops[' + i + ']/' + op.op;
    if (op.devices && !op.devices.includes(D)) continue;   // v1.4.5：只套用在指定裝置
    switch (op.op) {
      case 'texts': {
        const scope = op.find ? await findTargets(scr, op.find, R, where) : [scr]; if (!scope) return false;
        let n = 0;
        // v1.5.3：沒指定 find 時不改側欄（nav 已重建；子字串替換會把「平台角色管理列表」之類的選單項目一起改掉）
        // v1.5.13：只略過側邊選單。左側篩選區有時也叫 Sidebar，裡面沒有 navigate 選單就照常替換
        const navSide = new Map();
        const isNavSidebar = (p) => { if (!navSide.has(p)) navSide.set(p, !!(p.findOne && p.findOne((x) => /^navigate/i.test(x.name)))); return navSide.get(p); };
        const inNav = (t) => { if (op.find || op.includeNav) return false; let p = t.parent; while (p && p !== scr) { if (/^navigate/i.test(p.name) || (/^Sidebar/i.test(p.name) && isNavSidebar(p))) return true; p = p.parent; } return false; };
        for (const sc of scope) for (const t of (sc.type === 'TEXT' ? [sc] : sc.findAll(x => x.type === 'TEXT'))) {
          if (!t.visible || inNav(t)) continue;
          let s = t.characters, changed = false;
          for (const [from, to] of Object.entries(op.map || {})) if (s.includes(from)) { s = s.split(from).join(to); changed = true; }
          if (changed) { await loadTextFonts(t); t.characters = s; n++; }
        }
        if (!n) R.warnings.push(where + '：沒有任何文字被替換');
        expect.texts.push(...Object.values(op.map || {}));
        break;
      }
      case 'nav': {
        await buildOne({ _edit: { kind: 'nav', root: scr }, page: op.page, shell: spec.shell || { type: op.shell || (String(op.page).startsWith('platform') ? 'platform-backend' : 'system-backend') } }, page, D, null, R);
        break;
      }
      case 'swap': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const to = Object.assign({}, op.to || {});
        // v1.5.9：to.hub＝Hub canonicalId，從 Hub 指紋索引取 key（Asset Studio 不知道 key）
        if (!to.key && to.hub) { const e = (await hubIndex()).find(x => x.canonicalId === to.hub); if (e && e.key) to.key = e.key; else { R.errors.push(where + '：Hub 指紋索引裡找不到「' + to.hub + '」（請在 Hub 檔把該頁加入指紋索引，並確認已發布）'); return false; } }
        let c = null; try { c = await LIB.set(to.key); } catch (_) { try { c = await LIB.comp(to.key); } catch (__) {} }
        if (!c) { R.errors.push(where + '：無法匯入 ' + (to.hub || to.key)); return false; }
        if (to.hub) R.counts.hub = (R.counts.hub || 0) + hits.length;
        for (const h of hits) {
          let comp = c;
          if (c.type === 'COMPONENT_SET') {
            let want = {};
            // v1.5.12：預設就沿用原本的 variant（例：資料列 背景=白底／黑底 交錯）；keepVariant:false 才不沿用
            const keepV = to.keepVariant !== false;
            if (keepV) { const mi = await mainInfo(h); if (mi && mi.variant) mi.variant.split(',').forEach(p => { const [k, v] = p.split('=').map(x => x.trim()); want[k] = v; }); }
            if (to.variant) want = Object.assign(want, typeof to.variant === 'string' ? Object.fromEntries(to.variant.split(',').map(p => p.split('=').map(x => x.trim()))) : to.variant);
            const match = (v) => { const m = {}; v.name.split(',').forEach(p => { const [k, val] = p.split('=').map(x => x.trim()); m[k] = val; }); return Object.entries(want).every(([k, val]) => m[k] === undefined || m[k] === val); };
            comp = c.children.find(match) || c.defaultVariant;
            if (!c.children.find(match) && (to.keepVariant || to.variant)) R.warnings.push(where + '：新元件沒有相同 variant ' + JSON.stringify(want) + '，改用預設');
          }
          await swapKeep(h, comp);
        }
        break;
      }
      case 'props': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        for (const h of hits) for (const [k, v] of Object.entries(op.set || {})) {
          const pk = propKeyOf(h, k);
          if (!pk) { R.errors.push(where + '：' + h.name + ' 沒有屬性「' + k + '」'); return false; }
          h.setProperties({ [pk]: v });
        }
        break;
      }
      case 'rows': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const P = hits[0].parent;
        const rows = hits.filter(h => h.parent === P);
        const data = op.data || [];
        if (!data.length) { R.errors.push(where + '：data 是空的，空資料請用 empty'); return false; }
        // 增減：多的刪掉，不夠就依原本的列循環複製（保留白灰交錯等序列）
        const pattern = rows.slice();
        // 找出最短的重複單位（例：白、灰、白 → 週期 2），新列照週期複製
        const mains = []; for (const r of pattern) { const mi = await mainInfo(r); mains.push(mi ? mi.main : null); }
        let period = pattern.length;
        for (let q = 1; q < pattern.length; q++) if (mains.every((m, k) => m === mains[k % q])) { period = q; break; }
        while (rows.length > data.length) rows.pop().remove();
        for (let k = rows.length; k < data.length; k++) { const src = pattern[k % period]; const cl = src.clone(); P.insertChild(P.children.indexOf(rows[rows.length - 1]) + 1, cl); rows.push(cl); }
        // v1.4.7：reset＝先清掉每列的覆寫（例：模板第 1 列「最高管理員」把日期欄換成「-」，換元件後仍保留），再填資料；
        // resetOverrides 會把列的尺寸設定也清掉，所以先記下再還原
        if (op.reset) for (const row of rows) {
          const keep = { h: row.layoutSizingHorizontal, v: row.layoutSizingVertical, w: row.width, ht: row.height, grow: row.layoutGrow, align: row.layoutAlign };
          try { row.resetOverrides(); } catch (e) { R.warnings.push(where + '：無法清除覆寫：' + e.message); continue; }
          try { row.layoutGrow = keep.grow; row.layoutAlign = keep.align; if (keep.h === 'FIXED') row.resize(keep.w, row.height); row.layoutSizingHorizontal = keep.h; row.layoutSizingVertical = keep.v; } catch (_) {}
        }
        for (const [k, row] of rows.entries()) await setRowData(row, data[k], R, where + '[' + k + ']');
        expect.rows.push(P.name);
        break;
      }
      case 'remove': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        // v1.5.13：在實例裡面的節點不能刪，改成隱藏（例：卡片標題列 header 實例裡的「新增角色」）
        for (const h of hits) {
          let par = h.parent;
          if (hasInstanceAncestor(h, scr)) h.visible = false; else h.remove();
          // v1.5.14：外框因此變空（例：手機版只裝「新增」按鈕的 Group Button），外框一起拿掉，不留空白
          while (par && par !== scr && par.type !== 'INSTANCE' && par.children && !par.children.some((c) => c.visible !== false)) {
            const up = par.parent;
            if (hasInstanceAncestor(par, scr)) par.visible = false; else par.remove();
            par = up;
          }
        }
        break;
      }
      case 'insert': {
        const anchorF = op.after || op.before || op.into;
        const hits = await findTargets(scr, anchorF, R, where); if (!hits) return false;
        const a = hits[0];
        const parent = op.into ? a : a.parent;
        const index = op.into ? null : parent.children.indexOf(a) + (op.after ? 1 : 0);
        await buildOne({ _edit: { kind: 'insert', node: op.node, parent, index }, shell: spec.shell }, page, D, null, R);
        break;
      }
      case 'empty': {
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        const box = hits[0];
        for (const ch of box.children.slice()) if (!/header|表頭|標頭|title/i.test(ch.name) && ch.layoutPositioning !== 'ABSOLUTE') ch.remove();   // 黏欄（ABSOLUTE）只隱藏
        let set = null; try { set = await LIB.set(CORE_ALERT_SET); } catch (_) {}
        if (set) {
          const want = op.variant ? (typeof op.variant === 'string' ? op.variant : Object.entries(op.variant).map(([a, b]) => a + '=' + b).join(', ')) : null;
          const v = (want && set.children.find(c => c.name === want)) || set.defaultVariant;
          if (want && v === set.defaultVariant && set.defaultVariant.name !== want) R.warnings.push(where + '：Alert 沒有 variant「' + want + '」，改用預設');
          const al = v.createInstance(); box.appendChild(al);
          // 空狀態置中（rules：空狀態水平垂直置中）；不撐滿
          if (box.layoutMode && box.layoutMode !== 'NONE') { box.primaryAxisAlignItems = 'CENTER'; box.counterAxisAlignItems = 'CENTER'; }
          const ts = al.findAll(n => n.type === 'TEXT');
          const texts = [op.title, op.desc].filter(x => x != null);
          for (let k = 0; k < Math.min(ts.length, texts.length); k++) { await loadTextFonts(ts[k]); ts[k].characters = String(texts[k]); }
        } else R.errors.push(where + '：無法匯入 Core Alert（空狀態）');
        for (const n of scr.findAll(n => /pagination|分頁/i.test(n.name) && !hasInstanceAncestor(n, scr))) n.visible = false;
        for (const n of scr.findAll(n => n.layoutPositioning === 'ABSOLUTE' && /操作/.test(n.name))) n.visible = false;
        expect.rows.push(box.name);
        break;
      }
      case 'dialog': {
        const dl = op.node ? { node: deviceNode(op.node, D) } : op.dialog || op;
        await buildOne({ _edit: { kind: 'dialog', root: scr, dialog: dl }, shell: spec.shell }, page, D, null, R);
        break;
      }
      case 'layout': {
        // v1.4.8：調整框的排版屬性（和對照組一致用）。只動列出的屬性，不改內容
        const hits = await findTargets(scr, op.find, R, where); if (!hits) return false;
        let fx = null;
        if (op.effectsFrom) { const src = await findTargets(scr, op.effectsFrom, R, where + '/effectsFrom'); if (!src) return false; fx = JSON.parse(JSON.stringify(src[0].effects || [])); }
        const ALLOW = ['layoutPositioning', 'layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing', 'clipsContent', 'x', 'y', 'constraints', 'cornerRadius', 'name', 'visible'];
        for (const h of hits) {
          const set = op.set || {};
          for (const k of ALLOW) if (set[k] !== undefined) { try { h[k] = set[k]; } catch (e) { R.errors.push(where + '：' + h.name + ' 無法設定 ' + k + '＝' + JSON.stringify(set[k]) + '（' + e.message + '）'); return false; } }
          if (set.width != null || set.height != null) { try { h.resize(set.width != null ? set.width : h.width, set.height != null ? set.height : h.height); } catch (_) {} }
          if (set.fill) {
            const key = REG.vars[set.fill];
            if (!key) { R.errors.push(where + '：fill 只能用 REG 變數名稱（例：bg）'); return false; }
            // fillHidden：綁好變數但先隱藏（例：列表頁 PC 的 Group 白底要隱藏，露出灰色表格區）
            try { const v = await LIB.v(key); const p = figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }, 'color', v); h.fills = [set.fillHidden ? Object.assign({}, p, { visible: false }) : p]; } catch (e) { R.errors.push(where + '：無法綁定填色變數 ' + set.fill); return false; }
          }
          if (fx) h.effects = fx;
        }
        break;
      }
      case 'columns': {
        // v1.6.0：換欄位。以模板表頭／資料列的元件為底（複製整組 variant），重排、複製、刪除欄位，做成本頁候選元件後換上。
        // 實例本身不能增刪子圖層，所以一定是「複製 Hub 元件 → 改欄 → 候選」，不 Detach 畫面上的實例。
        const cols = Array.isArray(op.columns) ? op.columns : [];
        if (!cols.length || cols.some(c => !c || (c.from == null))) { R.errors.push(where + '：columns 需要陣列，每欄要有 from（模板欄標題文字或從 0 起的欄序號）'); return false; }
        if (!op.header && !op.rows) { R.errors.push(where + '：需要 header 或 rows（find）'); return false; }
        const hdr = op.header ? await findTargets(scr, op.header, R, where + '/header') : []; if (!hdr) return false;
        const rws = op.rows ? await findTargets(scr, op.rows, R, where + '/rows') : []; if (!rws) return false;
        const cellsOf = (n) => (n.children || []).filter(c => c.layoutPositioning !== 'ABSOLUTE');
        const textOf = (n) => n.type === 'TEXT' ? n.characters : (n.findAll ? n.findAll(t => t.type === 'TEXT' && visibleWithin(t, n)).map(t => t.characters).join('') : '');
        // 欄序號：數字直接用；文字依表頭儲存格看得到的文字比對（完全相同優先，其次包含）
        let idx;
        if (cols.every(c => typeof c.from === 'number')) idx = cols.map(c => c.from);
        else {
          if (!hdr.length) { R.errors.push(where + '：from 用文字時需要 header'); return false; }
          // 欄序以母元件為準：實例裡被隱藏的儲存格（例：隱藏的「所屬身份」）在部分環境讀不到，直接數實例的子圖層會錯位。
          // 先複製一份母元件（detach 成一般框）來數欄，數完刪掉。
          const hmi = await mainInfo(hdr[0]); if (!hmi) { R.errors.push(where + '：表頭找不到母元件'); return false; }
          const probe = hmi.main.createInstance().detachInstance();
          const hc = cellsOf(probe).map(c => (c.visible === false ? '' : textOf(c)).trim());
          probe.remove();
          idx = [];
          for (const c of cols) {
            if (typeof c.from === 'number') { idx.push(c.from); continue; }
            let k = hc.indexOf(String(c.from).trim()); if (k < 0) k = hc.findIndex(t => t && t.includes(String(c.from).trim()));
            if (k < 0) { R.errors.push(where + '：表頭找不到欄「' + c.from + '」（表頭：' + hc.filter(Boolean).join('、') + '）'); return false; }
            idx.push(k);
          }
        }
        const base = typeof op.candidate === 'string' ? op.candidate : '';
        const candName = (kind) => ((op.candidate && typeof op.candidate === 'object' ? op.candidate[kind] : '') || (base ? base + '-' + (kind === 'header' ? 'table-header' : 'table-row') : '')) + '（候選）';
        for (const [kind, list] of [['header', hdr], ['rows', rws]]) if (list.length && candName(kind) === '（候選）') { R.errors.push(where + '：需要 candidate（候選元件名稱，例："login-device" 或 { "header": "...", "rows": "..." }）'); return false; }
        if (!R._colCand) Object.defineProperty(R, '_colCand', { value: new Map(), enumerable: false });
        const isMaster = n => n.type === 'COMPONENT_SET' || (n.type === 'COMPONENT' && !(n.parent && n.parent.type === 'COMPONENT_SET'));
        const sectionFor = () => {
          let sec = page.findOne(n => n.type === 'SECTION' && n.name === '候選元件--換欄位');
          if (!sec) {
            sec = figma.createSection(); sec.name = '候選元件--換欄位'; page.appendChild(sec);
            let r = 0; for (const c of page.children) if (c !== sec) r = Math.max(r, c.x + c.width);
            sec.x = r + 256; sec.y = 0;
          }
          return sec;
        };
        const editCells = async (fr, kind) => {
          const orig = cellsOf(fr);
          for (const k of idx) if (!orig[k]) throw new Error((kind === 'header' ? '表頭' : '資料列') + '只有 ' + orig.length + ' 欄，沒有第 ' + k + ' 欄（從 0 起）');
          const used = new Set(); const ordered = [];
          for (const [j, k] of idx.entries()) {
            const src = orig[k]; const node = used.has(k) ? src.clone() : src; used.add(k);
            const c = cols[j];
            if (kind === 'header' && c.title != null) { const t = node.type === 'TEXT' ? node : node.findAll(x => x.type === 'TEXT' && visibleWithin(x, node))[0]; if (t) { await loadTextFonts(t); t.characters = String(c.title); } }
            if (kind === 'rows') {
              const t = node.type === 'TEXT' ? node : node.findAll(x => x.type === 'TEXT' && visibleWithin(x, node))[0];
              if (t && c.sample != null) { await loadTextFonts(t); t.characters = String(c.sample); }
              if (c.field) { node.name = c.field; if (t && t !== node) { try { t.name = c.field; } catch (_) {} } }
            }
            if (c.width != null) { try { node.minWidth = c.width; } catch (_) {} try { if (node.layoutSizingHorizontal === 'FIXED' || !node.layoutSizingHorizontal) node.resize(c.width, node.height); } catch (_) {} }
            ordered.push(node);
          }
          orig.forEach((n, k) => { if (!used.has(k)) n.remove(); });
          for (const n of ordered) fr.appendChild(n);
          for (const n of (fr.children || []).filter(c => c.layoutPositioning === 'ABSOLUTE')) fr.appendChild(n);   // 黏欄維持在最上層
        };
        const candidateFor = async (inst, kind) => {
          const mi = await mainInfo(inst); if (!mi) throw new Error(inst.name + ' 找不到母元件');
          const src = mi.set || mi.main;
          const key = kind + '|' + src.id + '|' + JSON.stringify(cols);
          if (R._colCand.has(key)) return { cand: R._colCand.get(key), mi };
          const name = candName(kind);
          let cand = page.findOne(n => isMaster(n) && n.name === name);
          if (cand) R.warnings.push(where + '：沿用頁面上已有的「' + name + '」（要重做請先刪掉或改名）');
          else {
            const comps = [];
            for (const v of (mi.set ? mi.set.children.filter(c => c.type === 'COMPONENT') : [mi.main])) {
              const fr = v.createInstance().detachInstance();
              fr.name = v.name;
              await editCells(fr, kind);
              comps.push(figma.createComponentFromNode(fr));
            }
            const sec = sectionFor();
            if (mi.set) { cand = figma.combineAsVariants(comps, sec); }
            else { cand = comps[0]; sec.appendChild(cand); }
            cand.name = name;
            let y = 100; for (const c of sec.children) if (c !== cand) y = Math.max(y, c.y + c.height + 64);
            cand.x = 100; cand.y = y;
            try { cand.description = '換欄位候選：由「' + src.name + '」複製，欄位 ' + cols.map(c => c.title || c.field || c.from).join('／') + '。審核後收錄進 Hub。'; } catch (_) {}
            if (typeof fitSection === 'function') fitSection(sectionFor());
            R.counts.candidates = (R.counts.candidates || 0) + 1;
            (R.candidates || (R.candidates = [])).push({ name, id: cand.id, from: src.name });
          }
          R._colCand.set(key, cand);
          return { cand, mi };
        };
        try {
          for (const [kind, list] of [['header', hdr], ['rows', rws]]) for (const inst of list) {
            if (inst.type !== 'INSTANCE') { R.errors.push(where + '：' + inst.name + ' 不是元件實例'); return false; }
            const { cand, mi } = await candidateFor(inst, kind);
            const comp = cand.type === 'COMPONENT_SET' ? (cand.children.find(c => c.name === mi.variant) || cand.defaultVariant) : cand;
            await swapKeep(inst, comp);
          }
        } catch (e) { R.errors.push(where + '：' + e.message); return false; }
        expect.texts.push(...cols.map(c => c.title).filter(x => x != null).map(String));
        break;
      }
      case 'label': ctx.label = op.text; break;
      default: R.errors.push(where + '：未知的 op「' + op.op + '」'); return false;
    }
  }
  return true;
}
// variantByDevice 的值可以是 "裝置=PC" 這種字串
function deviceNode(node, D) {
  const n = Object.assign({}, node);
  if (n.variantByDevice && typeof n.variantByDevice[D] === 'string') {
    n.variantByDevice = Object.assign({}, n.variantByDevice, { [D]: Object.fromEntries(n.variantByDevice[D].split(',').map(p => p.split('=').map(x => x.trim()))) });
  }
  return n;
}
async function templateNodes(spec, selection, R) {
  const t = spec.template || {};
  const out = {};
  if (t.selection) {
    for (const n of selection || []) {
      // 選到包裝框（說明標籤＋畫面）時取裡面的畫面
      const scr = isScreenWrapper(n) ? n.children[1] : n;
      const d = deviceOfWidth(scr.width);
      if (out[d]) R.warnings.push('模板：選取了多個 ' + DEVICES[d].label + ' 畫面，使用第一個');
      else out[d] = scr;
    }
  } else if (t.nodeIds || t.nodeId) {
    const ids = t.nodeIds || { pc: t.nodeId };
    for (const [d, id] of Object.entries(ids)) { const n = await figma.getNodeByIdAsync(id); if (n) out[d] = n; else R.errors.push('模板：找不到節點 ' + id); }
  } else R.errors.push('template 需要 selection: true 或 nodeId／nodeIds');
  return out;
}
async function buildFromTemplate(spec, targetPage, opts) {
  opts = opts || {};
  HUB_INDEX_CACHE = null;
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null, states: [], expectDiff: [] };
  // v1.5.1：每個狀態可以有自己的 template（nodeIds），根層 template 可省略
  const allOwn = (spec.states || []).length && spec.states.every(st => st.base || st.template);
  const tpl = allOwn && !spec.template ? {} : await templateNodes(spec, opts.selection, R);
  if (R.errors.length) return R;
  const stTpl = {};
  for (const [si, st] of (spec.states || []).entries()) {
    if (!st.template || st.base) continue;
    stTpl[si] = await templateNodes({ template: st.template }, opts.selection, R);
  }
  if (R.errors.length) return R;
  const devices = (spec.devices || Object.keys(tpl).concat(...Object.values(stTpl).map(Object.keys)).filter((d, i, a) => a.indexOf(d) === i)).filter(d => DEVICES[d]);
  if (!allOwn || spec.template) for (const d of devices) if (!tpl[d]) R.errors.push('模板：沒有 ' + DEVICES[d].label + ' 畫面（選取時依寬度判斷裝置：≥1200 PC、≥600 Tablet、其他 Mobile）');
  if (R.errors.length) return R;
  PROGRESS('載入 Library 元件…'); await preloadLibrary();
  const produced = {};        // 狀態名稱 → { 裝置: 畫面 }
  const built = { pc: [], tablet: [], mobile: [] };
  for (const [si, st] of (spec.states || []).entries()) {
    const where0 = 'states[' + si + ']（' + (st.name || '') + '）';
    const outs = {};
    let ok = true;
    for (const d of devices) {
      PROGRESS('［' + (si + 1) + '/' + spec.states.length + '］' + DEVICES[d].label + '：' + (st.name || ''));
      const base = st.base ? (produced[st.base] || {})[d] : stTpl[si] ? stTpl[si][d] : tpl[d];
      if (!base && !st.base) { R.errors.push(where0 + '：模板沒有 ' + DEVICES[d].label + ' 畫面'); ok = false; break; }
      if (!base) {
        const failed = (spec.states || []).some((x, j) => j < si && x.name === st.base);
        R.errors.push(where0 + (failed ? '：base「' + st.base + '」產生失敗，這個狀態跳過（先修 base 的錯誤）' : '：base「' + st.base + '」沒有 ' + DEVICES[d].label + ' 畫面（base 必須是前面已產生的狀態）')); ok = false; break;
      }
      const scr = base.clone(); page.appendChild(scr);
      scr.name = (spec.feature || pageLabelOf({ page: spec.page, shell: spec.shell }) || 'Screen') + ' — ' + (st.name || ('#' + (si + 1))) + ' — ' + DEVICES[d].label;
      const expect = { texts: [], rows: [] };
      const ctx = { R, D: d, spec, page, where0: where0 + '[' + d + ']', expect, label: null };
      const errsBefore = R.errors.length;
      const fine = await runOps(scr, st.ops, ctx);
      if (!fine || R.errors.length > errsBefore) { scr.remove(); ok = false; break; }
      try { scr.setPluginData('bdhmScreen', d); scr.setPluginData('bdhmState', st.name || ''); scr.setPluginData('bdhmExpectDiff', JSON.stringify(expect)); } catch (_) {}
      await setColorMode(scr, 'light', R);
      outs[d] = { scr, label: ctx.label || (st.labelShort && st.labelShort[d]) || st.label || st.name || '' };
      R.expectDiff.push({ state: st.name, device: d, expect });
    }
    if (!ok) { for (const o of Object.values(outs)) o.scr.remove(); R.states.push({ name: st.name, ok: false }); continue; }
    produced[st.name] = Object.fromEntries(Object.entries(outs).map(([d, o]) => [d, o.scr]));
    for (const [d, o] of Object.entries(outs)) {
      const wrap = wrapperFor(o.label); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(o.label, o.scr.width));
      wrap.appendChild(o.scr);
      built[d].push(wrap);
    }
    R.states.push({ name: st.name, ok: true });
  }
  if (!built.pc.length && !built.tablet.length && !built.mobile.length) return R;
  const dark = spec.dark !== undefined ? spec.dark : opts.dark !== false;
  const darkBuilt = dark ? await makeDarkCopies(page, built, R, opts.darkModes) : null;
  const backend = spec.backend === 'platform' || (spec.shell && spec.shell.type === 'platform-backend') ? '平台後台' : '系統後台';
  const hmName = spec.hm || ('HM_' + backend + '-' + (spec.feature || pageLabelOf({ page: spec.page, shell: spec.shell })) + '--' + todayStamp() + ' 修正');
  const hmNode = layoutHM(page, hmName, built, darkBuilt, R);
  if (darkBuilt) await markDarkSections(hmNode, R, opts.darkModes);
  R.themes = dark ? ['light', 'dark'] : ['light'];
  return R;
}

// ===== v1.4.0：交付稿整套 Section（SPEC §3）=====
// 產出 HM（Light／Dark）、User Flows/Story、元件、畫面內容組件、userstory、快捷導覽，舊 Section 移入 _封存--；
// 頂層排法：快捷導覽在最上方（下方 256），userstory → HM → User Flows → 元件 → 畫面內容組件，獨立群組間距 256、頂部對齊。
function dashedFrame(name) {
  const f = figma.createFrame(); f.name = name; f.fills = [];
  f.layoutMode = 'HORIZONTAL'; f.layoutWrap = 'WRAP'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'AUTO';
  f.paddingTop = f.paddingRight = f.paddingBottom = f.paddingLeft = 20; f.itemSpacing = 36; f.counterAxisSpacing = 36;
  f.cornerRadius = 5; f.strokes = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }]; f.strokeWeight = 1; f.dashPattern = [10, 5];
  return f;
}
function fitSection(sec, pad) {
  pad = pad == null ? 100 : pad;
  let r = 0, b = 0;
  for (const c of sec.children) { r = Math.max(r, c.x + c.width); b = Math.max(b, c.y + c.height); }
  sec.resizeWithoutConstraints(Math.max(r + pad, 200), Math.max(b + pad, 200));
}
function stackInSection(sec, nodes, gap, pad) {
  let y = pad == null ? 100 : pad;
  for (const n of nodes) { sec.appendChild(n); n.x = pad == null ? 100 : pad; n.y = y; y += n.height + gap; }
  fitSection(sec, pad);
}
async function existingDarkModes(page) {
  const sec = page.findOne(n => n.type === 'SECTION' && /^Dark--/.test(n.name) && n.explicitVariableModes && Object.keys(n.explicitVariableModes).length);
  if (sec) return Object.assign({}, sec.explicitVariableModes);
  // 也可能設在 Dark 畫面框上
  const fr = page.findOne(n => n.type === 'FRAME' && / — Dark$/.test(n.name) && n.explicitVariableModes && Object.keys(n.explicitVariableModes).length);
  return fr ? Object.assign({}, fr.explicitVariableModes) : null;
}
async function textBlock(paras, width) {
  // userstory：H＝Bold 700/12、P＝Medium 500/12（Core 文字樣式；匯入不到時用同字型）
  const f = figma.createFrame(); f.name = 'userstory'; f.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  f.layoutMode = 'VERTICAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'FIXED'; f.resize(width, 100);
  f.paddingTop = f.paddingRight = f.paddingBottom = f.paddingLeft = 32; f.itemSpacing = 12; f.cornerRadius = 6;
  const st = await LIB.st(REG.styles.title).catch(() => null);
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' }); await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  for (const p of paras) {
    const t = figma.createText();
    const isH = p.h != null;
    t.fontName = { family: 'Inter', style: isH ? 'Bold' : 'Medium' }; t.fontSize = 12;
    if (isH && st) await t.setTextStyleIdAsync(st.id);
    t.characters = String(isH ? p.h : (p.p != null ? p.p : p));
    f.appendChild(t); t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT';
  }
  return f;
}
async function collectUsedMains(roots) {
  // 畫面實際用到的元件：最外層 Instance（祖先不是 Instance）的 main，依元件組去重，保留出現順序
  const seen = new Map();
  for (const r of roots) for (const n of r.findAll(x => x.type === 'INSTANCE' && !hasInstanceAncestor(x, r))) {
    const mi = await mainInfo(n); if (!mi) continue;
    const k = (mi.setKey || mi.key || mi.main.id) + '|' + mi.variant;
    if (!seen.has(k)) seen.set(k, mi.main);
  }
  return [...seen.values()];
}
// v1.4.12：「[canonicalId] 中文 / English」→「中文」，和手做稿的子 Section 命名一致
function shortSetName(n) { return String(n).replace(/（候選）|\(候選\)/g, '').replace(/^\s*\[[^\]]+\]\s*/, '').split(/\s+\/\s+/)[0].trim(); }
async function buildDeliverable(spec, targetPage, opts) {
  opts = opts || {};
  const page = targetPage || figma.currentPage;
  const R = { errors: [], warnings: [], counts: { frames: 0, instances: 0, library: 0, local: 0, hub: 0, tableRows: 0, tableCells: 0 }, frameId: null, frameIds: [], hmId: null, sections: {} };
  const backend = spec.backend === 'platform' ? '平台後台' : '系統後台';
  const feature = spec.feature || '功能';
  const date = spec.date || todayStamp();
  const suffix = spec.suffix == null ? '修正' : spec.suffix;
  // 1) 畫面：選取的畫面或包裝框（或 screens.nodeIds），依寬度判斷裝置，依位置排序
  let picked = [];
  if (spec.screens && spec.screens.selection) picked = (opts.selection || []).slice();
  else if (spec.screens && spec.screens.nodeIds) for (const id of spec.screens.nodeIds) { const n = await figma.getNodeByIdAsync(id); if (n) picked.push(n); else R.errors.push('screens：找不到節點 ' + id); }
  const archive = (spec.archive || []).slice();
  if (picked.length === 1 && picked[0].type === 'SECTION') {
    const S = picked[0];
    const isWrap = isScreenWrapper;
    const lights = S.findAll(n => n.type === 'SECTION' && /^Light--/.test(n.name));
    // 選的是已排好的 HM（例：從模板生成的結果）：只取 Light 畫面重新組，原 Section（含舊 Dark）移入封存
    if (lights.length) { picked = [].concat(...lights.map(l => l.findAll(isWrap))); if (!archive.includes(S.id)) archive.push(S.id); }
    else picked = S.findAll(isWrap);
  }
  if (!picked.length) { R.errors.push('沒有畫面：請選取要放進交付稿的畫面（可多選三裝置、多個狀態），或選取一個含包裝框的 Section'); return R; }
  picked.sort((a, b) => (a.absoluteBoundingBox.y - b.absoluteBoundingBox.y) || (a.absoluteBoundingBox.x - b.absoluteBoundingBox.x));
  const built = { pc: [], tablet: [], mobile: [] };
  const screens = [];
  for (const n of picked) {
    let wrap = n;
    const isWrap = isScreenWrapper(n);
    if (!isWrap) {
      const label = n.getPluginData && n.getPluginData('bdhmState') || String(n.name).split(/\s+—\s+/).slice(-2, -1)[0] || n.name;
      wrap = wrapperFor(label); page.appendChild(wrap);
      wrap.appendChild(await labelFrame(label, n.width));
      wrap.appendChild(n);
    }
    const scr = wrap.children[1];
    const d = deviceOfWidth(scr.width);
    built[d].push(wrap); screens.push(scr);
    await setColorMode(scr, 'light', R);
  }
  // 2) Dark
  let darkBuilt = null;
  if (spec.dark !== false) {
    const modes = await existingDarkModes(page);
    if (!modes) R.warnings.push('這個檔案沒有既有的 Dark Section，Dark 改用 Core Color Mode＝Dark');
    darkBuilt = await makeDarkCopies(page, built, R, modes);
  }
  const hmName = 'HM_' + backend + '-' + feature + '--' + date + (suffix ? ' ' + suffix : '');
  const hm = layoutHM(page, hmName, built, darkBuilt, R, false);
  if (darkBuilt) await markDarkSections(hm, R, await existingDarkModes(page));
  R.sections.hm = hm.id; R.hmId = hm.id;   // v1.4.12：交付稿跑完也自動 QA
  const extras = spec.extras || ['user-flows', 'components', 'content-components', 'userstory', 'quick-nav'];
  const tops = [];   // 依序水平排列的頂層 Section
  // 3) userstory（放最左）
  let us = null;
  if (extras.includes('userstory')) {
    us = figma.createSection(); us.name = '📌 userstory ' + backend + ' - ' + feature; page.appendChild(us);
    const paras = spec.userstory || [{ h: feature }, { p: '（請在 JSON 的 userstory 提供 [{ "h": "標題" }, { "p": "內文" }]）' }];
    if (!spec.userstory) R.warnings.push('userstory：JSON 沒有提供內容，已放標題與提示，請補文字');
    stackInSection(us, [await textBlock(paras, 1600)], 36);
    tops.push(us); R.sections.userstory = us.id;
  }
  tops.push(hm);
  // 4) User Flows/Story：照同檔既有 User Flow 的 step 複製；沒有範本就用簡單的 step 卡
  if (extras.includes('user-flows')) {
    const uf = figma.createSection(); uf.name = 'User Flows/Story-' + feature; page.appendChild(uf);
    const inner = figma.createSection(); inner.name = 'User Flows'; uf.appendChild(inner);
    const ref = page.findOne(n => n.type === 'SECTION' && n.name === 'User Flows' && n !== inner && n.children.length);
    const stepTpl = ref ? ref.children.find(c => c.type === 'FRAME') : null;
    const steps = [];
    for (const [k, fl] of (spec.flows || [{ title: feature + '流程（請在 JSON 的 flows 提供步驟）' }]).entries()) {
      let st;
      if (stepTpl) {
        st = stepTpl.clone();
        const t = st.findOne(n => n.type === 'TEXT'); if (t) { await loadTextFonts(t); t.characters = fl.title || ''; }
      } else {
        st = figma.createFrame(); st.name = 'step ' + (k + 1); st.layoutMode = 'VERTICAL'; st.primaryAxisSizingMode = 'AUTO'; st.counterAxisSizingMode = 'AUTO'; st.itemSpacing = 36; st.fills = [];
        await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
        const t = figma.createText(); t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; t.characters = fl.title || ''; st.appendChild(t);
      }
      // 結果彈窗：flows[].result 指向本批畫面的狀態名稱，PC&Tablet、Mobile 各放一張複本
      if (fl.result) for (const d of ['pc', 'mobile']) {
        const src = screens.find(s => s.getPluginData('bdhmState') === fl.result && s.getPluginData('bdhmScreen') === d) || screens.find(s => s.name.includes(fl.result) && deviceOfWidth(s.width) === d);
        if (src) { const c = src.clone(); st.appendChild(c); }
      }
      steps.push(st);
    }
    if (!stepTpl) R.warnings.push('User Flows：同檔沒有既有的 User Flow step 可複製，已用簡單 step 卡');
    stackInSection(inner, steps, 128);
    inner.x = 100; inner.y = 100; fitSection(uf);
    tops.push(uf); R.sections.userFlows = uf.id;
  }
  // 5) 元件--<功能>--Light／Dark：攤開畫面實際用到的 Hub／Core 與候選元件
  if (extras.includes('components')) {
    const cs = figma.createSection(); cs.name = '元件'; page.appendChild(cs);
    const mains = await collectUsedMains(screens);
    const mk = async (theme) => {
      const sec = figma.createSection(); sec.name = '元件--' + feature + '--' + theme; cs.appendChild(sec);
      const box = figma.createFrame(); box.name = '元件'; box.fills = []; box.layoutMode = 'HORIZONTAL'; box.layoutWrap = 'WRAP';
      box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'AUTO'; box.resize(3200, 100); box.itemSpacing = 36; box.counterAxisSpacing = 36;
      sec.appendChild(box); box.x = 100; box.y = 100;
      for (const m of mains) box.appendChild(m.createInstance());
      if (theme === 'Dark') { const modes = await existingDarkModes(page); if (modes) for (const [cid, mid] of Object.entries(modes)) { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) box.setExplicitVariableModeForCollection(col, mid); } else await setColorMode(box, 'dark', R); }
      else await setColorMode(box, 'light', R);
      fitSection(sec);
      return sec;
    };
    const l = await mk('Light'); l.x = 100; l.y = 100;
    if (spec.dark !== false) { const d = await mk('Dark'); d.x = 100; d.y = l.y + l.height + 128; }
    fitSection(cs);
    tops.push(cs); R.sections.components = cs.id; R.componentCount = mains.length;
  }
  // 6) 畫面內容組件：每個彈窗一個子 Section，內含虛線框（dash 10/5、圓角 5、內距 20、間距 36），框名寫用到的元件
  if (extras.includes('content-components')) {
    const cc = figma.createSection(); cc.name = '畫面內容組件'; page.appendChild(cc);
    const subs = [];
    const dialogs = [];
    for (const s of screens) {
      const ov = s.findChild(n => n.name === 'overlay'); if (!ov) continue;
      const idx = s.children.indexOf(ov);
      for (const dl of s.children.slice(idx + 1)) if (dl.layoutPositioning === 'ABSOLUTE') dialogs.push({ dl, scr: s });
    }
    // 依元件組分組：同一個彈窗的各裝置 variant 放在同一個虛線框
    const groups = new Map();
    for (const { dl } of dialogs) {
      const mi = dl.type === 'INSTANCE' ? await mainInfo(dl) : null;
      const gname = mi ? mi.setName : dl.name.replace(/^彈窗-/, '');
      const vkey = mi ? mi.variant || mi.main.id : dl.name + '|' + Math.round(dl.width);
      if (!groups.has(gname)) groups.set(gname, new Map());
      if (!groups.get(gname).has(vkey)) groups.get(gname).set(vkey, dl);
    }
    for (const [gname, vs] of groups) {
      for (const theme of spec.dark !== false ? ['Light', 'Dark'] : ['Light']) {
        const sub = figma.createSection(); sub.name = shortSetName(gname) + '--' + theme; cc.appendChild(sub);
        const list = [...vs.values()];
        const box = dashedFrame(gname); box.resize(list.reduce((a, d) => a + d.width, 0) + 36 * (list.length - 1) + 40, 100);
        sub.appendChild(box); box.x = 100; box.y = 100;
        for (const dl of list) { const c = dl.clone(); box.appendChild(c); c.layoutPositioning = 'AUTO'; }
        if (theme === 'Dark') { const modes = await existingDarkModes(page); if (modes) for (const [cid, mid] of Object.entries(modes)) { const col = await figma.variables.getVariableCollectionByIdAsync(cid); if (col) box.setExplicitVariableModeForCollection(col, mid); } else await setColorMode(box, 'dark', R); }
        fitSection(sub); subs.push(sub);
      }
    }
    if (!subs.length) R.warnings.push('畫面內容組件：畫面裡沒有彈窗；下拉展開等請另外放');
    // v1.4.13：Light 一列（間距 36）、Dark 一列在 Light 區塊下方 128，同組 Dark 對齊自己的 Light（排版整理的「上下整塊」）
    const lSubs = subs.filter((x2) => /--Light$/.test(x2.name)), dSubs = subs.filter((x2) => /--Dark$/.test(x2.name));
    const lMaxH = lSubs.length ? Math.max(...lSubs.map((x2) => x2.height)) : 0;
    let x = 100;
    for (const l of lSubs) {
      const d = dSubs.find((x2) => x2.name === l.name.replace(/--Light$/, '--Dark'));
      l.x = x; l.y = 100;
      if (d) { d.x = x; d.y = 100 + lMaxH + 128; }
      x += Math.max(l.width, d ? d.width : 0) + 36;
    }
    fitSection(cc);
    tops.push(cc); R.sections.contentComponents = cc.id;
  }
  // 頂層排列：同一功能 128、頂部對齊；整組放在頁面現有內容右邊 256（不同功能之間）
  let pageRight = 0, pageTop = null;
  const mine = new Set(tops);
  // v1.4.13：右界也要算進既有的 _封存--（含隱藏），否則新 Section 會壓在舊封存上；頂端仍以非封存內容為準；本次要移入封存的節點不算
  for (const n of page.children) if (!mine.has(n) && !archive.includes(n.id)) { pageRight = Math.max(pageRight, n.x + n.width); if (!/^_封存--/.test(n.name)) pageTop = pageTop === null ? n.y : Math.min(pageTop, n.y); }
  let x = pageRight ? pageRight + 256 : 0; const top = pageTop || 0;
  for (const t of tops) { t.x = x; t.y = top; x += t.width + 128; }   // v1.4.13：同一功能的頂層 128（和排版整理、標準頁一致）；與既有內容之間 256
  // 7) 快捷導覽：沿用同檔既有的快捷導覽（複製一份改連結）；沒有就建 auto layout 文字連結
  if (extras.includes('quick-nav')) {
    const links = tops.map(t => ({ name: t.name.replace(/^📌 /, ''), id: t.id }));
    const old = page.findOne(n => n.name === '快捷導覽' && !mine.has(n));
    const qn = figma.createFrame(); qn.name = '快捷導覽'; qn.layoutMode = 'HORIZONTAL'; qn.primaryAxisSizingMode = 'AUTO'; qn.counterAxisSizingMode = 'AUTO';
    qn.itemSpacing = 36; qn.paddingTop = qn.paddingBottom = qn.paddingLeft = qn.paddingRight = 32; qn.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; qn.cornerRadius = 6;
    page.appendChild(qn);
    const sample = old ? old.findOne(n => n.type === 'TEXT' && n.hyperlink) : null;
    await figma.loadFontAsync({ family: 'Inter', style: 'Semi Bold' });
    for (const l of links) {
      const t = sample ? sample.clone() : figma.createText();
      if (sample) await loadTextFonts(t); else { t.fontName = { family: 'Inter', style: 'Semi Bold' }; t.fontSize = 18; }
      qn.appendChild(t);
      t.characters = l.name;
      t.hyperlink = { type: 'NODE', value: l.id };
      t.textDecoration = 'UNDERLINE';
    }
    if (!old) R.warnings.push('快捷導覽：Core 沒有發布「快捷導覽」元件，同檔也沒有可沿用的快捷導覽，已用 auto layout 文字連結');
    qn.x = tops[0].x; qn.y = top - 256 - qn.height;
    R.sections.quickNav = qn.id;
  }
  // 8) 封存舊 Section：移入 _封存--<說明>，放到頁面最右側
  if (archive.length) {
    const ar = figma.createSection(); ar.name = '_封存--' + (spec.archiveNote || (feature + ' 舊版 ' + date)); page.appendChild(ar);
    let y = 100;
    for (const id of archive) {
      const n = await figma.getNodeByIdAsync(id); if (!n) { R.warnings.push('archive：找不到 ' + id); continue; }
      ar.appendChild(n); n.x = 100; n.y = y; y += n.height + 128;
    }
    fitSection(ar);
    let right = 0; for (const n of page.children) if (n !== ar) right = Math.max(right, n.x + n.width);
    ar.x = right + 256; ar.y = top;
    R.sections.archive = ar.id;
  }
  R.topIds = tops.map(t => t.id);
  return R;
}

// Health check: verify every Library key the builder depends on can still be imported in this file.
async function checkRegistry() {
  const items = [];
  for (const [k, v] of Object.entries(REG.buttons)) items.push(['元件', k, 'c', v.key]);
  for (const [k, v] of Object.entries(REG.comps)) if (k !== 'sideNav') items.push(['元件', k, 'c', v]);
  items.push(['元件', '平台後台側欄標題', 'c', REG.shells['platform-backend'].sideSwitch]); items.push(['元件組', '平台後台側欄項目', 'set', REG.shells['platform-backend'].itemSet]); items.push(['元件', '系統後台側欄', 'c', REG.shells['system-backend'].sideRoot]);
  for (const [k, v] of Object.entries(REG.icons)) items.push(['圖示', k, 'c', v]);
  for (const [k, v] of Object.entries(REG.badges)) items.push(['Badge', k, 'c', v]);
  for (const k of ['parentDefault', 'parentSelect', 'childDefault', 'childSelect', 'headIcon']) items.push(['選單', k, 'c', REG.nav[k]]);
  for (const g of REG.navTree.filter(x => x.icon)) items.push(['選單圖示', g.group, 'c', g.icon]);
  for (const [k, v] of Object.entries(REG.vars)) items.push(['Variable', k, 'v', v]);
  for (const [k, v] of Object.entries(REG.styles)) items.push(['文字樣式', k, 's', v]);
  for (const [k, v] of Object.entries(REG.tabs)) items.push(['分頁籤／統計', k, 'set', v]);
  for (const [k, v] of Object.entries(REG.table)) items.push(['表格', v.name, 'set', v.key]);
  // All imports run in parallel (each has a 20 s timeout), with progress for the UI
  const failed = [], tableMissing = [];
  let done = 0;
  PROGRESS('檢查 0 / ' + items.length);
  await Promise.all(items.map(async ([cat, name, kind, key]) => {
    try {
      if (kind === 'c') await LIB.comp(key);
      else if (kind === 'v') await LIB.v(key);
      else if (kind === 'set') await LIB.set(key);
      else await LIB.st(key);
    } catch (e) {
      const why = /逾時/.test(String(e && e.message)) ? '（逾時，可再按一次檢查）' : '';
      (cat === '表格' ? tableMissing : failed).push((cat === '表格' ? name : cat + '：' + name) + why);
    }
    done++; if (done % 10 === 0) PROGRESS('檢查 ' + done + ' / ' + items.length);
  }));
  let headerOutdated = false;
  try {
    const hc = await LIB.comp(REG.comps.cardHeader);
    const h = hc.createInstance();
    headerOutdated = h.findAll(n => n.type === 'INSTANCE' && n.name === 'Primary Action Button').length < 2;
    h.remove();
  } catch (_) { }
  return { checked: items.length, failed, tableMissing, headerOutdated };
}

return { buildScreen, buildBatch, buildFromTemplate, buildDeliverable, checkRegistry, __setRowData: setRowData, setProgress: (f) => { PROGRESS = f; } };
})();
