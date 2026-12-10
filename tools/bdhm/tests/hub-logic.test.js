'use strict';
/*
 * Exercises the pure Hub-organization logic inside code.js against a minimal fake
 * Figma document, instead of only grepping the source text. This guards specifically
 * against the regressions fixed in 1.0.1:
 *   - collectOrganizable() must not pull a screen/component's own internal Frames out
 *     as separate items to relocate ("只搬移頂層容器，不修改內部 UI").
 *   - collectOrganizable() must still pick up an asset pasted directly into Intake
 *     without prior Migration Pack metadata, instead of silently dropping it.
 *   - ensureBilingualSection() must reuse the same module Section across runs even
 *     when only the casing/spacing of the module name changed.
 *   - findDuplicateCanonicalIds() must catch canonicalId collisions before they break
 *     the "read MD -> find canonicalId -> find Figma node" contract.
 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'code.js'), 'utf8');

// Recursively lists the {family,style} fonts "used" by any TEXT node under `node` that was
// built with opts.fontSegments — mirrors what code.js's own collectFontsInSubtree() reads via
// the real getStyledTextSegments() API, so appendChild below can simulate Figma's actual
// unloaded-font restriction (see the font-related tests further down).
function fontsUsedInSubtree(node, depth) {
  if (!node || depth > 60) return [];
  let list = Array.isArray(node.__fontSegments) ? node.__fontSegments.map((s) => s.fontName).filter(Boolean) : [];
  for (const child of node.children || []) list = list.concat(fontsUsedInSubtree(child, depth + 1));
  return list;
}

// Deep-clones a fake node and its whole subtree — real Figma SceneNode.clone() copies every
// descendant (including each TEXT node's font usage), not just the top-level node. Used by
// the fake clone() method below.
function cloneNodeDeep(source) {
  const dup = makeNode(source.type, source.name, {
    id: `${source.id}-clone-${Math.random().toString(36).slice(2, 7)}`,
    width: source.width,
    height: source.height,
    fontSegments: Array.isArray(source.__fontSegments) ? source.__fontSegments.map((seg) => ({ ...seg })) : undefined,
    description: source.description
  });
  for (const child of source.children || []) {
    const dupChild = cloneNodeDeep(child);
    dupChild.parent = dup;
    dup.children.push(dupChild);
  }
  return dup;
}

function makeNode(type, name, opts = {}) {
  const pluginData = {};
  const node = {
    id: opts.id || `${type}-${Math.random().toString(36).slice(2, 9)}`,
    type,
    name,
    height: opts.height || 100,
    x: 0,
    y: 0,
    remote: opts.remote || false,
    key: opts.key || '',
    children: [],
    parent: null,
    getPluginData(key) { return pluginData[key] || ''; },
    setPluginData(key, value) { pluginData[key] = value; },
    appendChild(child) {
      // Mirrors Figma's real restriction: reparenting a subtree that uses a font this plugin
      // session hasn't loaded via figma.loadFontAsync() throws — exactly the "in appendChild:
      // unloaded font ..." error the user hit, and exactly what preloadFontsForSubtree() in
      // code.js exists to prevent by loading every needed font first.
      const missing = fontsUsedInSubtree(child, 0).find((f) => !sandbox.figma.__loadedFonts.has(`${f.family}::${f.style}`));
      if (missing) throw new Error(`in appendChild: unloaded font "${missing.family} ${missing.style}". Please call figma.loadFontAsync({ family: "${missing.family}", style: "${missing.style}" }) and await the returned promise first.`);
      // Mirrors real Figma: appendChild REPARENTS — it removes the node from wherever it
      // currently lives before adding it here. Without this, a node moved from page A to
      // page B would appear to exist in BOTH, which is exactly wrong for a test asserting a
      // source page's child count stays put.
      if (child.parent && Array.isArray(child.parent.children)) {
        const oldIndex = child.parent.children.indexOf(child);
        if (oldIndex !== -1) child.parent.children.splice(oldIndex, 1);
      }
      child.parent = node; node.children.push(child); return child;
    },
    resizeWithoutConstraints(w, h) { node.width = w; node.height = h; },
    loadAsync: async () => {},
    // Mirrors real Figma: SceneNode.clone() deep-clones the ENTIRE subtree (so a screen's
    // nested TEXT nodes — and the fonts they use — survive into the clone, exactly like the
    // real appendChild font gate needs to see), and inserts the new node as a SIBLING of the
    // original, in the same parent, immediately — it is NOT left detached. This matters for
    // testCreateMigrationPackRemovesOrphanClonesAndReusesFontCache below: a caller that clones
    // a node, decides it can't use the clone (e.g. a font that still can't be loaded), and
    // simply abandons it without calling remove() leaves a real, visible duplicate sitting on
    // the source page.
    clone() {
      const cloned = cloneNodeDeep(node);
      if (node.parent) {
        const index = node.parent.children.indexOf(node);
        cloned.parent = node.parent;
        node.parent.children.splice(index + 1, 0, cloned);
      }
      return cloned;
    },
    remove() {
      if (node.parent) {
        const index = node.parent.children.indexOf(node);
        if (index !== -1) node.parent.children.splice(index, 1);
        node.parent = null;
      }
    },
    getStyledTextSegments() { return opts.fontSegments || []; },
    // Mirrors TextNode.setRangeFontName: swaps the font used by the range [start, end) —
    // matched here by start/end since the fixtures below give each segment its own range —
    // and records every call so tests can assert exactly what got substituted.
    setRangeFontName(start, end, font) {
      node.__fontSubstitutions = node.__fontSubstitutions || [];
      node.__fontSubstitutions.push({ start, end, font });
      // Mutate the SAME array in place (rather than reassigning opts.fontSegments to a new
      // array) so node.__fontSegments — captured by reference at creation time and read by
      // the fake appendChild's font gate below — sees the substitution too.
      if (Array.isArray(opts.fontSegments)) {
        opts.fontSegments.forEach((seg, i) => {
          if (seg.start === start && seg.end === end) opts.fontSegments[i] = { ...seg, fontName: font };
        });
      }
    }
  };
  if (opts.absoluteBoundingBox) node.absoluteBoundingBox = opts.absoluteBoundingBox;
  if (opts.absoluteRenderBounds) node.absoluteRenderBounds = opts.absoluteRenderBounds;
  if (Array.isArray(opts.fontSegments)) node.__fontSegments = opts.fontSegments;
  if (opts.description !== undefined) node.description = opts.description;
  if (opts.componentPropertyDefinitions !== undefined) node.componentPropertyDefinitions = opts.componentPropertyDefinitions;
  if (opts.publishStatus !== undefined) node.getPublishStatusAsync = async () => opts.publishStatus;
  // opts.mainComponent simulates an INSTANCE's link to its real master component (or `null`/
  // omitted to simulate an unresolved instance) — the ground truth collectInstanceAudit reads.
  if (opts.mainComponent !== undefined) node.getMainComponentAsync = async () => opts.mainComponent;
  // opts.stale simulates a node whose underlying Figma document node was removed/became
  // invalid between being read and being touched again (concurrent edit, already-moved
  // stale reference, etc.) — Figma throws "the node with id ... does not exist" the moment
  // ANY property on it is read or written.
  if (opts.stale) {
    const err = () => { throw new Error(`in set_x: The node with id "${node.id}" does not exist`); };
    Object.defineProperty(node, 'x', { get: err, set: err });
    Object.defineProperty(node, 'width', { get: err });
  } else {
    node.width = opts.width || 100;
  }
  return node;
}

const nodeRegistry = new Map();
let lastPosted = null;
const sandbox = {
  console,
  __html__: '',
  figma: {
    showUI() {},
    ui: { onmessage: null, postMessage: (msg) => { lastPosted = msg; } },
    clientStorage: {
      __store: new Map(),
      getAsync(key) { return Promise.resolve(this.__store.has(key) ? this.__store.get(key) : undefined); },
      setAsync(key, value) { this.__store.set(key, value); return Promise.resolve(); }
    },
    notify() {},
    closePlugin() {},
    createSection: () => makeNode('SECTION', 'Section'),
    createPage: () => makeNode('PAGE', 'Page'),
    createText: () => makeNode('TEXT', 'Text'),
    __loadedFonts: new Set(),
    loadFontAsync: async (font) => { sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`); },
    getNodeByIdAsync: async (id) => nodeRegistry.get(id) || null,
    setCurrentPageAsync: async (page) => { sandbox.figma.currentPage = page; },
    viewport: { center: { x: 0, y: 0 }, scrollAndZoomIntoView() {} },
    fileKey: 'test-file-key',
    root: { name: 'Test File', children: [] },
    currentPage: { name: 'Page', selection: [] }
  }
};
vm.createContext(sandbox);
vm.runInContext(
  `${code}\nthis.__exports = { collectOrganizable, ensureBilingualSection, ensureHubFunctionSection, ensurePageFunctionSection, organizeHubModuleSection, adoptLegacyTopLevelAssets, flattenHubPageToFunctions, layoutPermanentFunctionSection, familyAssets, variantGroupKey, nodeVisualMetrics, isLegacyPackedFunctionWrapper, pruneEmptyGeneratedWrappers, kebabCase, findDuplicateCanonicalIds, migrationScore, writeMetadata, readMetadata, destinationFor, normalizeAliasList, relevantAliasEntries, metadataForReviewItem, validateReview, applyOrganization, validateOrganizationItems, isMarkedDuplicateItemData, isMarkedDuplicateIntakeItem, governanceIssueLabel, analyzeAssetGovernance, buildFileDirectoryModel, buildFileDirectoryIndex, buildCompactDirectoryIndexFromModel, isHubAssetPageName, layoutChildren, layoutHubPage, balancedColumns, estimateRegularGrid, navigateHub, collectHubLibraryIndex, findExistingMatch, annotateExistingMatches, annotateCanonicalConflicts, loadTextFont, createMigrationPack, buildScreenGroupBaseIds, resolveUniqueCanonicalIds, classifyHubItem, splitDisplayName, buildComponentDescription, buildKnowledgeFiles, collectKnowledgeRecords, collectAllAssetRecords, scanAssetIndex, ownerPage, locateNode, loadLibraryIndex, exportLibraryComponentIndex, collectInstanceAudit, collectNewLocalComponents, auditSelection, buildLibraryIndexMarkdown, collectFontsInSubtree, preloadFontsForSubtree, substituteMissingFontsInSubtree, preloadFontsWithOptionalSubstitution, createMigrationPackBatches, getPackedNodeIds, addPackedNodeIds, renameCanonicalId, updateFunctionSummary, updateFamilyFunctionSummary, relayoutHub, groupScreensByFunction, deriveFunctionLabel, functionGroupLabel, layoutFunctionSection, arrangeGrid, resolveGridLimits, normalizeLayoutMode, arrangeSectionsByLayoutMode, viewportRank, stateRank, inferTheme, inferViewport, inferPageType, inferPageTypeFromNode, classifyScreenInventory, collapseComponentInventory, isScreenCandidate, isNestedAtomicScreenFrame, hasExplicitViewportLabel, normalizeReview, normalizeScreenRole, normalizeReviewViewport, normalizeComponentEvidence, auditReviewStructure, buildMigrationIdentityPlan, validateIdentityPlan, auditHubRecords, buildHubManifest, buildLibraryReadiness, readNativeFigmaExportData, enrichKnowledgeRecordsWithNativeFigma, exportKnowledgeBaseFromManifest, sanitizeKnowledgeRecordsForExport, countEmbeddedEvidenceKeys, sourceNodeIdForRecord, reconcileReviewWithHub, reconciliationToMarkdown, clusterScreens, semanticScreenGroupKey, selectPreviewCandidates, summarizePreviewCoverage, collectComponentUsageEvidence, componentUsageRootId, stableTextHash, inventoryIdentityRows, buildAiReviewChunks, attachReviewContext, reviewChunkInventory, buildReviewBatchExports, reviewCoverage, coverageErrors, mergeReviewBatchPayloads, acceptReviewBatch, buildHubSplitPlan, auditHubSplitPlan, validateHubShardPlan, splitPlanToMarkdown, normalizeRebalancePlan, rebalanceActionsForFile, verifyCleanupAction, clampWindowSize };`,
  sandbox,
  { filename: 'code.js' }
);
const {
  collectOrganizable, ensureBilingualSection, ensureHubFunctionSection, ensurePageFunctionSection, organizeHubModuleSection, adoptLegacyTopLevelAssets, flattenHubPageToFunctions, layoutPermanentFunctionSection, familyAssets, variantGroupKey, nodeVisualMetrics, isLegacyPackedFunctionWrapper, pruneEmptyGeneratedWrappers, kebabCase, findDuplicateCanonicalIds, migrationScore,
  writeMetadata, readMetadata, destinationFor, normalizeAliasList, relevantAliasEntries, metadataForReviewItem, validateReview,
  applyOrganization, validateOrganizationItems, isMarkedDuplicateItemData, isMarkedDuplicateIntakeItem, governanceIssueLabel, analyzeAssetGovernance, buildFileDirectoryModel, buildFileDirectoryIndex, buildCompactDirectoryIndexFromModel, isHubAssetPageName, layoutChildren, layoutHubPage, balancedColumns, estimateRegularGrid, navigateHub, collectHubLibraryIndex, findExistingMatch,
  annotateExistingMatches, annotateCanonicalConflicts, loadTextFont, createMigrationPack, buildScreenGroupBaseIds, resolveUniqueCanonicalIds,
  classifyHubItem, splitDisplayName, buildComponentDescription, buildKnowledgeFiles, collectKnowledgeRecords,
  collectAllAssetRecords, scanAssetIndex, ownerPage, locateNode,
  loadLibraryIndex, exportLibraryComponentIndex, collectInstanceAudit, collectNewLocalComponents, auditSelection, buildLibraryIndexMarkdown,
  collectFontsInSubtree, preloadFontsForSubtree, substituteMissingFontsInSubtree, preloadFontsWithOptionalSubstitution,
  createMigrationPackBatches, getPackedNodeIds, addPackedNodeIds, renameCanonicalId, updateFunctionSummary, updateFamilyFunctionSummary, relayoutHub,
  groupScreensByFunction, deriveFunctionLabel, functionGroupLabel, layoutFunctionSection, arrangeGrid, resolveGridLimits,
  normalizeLayoutMode, arrangeSectionsByLayoutMode, viewportRank, stateRank,
  inferTheme, inferViewport, inferPageType, inferPageTypeFromNode, classifyScreenInventory, collapseComponentInventory,
  isScreenCandidate, isNestedAtomicScreenFrame, hasExplicitViewportLabel,
  normalizeReview, normalizeScreenRole, normalizeReviewViewport, normalizeComponentEvidence,
  auditReviewStructure, buildMigrationIdentityPlan, validateIdentityPlan, auditHubRecords, buildHubManifest, buildLibraryReadiness, readNativeFigmaExportData, enrichKnowledgeRecordsWithNativeFigma, exportKnowledgeBaseFromManifest, sanitizeKnowledgeRecordsForExport, countEmbeddedEvidenceKeys,
  sourceNodeIdForRecord, reconcileReviewWithHub, reconciliationToMarkdown,
  clusterScreens, semanticScreenGroupKey, selectPreviewCandidates, summarizePreviewCoverage,
  collectComponentUsageEvidence, componentUsageRootId,
  stableTextHash, inventoryIdentityRows, buildAiReviewChunks, attachReviewContext, reviewChunkInventory,
  buildReviewBatchExports, reviewCoverage, coverageErrors, mergeReviewBatchPayloads, acceptReviewBatch,
  buildHubSplitPlan, auditHubSplitPlan, validateHubShardPlan, splitPlanToMarkdown, normalizeRebalancePlan, rebalanceActionsForFile, verifyCleanupAction, clampWindowSize
} = sandbox.__exports;

function assert(condition, message) {
  if (!condition) throw new Error(`✗ ${message}`);
  console.log(`✓ ${message}`);
}

// --- v1.1.22 executable five-file rebalance and safe cleanup plans --------------------------
(function testRebalancePlanNormalizationAndFileFiltering() {
  const plan = {
    format: 'backoffice-design-hub-five-file-rebalance-plan',
    schemaVersion: 1,
    actions: [
      { familyId: 'event-list', fromFile: 'ref-01', toFile: 'ref-04', action: 'move-family', variants: 6 },
      { familyId: 'event-list', fromFile: 'ref-01', toFile: 'ref-04', action: 'move-family', variants: 6 },
      { familyId: 'account-detail', fromFile: 'ref-02', toFile: 'core', action: 'move-family', variants: 1 },
      { familyId: '', fromFile: 'ref-01', toFile: 'ref-03' }
    ]
  };
  const normalized = normalizeRebalancePlan(plan);
  assert(normalized.actions.length === 2, '重整計畫應去除完全重複與缺少 familyId 的動作');
  const current = rebalanceActionsForFile(plan, 'ref-01');
  assert(current.length === 1 && current[0].familyId === 'event-list' && current[0].toFile === 'ref-04', '遷移工作區應只保留目前來源檔案的動作');
})();

(function testInvalidRebalancePlanIsRejected() {
  let rejected = false;
  try { normalizeRebalancePlan({ format: 'other', actions: [] }); } catch (_) { rejected = true; }
  assert(rejected, '不是 five-file-rebalance-plan 的 JSON 應被拒絕');
})();

(function testCleanupRequiresExactManifestCoverage() {
  const exact = verifyCleanupAction({
    variants: 2,
    sourceCanonicalIds: ['event-list-desktop-light', 'event-list-mobile-light'],
    targetCanonicalIds: ['event-list-mobile-light', 'event-list-desktop-light', 'event-list-tablet-light']
  });
  assert(exact.complete && exact.method === 'canonical-id', '目標 manifest 覆蓋所有 canonicalId 時應允許安全清理');

  const tupleFallback = verifyCleanupAction({
    variants: 2,
    sourceCanonicalIds: ['old-a', 'old-b'],
    targetCanonicalIds: ['new-a', 'new-b'],
    sourceVariantKeys: ['desktop|light|default', 'mobile|light|default'],
    targetVariantKeys: ['mobile|light|default', 'desktop|light|default']
  });
  assert(tupleFallback.complete && tupleFallback.method === 'variant-key', 'canonicalId 不同但 variant tuple 完整時仍可安全清理');

  const countOnly = verifyCleanupAction({ variants: 2, targetVariants: 2 });
  assert(!countOnly.complete && countOnly.method === 'manifest-too-old', '只有 variants 數量相同不得自動清理舊副本');

  const incomplete = verifyCleanupAction({
    sourceCanonicalIds: ['event-list-desktop-light', 'event-list-mobile-light'],
    targetCanonicalIds: ['event-list-desktop-light']
  });
  assert(!incomplete.complete && incomplete.method === 'coverage-mismatch', '目標缺少 canonicalId 時必須阻擋安全清理');
})();

// --- v1.1.15 duplicate automation, node identity, and lightweight file directory --------
(function testStructuredOrganizationConflicts() {
  const rows = [
    { selected: true, nodeId: '15:100', originalName: 'PC', canonicalId: 'event-list-a', canonicalFamilyId: 'event-list', kind: 'screen', viewport: 'desktop', theme: 'light', state: 'default' },
    { selected: true, nodeId: '15:101', originalName: '[DUP] PC', reviewAction: 'duplicate', canonicalId: 'event-list-b', canonicalFamilyId: 'event-list', kind: 'screen', viewport: 'desktop', theme: 'light', state: 'default' }
  ];
  const result = validateOrganizationItems(rows);
  assert(!result.valid && result.conflicts.length === 1, 'variant 重複應回傳可操作的結構化 conflict，而不只是文字錯誤');
  assert(result.conflicts[0].rows[1].nodeId === '15:101' && result.conflicts[0].rows[1].index === 1, 'conflict 應保留精確 node ID 與 Intake 列索引');
  assert(result.conflicts[0].rows[1].safeDuplicate, '原始 duplicate／[DUP] 列應標記為可安全刪除');
})();

(function testReviewActionSurvivesMigrationMetadata() {
  const meta = metadataForReviewItem(
    { canonicalId: 'event-list', nameZh: '事件列表', nameEn: 'Event List', moduleZh: '事件', moduleEn: 'Event' },
    { nodeId: '1:2', canonicalId: 'event-list-mobile', canonicalFamilyId: 'event-list', action: 'duplicate', viewport: 'mobile', theme: 'dark', state: 'default' },
    [],
    'screen'
  );
  assert(meta.reviewAction === 'duplicate', 'Migration Pack metadata 應保留 GPT 的 duplicate action 給 Intake 自動判斷');
})();

(function testSafeDuplicateGuard() {
  assert(isMarkedDuplicateItemData({ originalName: '[DUP] Mobile' }), '[DUP] 名稱應通過安全副本判斷');
  assert(isMarkedDuplicateItemData({ originalName: 'Mobile', reviewAction: 'duplicate' }), '原始 Review duplicate 應通過安全副本判斷');
  assert(!isMarkedDuplicateItemData({ originalName: 'Mobile', reviewAction: 'migrate' }), '一般畫面不得通過刪除安全判斷');
})();

(function testFileDirectoryTree() {
  const markdown = buildFileDirectoryIndex([
    { page: '05_代表畫面 / Reference Screens', moduleZh: '事件管理', moduleEn: 'Event Management', displayNameZh: '事件列表', displayNameEn: 'Event List', canonicalFamilyId: 'event-list', canonicalId: 'event-list-desktop-light', nodeId: '1:1', kind: 'screen', viewport: 'desktop', theme: 'light', state: 'default', status: 'approved', functionSummary: '搜尋、篩選並管理事件。' },
    { page: '05_代表畫面 / Reference Screens', moduleZh: '事件管理', moduleEn: 'Event Management', displayNameZh: '事件列表', displayNameEn: 'Event List', canonicalFamilyId: 'event-list', canonicalId: 'event-list-mobile-dark', nodeId: '1:2', kind: 'screen', viewport: 'mobile', theme: 'dark', state: 'empty', status: 'approved', functionSummary: '搜尋、篩選並管理事件。' }
  ], 'Reference Screens 04');
  assert(markdown.includes('## 05_代表畫面 / Reference Screens（1 個功能／2 筆資產）'), '功能地圖應依 Page 摘要 family 與資產數');
  assert(markdown.includes('### 事件管理 / Event Management（1 個功能／2 筆）'), '功能地圖應依模組建立第二層');
  assert(markdown.includes('事件列表 / Event List（2 個 variants）'), '同 family variants 應合併成一個人類可讀功能項目');
  assert(markdown.includes('裝置 desktop、mobile') && markdown.includes('Theme dark、light') && markdown.includes('State default、empty'), '功能地圖應保留 family 覆蓋摘要');
  assert(markdown.includes('↗ 開啟代表畫面') && !markdown.includes('node 1:2'), '畫布目錄應以可點擊入口取代大量 node ID 技術清單');
})();

(function testCompactCanvasDirectoryAndShardedPages() {
  const model = buildFileDirectoryModel([
    { page: '04_功能元件 / Feature Components · 分頁 2', moduleZh: '事件管理', moduleEn: 'Event Management', displayNameZh: '事件篩選器', displayNameEn: 'Event Filter', canonicalFamilyId: 'event-filter', canonicalId: 'event-filter-default', nodeId: 'compact:1', kind: 'component', viewport: 'unknown', theme: 'variables', state: 'default', status: 'approved', aiUsage: 'allowed', functionSummary: '篩選事件。' }
  ]);
  const compact = buildCompactDirectoryIndexFromModel(model, 'Core Components Hub', { fileCode: 'core', fileRole: 'core-components', scopeSummary: '正式核心元件' });
  assert(compact.includes('04_功能元件 / Feature Components · 分頁 2（1 功能／1 資產）'), '精簡 Guide 應保留分頁後的 Page 摘要');
  assert(compact.includes('事件管理 / Event Management：1 功能／1 資產'), '精簡 Guide 應保留模組摘要與數量');
  assert(!compact.includes('event-filter-default') && !compact.includes('↗ 開啟代表畫面'), 'Guide 畫布不得再展開每個 Family／variant 明細');
  assert(isHubAssetPageName('04_功能元件 / Feature Components · 分頁 2'), '分頁後的正式 Hub Page 必須繼續被資產掃描與排版辨識');
  assert(!isHubAssetPageName('06_待整理 / Intake · 分頁 2'), 'Intake 分頁不應被誤認為正式資產 Page');
})();

(function testGovernanceQueueAnnotation() {
  const result = analyzeAssetGovernance([
    { page: '06_待整理 / Intake', kind: 'screen', canonicalId: 'event-list', canonicalFamilyId: 'event-list', nodeId: 'g:1', viewport: 'unknown', theme: 'unknown', state: 'default', status: 'candidate', reviewStatus: 'needs-review' },
    { page: '05_代表畫面 / Reference Screens', kind: 'screen', canonicalId: 'event-detail', canonicalFamilyId: 'event-detail', nodeId: 'g:2', viewport: 'desktop', theme: 'light', state: 'default', status: 'approved', aiUsage: 'allowed', functionSummary: '檢視事件詳細資料。' }
  ]);
  const pending = result.records.find((record) => record.nodeId === 'g:1');
  assert(result.summary.affected === 1 && result.summary.healthy === 1, '治理分析應分開統計完整與待處理資產');
  assert(pending.governanceIssues.some((issue) => issue.code === 'missing-function-summary') && pending.governanceIssues.some((issue) => issue.code === 'still-in-intake'), '治理佇列應精確標記缺說明與仍在 Intake 的資產');
})();

(function testConfirmedMultiDeviceIsNotPending() {
  const result = analyzeAssetGovernance([
    { page: '05_代表畫面 / Reference Screens', kind: 'screen', canonicalId: 'inventory-showcase', canonicalFamilyId: 'inventory-showcase', nodeId: 'g:multi', viewport: 'unknown', viewportScope: 'multi-device', theme: 'light', state: 'component-showcase', status: 'approved', aiUsage: 'allowed', functionSummary: '同時展示多種裝置的庫存管理功能。', reviewStatus: 'reviewed' }
  ]);
  const record = result.records[0];
  assert(!record.governanceIssues.some((issue) => issue.code === 'unknown-viewport'), '已人工確認為複數裝置的畫面不應繼續顯示「裝置待確認」');
  assert(result.summary.affected === 0, '只有已確認的複數裝置範圍時，資產應離開待處理佇列');
})();

// --- v1.1.14 low-memory split planning and resizable window -----------------------------
(function testHubSplitPlanKeepsFamiliesAtomicAndComplete() {
  const records = [
    { kind: 'screen', canonicalId: 'inventory-list-desktop-light', canonicalFamilyId: 'inventory-list', nodeId: '1:1', nodeName: 'Inventory list desktop', moduleZh: '庫存', moduleEn: 'Inventory', viewport: 'desktop', theme: 'light' },
    { kind: 'screen', canonicalId: 'inventory-list-mobile-light', canonicalFamilyId: 'inventory-list', nodeId: '1:2', nodeName: 'Inventory list mobile', moduleZh: '庫存', moduleEn: 'Inventory', viewport: 'mobile', theme: 'light' },
    { kind: 'screen', canonicalId: 'inventory-detail-desktop-light', canonicalFamilyId: 'inventory-detail', nodeId: '2:1', nodeName: 'Inventory detail', moduleZh: '庫存', moduleEn: 'Inventory', viewport: 'desktop', theme: 'light' },
    { kind: 'screen', canonicalId: 'merchant-list-desktop-light', canonicalFamilyId: 'merchant-list', nodeId: '3:1', nodeName: 'Merchant list', moduleZh: '商戶', moduleEn: 'Merchant', viewport: 'desktop', theme: 'light' },
    { kind: 'component', canonicalId: 'button-primary', canonicalFamilyId: 'button', nodeId: '4:1', nodeName: 'Button' }
  ];
  const plan = buildHubSplitPlan(records, 2, { sourceFileName: 'Large Hub' });
  assert(plan.audit.valid, `分檔計畫應通過完整性稽核，實際錯誤：${JSON.stringify(plan.audit.errors)}`);
  assert(plan.summary.assets === 4 && plan.summary.families === 3, '分檔只應納入 screen，並正確統計 family');
  const owners = plan.shards.filter((shard) => shard.families.some((family) => family.canonicalFamilyId === 'inventory-list'));
  assert(owners.length === 1, '同一 canonicalFamilyId 的 Desktop/Mobile 必須完整留在同一分檔');
  const assigned = plan.shards.flatMap((shard) => shard.families.flatMap((family) => family.canonicalIds));
  assert(new Set(assigned).size === 4, '每個 screen canonicalId 應剛好被分配一次');
  assert(/同一 canonicalFamilyId/.test(splitPlanToMarkdown(plan)), '分檔 Markdown 必須明確寫出 family 不可拆分規則');

  const target = plan.shards[0];
  const expectedRecords = target.families.flatMap((family) => family.canonicalIds.map((canonicalId) => ({ kind: 'screen', canonicalId })));
  const ok = validateHubShardPlan(plan, target.shardId, expectedRecords);
  assert(ok.valid, '新檔內容與該 shard 計畫完全相符時應核對通過');
  const incomplete = validateHubShardPlan(plan, target.shardId, expectedRecords.slice(1));
  assert(!incomplete.valid && incomplete.missing.length === 1, '新檔漏複製一筆時必須阻擋並列出 missing canonicalId');
})();

(function testWindowSizeClamping() {
  const minimum = clampWindowSize(100, 100);
  const maximum = clampWindowSize(5000, 5000);
  assert(minimum.width === 380 && minimum.height === 560, '自由縮放仍應保留可操作的最小視窗尺寸');
  assert(maximum.width === 1180 && maximum.height === 1100, '自由縮放應限制合理最大值，避免視窗超出螢幕');
})();

// --- v1.1 inference and reconciliation rules -------------------------------------------
(function testNearestAncestorMetadataAndNoTabletListFalsePositive() {
  const broad = makeNode('SECTION', 'Light / Dark · Desktop Tablet Mobile');
  const darkMobile = makeNode('SECTION', 'Dark Mobile');
  const screen = makeNode('FRAME', '事件編輯', { width: 390, height: 844 });
  broad.appendChild(darkMobile); darkMobile.appendChild(screen);
  assert(inferTheme(screen, []) === 'dark', `最近的明確 Theme 應優先，實際 ${inferTheme(screen, [])}`);
  assert(inferViewport(screen, 'screen') === 'mobile', `最近的裝置標籤應優先，實際 ${inferViewport(screen, 'screen')}`);
  const tinyComponent = makeNode('COMPONENT', 'Tag', { width: 120, height: 32 });
  assert(inferViewport(tinyComponent, 'component') === 'unknown', '小尺寸元件不應因寬度被誤判成 mobile');
  assert(inferPageType('Tablet', []) === 'Other', 'Tablet 不應因包含 table 字串而被誤判成 List');
})();

(function testRawVsReviewCompaction() {
  const screens = [
    { nodeId: 'sec:1', type: 'SECTION', kind: 'screen', name: '新增事件', parentPath: 'Page / 新增事件' },
    { nodeId: 'frame:1', type: 'FRAME', kind: 'screen', name: 'Light PC', parentPath: 'Page / 新增事件 / Light PC' },
    { nodeId: 'flow:1', type: 'SECTION', kind: 'screen', name: 'User Flow', parentPath: 'Page / User Flow' }
  ];
  const classified = classifyScreenInventory(screens);
  assert(classified.find((x) => x.nodeId === 'sec:1').role === 'container', '包含正式畫面的外層 Section 應標為 container');
  assert(classified.find((x) => x.nodeId === 'flow:1').role === 'supporting-artifact', 'User Flow 應標為 supporting-artifact');
  const set = { nodeId: 'set:1', type: 'COMPONENT_SET', name: 'Button', viewportHint: 'unknown' };
  const child = { nodeId: 'comp:1', type: 'COMPONENT', name: 'State=Default', parentNodeId: 'set:1', parentType: 'COMPONENT_SET', viewportHint: 'unknown' };
  const compact = collapseComponentInventory([set, child]);
  assert(compact.length === 1 && compact[0].childVariantCount === 1, 'Component Set 子 Variant 不應重複成為 AI 審查項目');
  assert(compact[0].childVariantNodeIds[0] === 'comp:1', 'Component Set 應保留子 Variant 摘要');
})();

(function testNestedDeviceSectionsExposeAtomicScreensOnly() {
  const feature = makeNode('SECTION', '事件管理列表');
  const state = makeNode('SECTION', '未上架');
  const device = makeNode('SECTION', 'Light--PC');
  const screenA = makeNode('FRAME', 'Default', { width: 1440, height: 900 });
  const screenB = makeNode('FRAME', 'Modal Open', { width: 1440, height: 900 });
  const internalTable = makeNode('FRAME', 'Table Content', { width: 1200, height: 620 });
  feature.appendChild(state); state.appendChild(device); device.appendChild(screenA); device.appendChild(screenB); screenA.appendChild(internalTable);
  assert(isScreenCandidate(screenA, 3) && isScreenCandidate(screenB, 3), '深層裝置 Section 下的每張完整 Frame 都應進入 Inventory');
  assert(!isScreenCandidate(internalTable, 4), '完整畫面內部的 Table/Card Frame 不應被誤當成另一張產品畫面');
  assert(hasExplicitViewportLabel('Dark--Mobile') && hasExplicitViewportLabel('Light Tablet'), '裝置 Section 名稱應能辨識 PC/Tablet/Mobile');
  const classified = classifyScreenInventory([
    { nodeId: 'device:1', type: 'SECTION', name: 'Light--PC', parentPath: 'Page / Feature / Light--PC' },
    { nodeId: 'screen:a', type: 'FRAME', name: 'Default', parentPath: 'Page / Feature / Light--PC / Default' },
    { nodeId: 'screen:b', type: 'FRAME', name: 'Modal Open', parentPath: 'Page / Feature / Light--PC / Modal Open' }
  ]);
  assert(classified[0].role === 'container', '包含原子子畫面的裝置 Section 應歸為 container，不再交給 AI 當成多畫面產品頁');
})();

(function testAiReviewCompatibilityNormalization() {
  const normalized = normalizeReview({
    schemaVersion: 2,
    feature: { pageType: 'List' },
    screens: [
      { nodeId: 'showcase:1', action: 'skip', role: 'state-showcase', viewport: 'multi-device' },
      { nodeId: 'fragment:1', action: 'skip', role: 'screen-fragment', viewport: 'responsive' }
    ],
    components: [
      { nodeId: 'component:1', action: 'migrate', reason: '已使用 75 次；可重用' },
      { nodeId: 'component:2', action: 'candidate', reason: '只使用 1 次；需確認' }
    ]
  });
  assert(normalized.screens.every((row) => row.role === 'supporting-artifact'), 'GPT 自創的 showcase/fragment role 應安全歸為 supporting-artifact，而不是 product-screen');
  assert(normalized.screens.every((row) => row.viewport === 'unknown'), 'multi-device/responsive 展示稿應正規化為 schema 合法的 unknown viewport');
  assert(normalized.components[0].evidence[0].includes('已使用 75 次'), 'v1.1.0 遺漏的 component evidence 應由既有分類 reason 相容補齊');
  assert(normalized.components[1].needsHumanReview === true, '沒有明確 needsHumanReview 的 candidate 元件應預設要求人工確認');
  assert(normalizeScreenRole('totally-new-role', 'keep') === 'unknown', '未知 role 的保留畫面不可被默默升級成 product-screen');
  assert(normalizeReviewViewport('not-a-device') === 'not-a-device', '真正未知且無法正規化的 viewport 應保留給驗證器報錯');
  assert(code.includes('不可自創 multi-device') && code.includes('逐筆確認 components 都有 confidence'), '新版 GPT Prompt 應明確限制 viewport/role 並要求元件證據欄位');
  assert(code.includes('canonicalFamilyId|viewport|theme|state') && code.includes('expanded/collapsed'), 'GPT Prompt 應在輸出前強制檢查 variant tuple，並辨識展開/收合狀態');
})();

(function testMissingDarkRequiresExplicitSplit() {
  const lightOnly = auditReviewStructure({ screens: [{ nodeId: '1', action: 'keep', canonicalFamilyId: 'family', viewport: 'desktop', theme: 'light', state: 'default' }] });
  assert(!lightOnly.warnings.some((x) => /缺少 dark/.test(x)), '只有 light、尚未明確拆 Theme 的 family 不應報 missing-dark');
  const explicitSplit = auditReviewStructure({ screens: [
    { nodeId: '1', action: 'keep', canonicalFamilyId: 'family', viewport: 'desktop', theme: 'light', state: 'default' },
    { nodeId: '2', action: 'variant', canonicalFamilyId: 'family', viewport: 'desktop', theme: 'dark', state: 'default' },
    { nodeId: '3', action: 'variant', canonicalFamilyId: 'family', viewport: 'tablet', theme: 'light', state: 'default' }
  ] });
  assert(explicitSplit.warnings.some((x) => /tablet.*缺少 dark/.test(x)), '已有明確 light/dark 分流後，才應指出 tablet 缺少 dark');
  const duplicateTuple = auditReviewStructure({ screens: [
    { nodeId: 'a', action: 'variant', canonicalFamilyId: 'list', viewport: 'mobile', theme: 'light', state: 'default' },
    { nodeId: 'b', action: 'variant', canonicalFamilyId: 'list', viewport: 'mobile', theme: 'light', state: 'default' }
  ] });
  assert(duplicateTuple.errors.some((x) => /expanded\/collapsed.*duplicate/.test(x)), 'tuple 重複錯誤應直接提示改 state 或標 duplicate');
})();

(function testManifestAndPatternIndex() {
  const records = [
    { nodeId: 's:1', nodeName: 'List', page: 'Screens', kind: 'screen', canonicalId: 'list-desktop', canonicalFamilyId: 'list', viewport: 'desktop', theme: 'light', state: 'default', sourceLayer: 'feature' },
    { nodeId: 'c:1', nodeName: 'Filter', page: 'Components', kind: 'component', canonicalId: 'filter', canonicalFamilyId: 'filter', viewport: 'unknown', theme: 'variables', state: 'default', sourceLayer: 'shared-pattern' }
  ];
  const files = buildKnowledgeFiles(records, []);
  assert(Boolean(files['hub-manifest.json']) && JSON.parse(files['hub-manifest.json']).schemaVersion === 2, '智庫應包含 schema v2 的 hub-manifest.json');
  assert(Boolean(files['review-queue.md']), '智庫應包含只列待確認項目的 review-queue.md');
  assert(!files['pattern-index.md'].includes('list-desktop') && files['pattern-index.md'].includes('filter'), 'pattern-index.md 應只收 component，不應混入 screen');
})();

// --- collectOrganizable: no over-capture of internal structure, no silent drop ---
(function testCollectOrganizable() {
  const packSection = makeNode('SECTION', '📦 事件管理 / Event Management');
  writeMetadata(packSection, { kind: 'migration-pack', canonicalId: '', displayNameZh: '事件管理', displayNameEn: 'Event Management' });

  const screensDesktop = makeNode('SECTION', 'Screens / Desktop');
  packSection.appendChild(screensDesktop);
  const screenFrame = makeNode('FRAME', '事件管理列表 / Event List');
  writeMetadata(screenFrame, { kind: 'screen', canonicalId: 'event-management-list', displayNameZh: '事件管理列表', displayNameEn: 'Event List' });
  screensDesktop.appendChild(screenFrame);
  // Internal structure of the screen — must NOT be individually collected.
  const innerCard = makeNode('FRAME', 'Card');
  screenFrame.appendChild(innerCard);
  const innerButton = makeNode('COMPONENT', 'Button');
  innerCard.appendChild(innerButton);

  const componentsGroup = makeNode('SECTION', 'Components');
  packSection.appendChild(componentsGroup);
  const statusComponent = makeNode('COMPONENT', '事件狀態 / Event Status');
  writeMetadata(statusComponent, { kind: 'component', canonicalId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status' });
  componentsGroup.appendChild(statusComponent);

  // Simulates a raw paste directly into Intake, with no Migration Pack metadata at all.
  const manualFrame = makeNode('FRAME', '手動貼入的畫面');

  const output = [];
  collectOrganizable(packSection, output, 0);
  collectOrganizable(manualFrame, output, 0);

  const ids = output.map((entry) => entry.node.id).sort();
  const expected = [screenFrame.id, statusComponent.id, manualFrame.id].sort();
  assert(ids.length === 3, `collectOrganizable 應只回傳 3 個項目，實際 ${ids.length}`);
  assert(JSON.stringify(ids) === JSON.stringify(expected), 'collectOrganizable 應回傳 screen、component 與手動貼入的項目');
  assert(!output.some((entry) => entry.node.id === innerCard.id), 'collectOrganizable 不應把畫面內部的 Frame 當成獨立項目');
  assert(!output.some((entry) => entry.node.id === innerButton.id), 'collectOrganizable 不應把畫面內部的 Component 當成獨立項目');
  assert(!output.some((entry) => entry.node.id === packSection.id), 'collectOrganizable 不應把 Migration Pack 外層 Section 當成獨立項目');
})();

// --- v1.1.7 regression: its function sections had arbitrary names and no wrapper metadata.
// Because they sat directly under a migration-pack, Intake must still descend through them
// instead of returning one giant Section as a single screen. ---
(function testCollectOrganizableDescendsLegacyPackFunctionSection() {
  const pack = makeNode('SECTION', '📦 新增事件 / Create Event');
  writeMetadata(pack, { kind: 'migration-pack', canonicalId: 'create-event' });
  const legacyFunctionWrapper = makeNode('SECTION', 'Create Timeline Event');
  const desktop = makeNode('FRAME', 'Desktop Light');
  writeMetadata(desktop, { kind: 'screen', canonicalId: 'create-event-desktop-light', canonicalFamilyId: 'create-event', viewport: 'desktop', theme: 'light', state: 'default' });
  const mobile = makeNode('FRAME', 'Mobile Light');
  writeMetadata(mobile, { kind: 'screen', canonicalId: 'create-event-mobile-light', canonicalFamilyId: 'create-event', viewport: 'mobile', theme: 'light', state: 'default' });
  legacyFunctionWrapper.appendChild(desktop); legacyFunctionWrapper.appendChild(mobile); pack.appendChild(legacyFunctionWrapper);
  const output = [];
  collectOrganizable(pack, output, 0);
  assert(output.length === 2, `舊版 Pack 的功能外框應展開為內部 2 張真實畫面，實際 ${output.length}`);
  assert(output.some((x) => x.node === desktop) && output.some((x) => x.node === mobile), 'Intake 應回傳真實 Desktop/Mobile 節點，不是外層功能 Section');
  assert(!output.some((x) => x.node === legacyFunctionWrapper), '舊版無 metadata 的 Pack 功能外框不可再被誤當成單一產品畫面');
})();

(function testPruneOnlyEmptyGeneratedWrappers() {
  const intake = makeNode('PAGE', '06_待整理 / Intake');
  const emptyPack = makeNode('SECTION', '📦 已完成');
  writeMetadata(emptyPack, { kind: 'migration-pack', canonicalId: 'done' });
  const emptyGroup = makeNode('SECTION', 'Empty Function');
  writeMetadata(emptyGroup, { kind: 'function-section', canonicalFamilyId: 'empty' });
  emptyPack.appendChild(emptyGroup); intake.appendChild(emptyPack);
  const pendingPack = makeNode('SECTION', '📦 尚待確認');
  writeMetadata(pendingPack, { kind: 'migration-pack', canonicalId: 'pending' });
  const pendingGroup = makeNode('SECTION', 'Pending Function');
  writeMetadata(pendingGroup, { kind: 'function-section', canonicalFamilyId: 'pending-family' });
  const pendingAsset = makeNode('FRAME', '需要人工確認的畫面');
  writeMetadata(pendingAsset, { kind: 'screen', canonicalId: 'pending-screen' });
  pendingGroup.appendChild(pendingAsset); pendingPack.appendChild(pendingGroup); intake.appendChild(pendingPack);
  const removed = pruneEmptyGeneratedWrappers(intake);
  assert(removed === 2, `空功能外框與隨後變空的 Pack 應一起清理，實際 ${removed}`);
  assert(!intake.children.includes(emptyPack), '完全沒有內容的已完成 Pack 應從 Intake 移除');
  assert(intake.children.includes(pendingPack) && pendingGroup.children.includes(pendingAsset), '仍含未勾選／待確認資產的 Pack 必須完整保留');
})();

// --- ensureBilingualSection: stable moduleId prevents Hub fragmentation ---
(function testEnsureBilingualSection() {
  const page = makeNode('PAGE', '04_功能元件 / Feature Components');
  const first = ensureBilingualSection(page, '事件管理', 'Event Management');
  const second = ensureBilingualSection(page, '事件管理', 'event management');
  assert(first === second, 'ensureBilingualSection 對相同模組（僅英文大小寫不同）應重用同一個 Section');
  assert(page.children.length === 1, 'ensureBilingualSection 不應建立重複的模組 Section');
})();

// --- findDuplicateCanonicalIds: canonicalId is now guaranteed unique per Hub node at
// Migration Pack creation time (see resolveUniqueCanonicalIds below), so a repeat found here
// always means something genuinely needs attention — plain counting is correct again. ---
(function testDuplicateCanonicalIds() {
  const dups = findDuplicateCanonicalIds([
    { canonicalId: 'event-status' },
    { canonicalId: 'event-status' },
    { canonicalId: 'event-management-list' }
  ]);
  assert(JSON.stringify(dups) === JSON.stringify(['event-status']), 'findDuplicateCanonicalIds 應偵測重複的 canonicalId');

  const noDup = findDuplicateCanonicalIds([
    { canonicalId: 'event-management-list-desktop' },
    { canonicalId: 'event-management-list-tablet' },
    { canonicalId: 'event-management-list-mobile' }
  ]);
  assert(noDup.length === 0, '已各自獨立的 canonicalId 不應被判定為重複');
})();

// --- resolveUniqueCanonicalIds: guards the deeper root cause behind the user's second real
// GPT payload — ALL screens grouped under one canonicalNodeId, covering 3 functional contexts
// (已上架/未上架/待結算) × 2 themes (light/dark), with several sharing the exact same
// viewport+state (e.g. 6 different screens all "desktop/default") because the schema has no
// field for theme or "which functional variant". Every node must still end up with a UNIQUE
// canonicalId, with the shared "intended" id preserved as familyId. ---
const testResolveUniqueCanonicalIdsDisambiguatesSameViewportState = (async function () {
  const items = [
    { nodeId: 'n:published-light-desktop', canonicalId: 'event-management-list', viewport: 'desktop', state: 'default' },
    { nodeId: 'n:published-dark-desktop', canonicalId: 'event-management-list', viewport: 'desktop', state: 'default' },
    { nodeId: 'n:unpublished-light-desktop', canonicalId: 'event-management-list', viewport: 'desktop', state: 'default' },
    { nodeId: 'n:settlement-light-desktop', canonicalId: 'event-management-list', viewport: 'desktop', state: 'default' }
  ];
  const resolved = await resolveUniqueCanonicalIds(items);
  const ids = items.map((i) => resolved.get(i.nodeId).canonicalId);
  assert(new Set(ids).size === ids.length, `viewport+state 相同時仍應各自得到唯一 canonicalId，實際 ${JSON.stringify(ids)}`);
  assert(ids.every((id) => id.startsWith('event-management-list')), '消歧義後的 canonicalId 仍應以原始共用 id 為字首，方便辨識來源');
  assert(items.every((i) => resolved.get(i.nodeId).familyId === 'event-management-list'), 'familyId 應保留原始共用的 canonicalId，供 AI/MCP 找出同一 family 的其他 variants');

  // Component-level counterpart: event-more-actions-dialog deliberately assigned to TWO
  // different "action: migrate" components (published vs. unpublished) with zero
  // distinguishing fields at all (no viewport/state on components either).
  const componentItems = [
    { nodeId: 'comp:published-dialog', canonicalId: 'event-more-actions-dialog' },
    { nodeId: 'comp:unpublished-dialog', canonicalId: 'event-more-actions-dialog' }
  ];
  const resolvedComponents = await resolveUniqueCanonicalIds(componentItems);
  const componentIds = componentItems.map((i) => resolvedComponents.get(i.nodeId).canonicalId);
  assert(new Set(componentIds).size === 2, `兩個共用 canonicalId、彼此完全沒有區分欄位的元件仍應各自得到唯一 canonicalId，實際 ${JSON.stringify(componentIds)}`);
  assert(componentItems.every((i) => resolvedComponents.get(i.nodeId).familyId === 'event-more-actions-dialog'), '元件的 familyId 也應保留原始共用的 canonicalId');
})().catch((err) => {
  console.error('✗ resolveUniqueCanonicalIds 測試失敗:', err);
  process.exitCode = 1;
});

// --- migrationScore: sanity check without the dead usage-count argument ---
(function testMigrationScore() {
  const component = { name: 'Button', type: 'COMPONENT', remote: false, variantOptions: [] };
  const screens = [
    { viewportHint: 'desktop', composition: { topInstances: [{ name: 'Button', count: 1 }] } },
    { viewportHint: 'mobile', composition: { topInstances: [{ name: 'Button', count: 1 }] } }
  ];
  const result = migrationScore(component, screens);
  assert(result.usageCount === 2, `migrationScore 應正確算出跨畫面使用次數，實際 ${result.usageCount}`);
  assert(result.migrationRecommendation === 'migrate', `本地、跨 RWD、多畫面使用的元件應建議 migrate，實際 ${result.migrationRecommendation}`);
})();

(function testMigrationScorePrefersStructuralUsageEvidence() {
  const component = { nodeId: 'set:dialog', name: 'Dialog', type: 'COMPONENT_SET', remote: false, variantOptions: [{ name: 'device' }] };
  const result = migrationScore(component, [], {
    available: true,
    effectiveUsageCount: 6,
    usedByScreenCount: 6,
    usedByViewports: ['desktop', 'tablet', 'mobile'],
    usedByComponentCount: 0
  });
  assert(result.usageCount === 6, `有 Figma 結構證據時不應退回名稱比對的 0 次，實際 ${result.usageCount}`);
  assert(result.usageCountMethod === 'figma-main-component', '元件使用量應標示來自 Figma mainComponent 關係');
  assert(result.migrationRecommendation === 'migrate', '跨 6 個畫面、三種裝置使用的 Component Set 應建議 migrate');
})();

(function testSemanticScreenGroupingUsesFeatureAncestorInsteadOfGenericDeviceName() {
  const screens = [
    { nodeId: 'screen:pc', kind: 'screen', name: 'PC', parentPath: 'Key Screens / 商戶事件發佈 / Light--PC / PC', composition: { fingerprint: 'A', instances: 1 }, textSummary: [], viewportHint: 'desktop', stateHint: 'default' },
    { nodeId: 'screen:tablet', kind: 'screen', name: 'Tablet', parentPath: 'Key Screens / 商戶事件發佈 / Light--Tablet / Tablet', composition: { fingerprint: 'B', instances: 1 }, textSummary: [], viewportHint: 'tablet', stateHint: 'default' },
    { nodeId: 'screen:mobile', kind: 'screen', name: 'Mobile', parentPath: 'Key Screens / 商戶事件發佈 / Dark--Mobile / Mobile', composition: { fingerprint: 'C', instances: 1 }, textSummary: [], viewportHint: 'mobile', stateHint: 'default' }
  ];
  const groups = clusterScreens(screens);
  assert(groups.length === 1, `PC/Tablet/Mobile 的通用節點名應依功能父層合併成 1 批，實際 ${groups.length}`);
  assert(groups[0].members.length === 3, '同一功能父層的三種裝置應全部留在同一語意批次');
})();

(function testPreviewSamplingSpreadsAcrossFamiliesAndLateStates() {
  const candidates = [
    { nodeId: 'a:default', kind: 'screen', name: 'PC', parentPath: 'Root / 功能 A / Light--PC / PC', viewportHint: 'desktop', themeHint: 'light', stateHint: 'default', pageTypeHint: 'List', composition: { fingerprint: 'base' } },
    { nodeId: 'a:duplicate', kind: 'screen', name: 'Tablet', parentPath: 'Root / 功能 A / Light--Tablet / Tablet', viewportHint: 'tablet', themeHint: 'light', stateHint: 'default', pageTypeHint: 'List', composition: { fingerprint: 'base' } },
    { nodeId: 'a:result', kind: 'screen', name: 'Mobile', parentPath: 'Root / 功能 A / Dark--Mobile / Mobile', viewportHint: 'mobile', themeHint: 'dark', stateHint: 'default', pageTypeHint: 'List', composition: { fingerprint: 'result-dialog' } },
    { nodeId: 'b:default', kind: 'screen', name: 'PC', parentPath: 'Root / 功能 B / Light--PC / PC', viewportHint: 'desktop', themeHint: 'light', stateHint: 'default', pageTypeHint: 'Detail', composition: { fingerprint: 'detail' } },
    { nodeId: 'c:error', kind: 'screen', name: 'Mobile', parentPath: 'Root / 功能 C / Dark--Mobile / Mobile', viewportHint: 'mobile', themeHint: 'dark', stateHint: 'error', pageTypeHint: 'Modal', composition: { fingerprint: 'error' } }
  ];
  const groups = clusterScreens(candidates);
  const selected = selectPreviewCandidates(candidates, 4, groups);
  const ids = new Set(selected.map((item) => item.nodeId));
  assert(ids.has('b:default') && ids.has('c:error'), '縮圖額度應先覆蓋不同功能家族，而不是被功能 A 的前幾張吃完');
  assert(ids.has('a:result'), '同一功能中位於後段但 composition 不同的結果狀態應優先於重複 default');
  assert(!ids.has('a:duplicate'), '額度有限時應略過已覆蓋 composition 的近似畫面');
})();

// --- destinationFor sanity (unchanged behaviour, quick regression guard) ---
(function testDestinationFor() {
  assert(destinationFor('internal-core', 'component', 'Sidebar') === '01_內部正式元件 / Internal Components', 'internal-core 應導向 01');
  assert(destinationFor('deprecated', 'screen', 'Old List') === '99_淘汰 / Deprecated', 'deprecated 應導向 99');
})();

// --- aliases: GPT often returns duplicate/legacy relationship objects instead of plain
// strings (e.g. { type:'component', nodeId, canonicalId, reason }). These must not fail
// validation, and must be normalized to readable strings scoped to the right item. ---
(function testAliasRelationObjects() {
  const relationAliases = [
    { type: 'component', nodeId: '4802:189104', canonicalId: 'input-select', reason: 'Dark theme duplicate' },
    { type: 'component', nodeId: '4001:23142', canonicalId: 'published-event-list', reason: 'Mobile RWD alias' },
    '活動列表'
  ];

  const forInputSelect = relevantAliasEntries(relationAliases, { nodeId: '4260:88271', canonicalId: 'input-select' });
  assert(normalizeAliasList(forInputSelect).includes('Dark theme duplicate'), 'relevantAliasEntries 應保留與該元件 canonicalId 相符的別名');
  assert(normalizeAliasList(forInputSelect).includes('活動列表'), '純字串別名應套用到所有項目');
  assert(!normalizeAliasList(forInputSelect).includes('Mobile RWD alias'), 'relevantAliasEntries 不應把不相關元件的別名也帶進來');

  const meta = metadataForReviewItem(
    { nameZh: '事件管理', nameEn: 'Event Management', canonicalId: 'event-management', moduleZh: '事件設置', moduleEn: 'Event Settings', pageType: 'List' },
    { nodeId: '4260:88271', action: 'candidate', nameZh: '輸入加選擇器', nameEn: 'Input and Select', canonicalId: 'input-select', sourceLayer: 'shared-pattern', reason: '通用表單 pattern' },
    relationAliases,
    'component'
  );
  assert(Array.isArray(meta.aliases), 'metadataForReviewItem 產生的 aliases 應為陣列');
  assert(meta.aliases.every((a) => typeof a === 'string'), 'metadataForReviewItem 產生的 aliases 應全部正規化為字串，避免 legacy-naming-map.md 出現 [object Object]');
  assert(meta.aliases.includes('Dark theme duplicate'), 'metadataForReviewItem 應保留與此元件相關的關係別名');
  assert(!meta.aliases.includes('Mobile RWD alias'), 'metadataForReviewItem 不應把其他元件的別名混進來');
})();

// --- findExistingMatch: cross-scan duplicate detection against the Hub library index ---
// Guards against re-scanning a second source page silently recommending migration of a
// screen/component that a PRIOR scan (of a different page) already migrated into the Hub.
(function testFindExistingMatch() {
  const hubIndex = [
    { nodeId: 'hub:1', page: '04_功能元件 / Feature Components', canonicalId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status', kind: 'component', key: 'figma-key-abc', normalizedName: 'event status', fingerprint: 'COMPONENT:1|TEXT:1' },
    { nodeId: 'hub:2', page: '05_代表畫面 / Reference Screens', canonicalId: 'event-list', displayNameZh: '事件列表', displayNameEn: 'Event List', kind: 'screen', key: '', normalizedName: 'event list', fingerprint: 'FRAME:1|TEXT:5|INSTANCE:3' }
  ];

  const byKey = findExistingMatch({ name: 'Event Status (copy)', key: 'figma-key-abc', composition: { fingerprint: 'anything' } }, hubIndex);
  assert(byKey && byKey.canonicalId === 'event-status' && byKey.confidence === 'key', '相同 Figma key 應被判定為同一元件（confidence=key）');

  const byStructure = findExistingMatch({ name: 'Event List', composition: { fingerprint: 'FRAME:1|TEXT:5|INSTANCE:3' } }, hubIndex);
  assert(byStructure && byStructure.canonicalId === 'event-list' && byStructure.confidence === 'name-structure', '名稱與結構皆相符應判定為 name-structure');

  const byNameOnly = findExistingMatch({ name: 'Event List', composition: { fingerprint: 'FRAME:2|TEXT:9' } }, hubIndex);
  assert(byNameOnly && byNameOnly.canonicalId === 'event-list' && byNameOnly.confidence === 'name-only', '僅名稱相符、結構不同應判定為信心較低的 name-only');

  const noMatch = findExistingMatch({ name: '完全不相關的畫面', composition: { fingerprint: 'FRAME:9' } }, hubIndex);
  assert(!noMatch, '無相符項目時不應回傳 match');

  const items = [{ name: 'Event Status (copy)', key: 'figma-key-abc', composition: { fingerprint: 'x' } }];
  annotateExistingMatches(items, hubIndex);
  assert(items[0].existingMatch && items[0].existingMatch.canonicalId === 'event-status', 'annotateExistingMatches 應把 match 寫回項目的 existingMatch 欄位');
})();

// --- annotateCanonicalConflicts: catch a canonicalId already used by a DIFFERENT node ---
(function testAnnotateCanonicalConflicts() {
  const hubIndex = [{ nodeId: 'hub:1', page: '04_功能元件 / Feature Components', canonicalId: 'event-status', normalizedName: 'event status', fingerprint: '' }];
  const items = [
    { nodeId: 'intake:1', canonicalId: 'event-status' },
    { nodeId: 'intake:2', canonicalId: 'brand-new-thing' },
    { nodeId: 'hub:1', canonicalId: 'event-status' }
  ];
  annotateCanonicalConflicts(items, hubIndex);
  assert(items[0].existingCanonicalConflict && items[0].existingCanonicalConflict.page === '04_功能元件 / Feature Components', '已被其他節點使用的 canonicalId 應標記衝突');
  assert(!items[1].existingCanonicalConflict, '未重複的 canonicalId 不應標記衝突');
  assert(!items[2].existingCanonicalConflict, '同一個節點本身不應被判定為與自己衝突');
})();

// --- v1.1.13 review identity, coverage and AI-facing chunking ---------------------------
(function testReviewContextCoverageAndChunks() {
  const makeScreen = (nodeId, name, theme, viewport) => ({
    nodeId, name, parentPath: `Feature / ${theme} / ${viewport} / ${name}`, width: 1600, height: 900,
    viewportHint: viewport, themeHint: theme, stateHint: 'default', semanticGroupKey: 'inventory-sell-control',
    composition: { fingerprint: `FRAME:${nodeId}` }
  });
  const inventory = {
    schemaVersion: 2, generatedAt: '2026-09-10T00:00:00.000Z',
    source: { fileName: 'Inventory', pageName: 'Sell Control', scope: 'selection' },
    summary: {}, groups: [], namingHints: [],
    screens: [makeScreen('s:1', 'PC', 'light', 'desktop'), makeScreen('s:2', 'PC', 'dark', 'desktop'), makeScreen('s:3', 'Mobile', 'light', 'mobile')],
    components: [{ nodeId: 'c:1', name: 'Filter', key: 'key-filter', migrationScore: 90, composition: { fingerprint: 'COMPONENT:1' } }],
    reviewBatches: [
      { batchId: 'screen-family-01', screenNodeIds: ['s:1', 's:2', 's:3'] },
      { batchId: 'component-candidates', type: 'components', componentNodeIds: ['c:1'] }
    ]
  };
  attachReviewContext(inventory, { aiReviewBatchSize: 2 });
  assert(inventory.reviewContext.scanId.startsWith('scan-bdhm-'), '每次 inventory 應帶有可重現的 scanId');
  assert(inventory.reviewContext.expectedScreens.length === 3 && inventory.reviewContext.expectedComponents.length === 1, 'reviewContext 應記錄全部 AI-facing 預期項目');
  // Minimum batch size is intentionally 10; this small fixture therefore creates one screen
  // batch and one component batch while still exercising kind separation.
  assert(inventory.reviewChunks.length === 2, `screen 與 component 應輸出為可獨立審查的批次，實際 ${inventory.reviewChunks.length}`);

  const incomplete = reviewCoverage({ screens: [{ nodeId: 's:1' }], components: [] }, inventory.reviewContext, 'full');
  assert(incomplete.missingScreens.length === 2 && incomplete.missingComponents.length === 1, '完整性檢查應抓出沒有縮圖而被 GPT 漏掉的 screens/components');
  const messages = coverageErrors(incomplete);
  assert(messages.some((message) => message.includes('缺少 2 個 screens')), '缺 screen 時應顯示精確數量');
  assert(messages.some((message) => message.includes('缺少 1 個 components')), '缺 component 時應顯示精確數量');
  const wrongKindInBatch = reviewCoverage({ screens: [{ nodeId: 's:1' }], components: [{ nodeId: 'c:1' }] }, inventory.reviewContext, inventory.reviewChunks[0].batchId);
  assert(wrongKindInBatch.unexpectedComponents.length === 1, '只預期 screens 的批次不得接受額外 component');

  const complete = reviewCoverage({ screens: inventory.screens.map(({ nodeId }) => ({ nodeId })), components: [{ nodeId: 'c:1' }] }, inventory.reviewContext, 'full');
  assert(complete.complete, '逐筆覆蓋全部 inventory 的回傳應通過完整性檢查');
  const sameAgain = { ...inventory, reviewContext: undefined, reviewChunks: undefined, summary: {} };
  attachReviewContext(sameAgain, { aiReviewBatchSize: 30 });
  assert(sameAgain.reviewContext.inventoryDigest === inventory.reviewContext.inventoryDigest, '相同來源與節點重新掃描後應得到相同 digest，讓既有 GPT 回傳仍可核對');

  const orphanInventory = {
    schemaVersion: 2, source: inventory.source, summary: {}, groups: [], namingHints: [],
    screens: [makeScreen('orphan:s1', 'Unlisted Screen', 'light', 'desktop')],
    components: [{ nodeId: 'orphan:c1', name: 'Unlisted Component', composition: { fingerprint: 'COMPONENT:1' } }],
    reviewBatches: []
  };
  attachReviewContext(orphanInventory, { aiReviewBatchSize: 30 });
  assert(orphanInventory.reviewChunks.some((chunk) => chunk.screenNodeIds.includes('orphan:s1')), '語意批次漏掉的 screen 仍必須加入兜底批次');
  assert(orphanInventory.reviewChunks.some((chunk) => chunk.componentNodeIds.includes('orphan:c1')), '語意批次漏掉的 component 仍必須加入兜底批次');
})();

(async function runAsyncTests() {
  await (async function testManifestExportIncludesNativeLibraryData() {
    const set = makeNode('COMPONENT_SET', '[filter] 篩選器 / Filter', {
      id: 'set:filter', key: 'set-key-filter', publishStatus: 'CURRENT',
      componentPropertyDefinitions: {
        Type: { type: 'VARIANT', defaultValue: 'Default', variantOptions: ['Default', 'Compact'] },
        'Show icon#123': { type: 'BOOLEAN', defaultValue: true }
      }
    });
    const variant = makeNode('COMPONENT', 'Type=Default', { id: 'component:filter-default', key: 'component-key-filter-default', publishStatus: 'CURRENT' });
    set.appendChild(variant);
    nodeRegistry.set(set.id, set);
    nodeRegistry.set(variant.id, variant);

    const records = await enrichKnowledgeRecordsWithNativeFigma([
      { nodeId: set.id, nodeName: set.name, page: '03_共用模式 / Shared Patterns', kind: 'component', canonicalId: 'filter', canonicalFamilyId: 'filter', status: 'approved', aiUsage: 'allowed' },
      { nodeId: variant.id, nodeName: variant.name, page: '03_共用模式 / Shared Patterns', kind: 'component', canonicalId: 'filter-default', canonicalFamilyId: 'filter', status: 'approved', aiUsage: 'allowed' }
    ], { progress: false, batchSize: 5 });

    assert(records[0].componentSetKey === 'set-key-filter' && records[0].published === null && records[0].publishStatus === 'NOT_CHECKED', '安全匯出應保留 componentSetKey，但不觸發發布狀態檢查');
    assert(records[1].componentKey === 'component-key-filter-default' && records[1].componentSetKey === 'set-key-filter', 'Set 子 Variant 應同時帶出自己的 componentKey 與父層 componentSetKey');
    const compactVariant = makeNode('COMPONENT', 'Type=Compact', { id: 'component:filter-compact', key: 'component-key-filter-compact', publishStatus: 'CURRENT' });
    set.appendChild(compactVariant);
    nodeRegistry.set(compactVariant.id, compactVariant);
    const strictlyRead = await enrichKnowledgeRecordsWithNativeFigma([
      { nodeId: set.id, nodeName: set.name, page: '03_共用模式 / Shared Patterns', kind: 'component', canonicalId: 'filter', canonicalFamilyId: 'filter', status: 'approved', aiUsage: 'allowed' },
      { nodeId: variant.id, nodeName: variant.name, page: '03_共用模式 / Shared Patterns', kind: 'component', canonicalId: 'filter-default', canonicalFamilyId: 'filter', status: 'approved', aiUsage: 'allowed' }
    ], { progress: false, batchSize: 5 });
    assert(strictlyRead[0].componentProperties.Type.variantOptions.length === 2, '嚴格唯讀匯出應由子元件名稱推導完整 Variant Options');
    assert(strictlyRead[1].componentProperties.Type.variantOptions.length === 2, '單一 Variant 也應由父 Component Set 子元件名稱取得合法值域');
    assert(!strictlyRead[0].componentProperties['Show icon#123'], '嚴格唯讀匯出不得讀取 BOOLEAN/TEXT Property Schema');
    assert(records[0].figmaUrl.includes('test-file-key') && records[0].figmaUrl.includes('set-filter'), '每筆資產應自動產生可定位的 Figma URL');

    const manifest = buildHubManifest(records);
    assert(manifest.fileKey === 'test-file-key' && manifest.pluginVersion === '1.6.0', 'Hub manifest 應帶入 fileKey 與插件版本');
    assert(manifest.libraryReadiness.keyedComponents === 2 && manifest.libraryReadiness.publishStatusChecked === false, 'Library readiness 應統計 Key 並明確標示未檢查發布狀態');
    assert(manifest.modules[0].families[0].variants.every((item) => item.componentKey || item.componentSetKey), '模組 Family variants 也應保留 Library Key，避免跨檔總索引遺失調用資料');

    nodeRegistry.delete(set.id);
    nodeRegistry.delete(variant.id);
    nodeRegistry.delete(compactVariant.id);
  })();

  await (async function testOfflineManifestExportPreservesKeysAndSanitizesEvidence() {
    lastPosted = null;
    const staleKey = 'a'.repeat(40);
    const officialKey = 'b'.repeat(40);
    await exportKnowledgeBaseFromManifest({
      format: 'backoffice-design-hub-manifest',
      schemaVersion: 2,
      fileName: 'Imported Core Hub',
      fileKey: 'imported-file-key',
      fileProfile: { fileCode: 'core', fileRole: 'core-components', displayName: 'Imported Core Hub', scopeSummary: 'Core' },
      assets: [{
        nodeId: 'offline:1', nodeName: '[offline-button] 按鈕 / Button', page: '03_共用模式 / Shared Patterns',
        kind: 'component', canonicalId: 'offline-button', canonicalFamilyId: 'offline-button',
        displayNameZh: '按鈕', displayNameEn: 'Button', moduleZh: '共用模式', moduleEn: 'Shared Patterns',
        status: 'approved', aiUsage: 'allowed', sourceLayer: 'shared-pattern', functionSummary: '提交表單操作',
        figmaType: 'COMPONENT', componentKey: officialKey, componentSetKey: '',
        evidence: [`跨畫面重用；Figma key=${staleKey}`]
      }]
    });
    assert(lastPosted && lastPosted.type === 'md-export' && lastPosted.sourceMode === 'offline-manifest', '離線重建應輸出 md-export，並明確標記零畫布來源');
    assert(lastPosted.removedEvidenceKeys === 1, '離線重建應統計並移除歷史 Evidence Key');
    assert(JSON.stringify(Object.keys(lastPosted.files).sort()) === JSON.stringify(['component-source-map.md', 'hub-manifest.json', 'page-index.md', 'pattern-index.md', 'patterns-bundle.md'].sort()), '離線 ZIP 只能包含 5 份可安全覆蓋的機器索引');
    assert(lastPosted.protectedFiles.includes('naming-standard.md') && !Object.prototype.hasOwnProperty.call(lastPosted.files, 'naming-standard.md'), '人工治理的 naming-standard.md 必須保護，不能放入離線 ZIP');
    assert(lastPosted.protectedFiles.includes('hub-structure.md') && !Object.prototype.hasOwnProperty.call(lastPosted.files, 'hub-structure.md'), '人工治理的 hub-structure.md 必須保護，不能放入離線 ZIP');
    const exported = JSON.parse(lastPosted.files['hub-manifest.json']);
    assert(exported.fileName === 'Imported Core Hub' && exported.fileKey === 'imported-file-key', '離線重建應保留輸入 manifest 的檔名與 fileKey');
    assert(exported.assets[0].componentKey === officialKey, '離線重建應保留正式 componentKey');
    assert(!JSON.stringify(exported).includes(staleKey), '離線重建後的 modules 與 assets 都不得殘留舊 Evidence Key');
    assert(exported.assets[0].evidence[0] === '跨畫面重用', '移除舊 Key 後應保留 Evidence 的其他可驗證內容');
  })();

  await (async function testOfflineManifestMergesScannedPages() {
    lastPosted = null;
    const store = sandbox.figma.clientStorage.__store;
    store.set('bdhm-directory-page-cache-v1', { fileName: 'Merge Hub', updatedAt: 1, pages: { '04_功能元件 / Feature Components': [
      { nodeId: 'new:1', nodeName: '[new-thing] 新元件 / New Thing', page: '04_功能元件 / Feature Components', kind: 'component', canonicalId: 'new-thing', canonicalFamilyId: 'new-thing', displayNameZh: '新元件', displayNameEn: 'New Thing', status: 'approved', aiUsage: 'allowed', sourceLayer: 'feature', functionSummary: '新收錄', figmaType: 'COMPONENT', componentKey: 'c'.repeat(40), componentSetKey: '', evidence: [] }
    ] } });
    const base = { nodeName: '[old] 舊 / Old', kind: 'component', canonicalFamilyId: 'x', displayNameZh: '舊', displayNameEn: 'Old', status: 'approved', aiUsage: 'allowed', sourceLayer: 'feature', functionSummary: '舊', figmaType: 'COMPONENT', componentSetKey: '', evidence: [] };
    await exportKnowledgeBaseFromManifest({ format: 'backoffice-design-hub-manifest', schemaVersion: 2, fileName: 'Merge Hub', fileKey: 'k',
      assets: [ { ...base, nodeId: 'old:1', canonicalId: 'old-a', page: '04_功能元件 / Feature Components', componentKey: 'd'.repeat(40) }, { ...base, nodeId: 'old:2', canonicalId: 'old-b', page: '03_共用模式 / Shared Patterns', componentKey: 'e'.repeat(40) }, { ...base, nodeId: 'old:3', canonicalId: 'new-thing', page: '04_功能元件 / Feature Components · 分頁 2', componentKey: 'f'.repeat(40) } ] });
    const ex = JSON.parse(lastPosted.files['hub-manifest.json']);
    const ids = ex.assets.map((a) => a.canonicalId).sort().join(',');
    assert(ids === 'new-thing,old-b' && lastPosted.mergedPages.length === 1 && lastPosted.staleDropped === 1, `v1.5.15／16：離線匯出合併掃描過的 Page、捨棄別頁過時同名記錄（${ids}）`);
    store.delete('bdhm-directory-page-cache-v1');
  })();

  await (async function testOfflineMergeLegacyCacheAllPagesAndOlderScans() {
    // v1.6.0：舊快取把所有頁都存成「掃描過」（沒有時間）→ 以前全部算新、一筆都不捨棄
    lastPosted = null;
    const store = sandbox.figma.clientStorage.__store;
    const base = { kind: 'component', canonicalFamilyId: 'x', displayNameZh: '甲', displayNameEn: 'A', status: 'approved', aiUsage: 'allowed', sourceLayer: 'feature', functionSummary: '甲', figmaType: 'COMPONENT', componentSetKey: '', evidence: [] };
    const p2 = '04_功能元件 / Feature Components · 分頁 2', p7 = '04_功能元件 / Feature Components · 分頁 7';
    const oldRec = { ...base, nodeName: '[dup-a] 甲 / A', nodeId: '114:226698', canonicalId: 'dup-a', page: p2, componentKey: 'a'.repeat(40) };
    const newRec = { ...base, nodeName: '[dup-a] 甲 / A', nodeId: '308:31942', canonicalId: 'dup-a', page: p7, componentKey: 'b'.repeat(40) };
    const other = { ...base, nodeName: '[keep-b] 乙 / B', nodeId: '114:1', canonicalId: 'keep-b', page: p2, componentKey: 'c'.repeat(40) };
    store.set('bdhm-directory-page-cache-v1', { fileName: 'Legacy Hub', updatedAt: 1, pages: { [p2]: [oldRec, other], [p7]: [newRec] } });
    const manifest = { format: 'backoffice-design-hub-manifest', schemaVersion: 2, fileName: 'Legacy Hub', fileKey: 'k', generatedAt: '2026-12-01T00:00:00Z', assets: [oldRec, other, newRec] };
    await exportKnowledgeBaseFromManifest(manifest);
    let ex = JSON.parse(lastPosted.files['hub-manifest.json']);
    let dup = ex.assets.filter((a) => a.canonicalId === 'dup-a');
    assert(dup.length === 1 && dup[0].page === p7 && ex.assets.length === 2 && lastPosted.staleList.length === 1 && lastPosted.staleList[0].keptPage === p7,
      `v1.6.0：舊快取（沒有掃描時間）時，同 ID 留節點較新的那頁並列出捨棄清單（${dup.map((a) => a.page).join('|')}）`);
    // 有掃描時間：較新的掃描勝過節點較新
    store.set('bdhm-directory-page-cache-v1', { fileName: 'Legacy Hub', pages: { [p2]: [oldRec, other], [p7]: [newRec] }, pageScannedAt: { [p2]: Date.parse('2026-12-05'), [p7]: Date.parse('2026-12-04') } });
    await exportKnowledgeBaseFromManifest(manifest);
    ex = JSON.parse(lastPosted.files['hub-manifest.json']);
    dup = ex.assets.filter((a) => a.canonicalId === 'dup-a');
    assert(dup.length === 1 && dup[0].page === p2, 'v1.6.0：有掃描時間時，留最近掃描的那頁');
    // 掃描比 manifest 舊 → 不合併
    store.set('bdhm-directory-page-cache-v1', { fileName: 'Legacy Hub', pages: { [p7]: [] , [p2]: [other] }, pageScannedAt: { [p2]: Date.parse('2026-11-01') } });
    await exportKnowledgeBaseFromManifest(manifest);
    assert(lastPosted.mergedPages.length === 0 && lastPosted.skippedOlderPages.length === 1 && lastPosted.count === 3, 'v1.6.0：比 manifest 舊的掃描不合併');
    store.delete('bdhm-directory-page-cache-v1');
  })();

  await (async function testReviewBatchAccumulatorMergesOnlyWhenComplete() {
    const context = {
      scanId: 'scan-bdhm-batchtest', inventoryDigest: 'bdhm-batchtest',
      expectedScreens: [{ nodeId: 'batch:s1' }], expectedComponents: [{ nodeId: 'batch:c1' }],
      batches: [
        { batchId: 'screen-01', screenNodeIds: ['batch:s1'], componentNodeIds: [] },
        { batchId: 'component-01', screenNodeIds: [], componentNodeIds: ['batch:c1'] }
      ]
    };
    sandbox.figma.clientStorage.__store.delete('bdhm-review-batches:scan-bdhm-batchtest');
    const feature = { nameZh: '掛賣控管', nameEn: 'Sell Control', canonicalId: 'sell-control', moduleZh: '事件設置', moduleEn: 'Event Settings', pageType: 'List', functionSummary: '管理掛賣庫存' };
    const first = await acceptReviewBatch({ schemaVersion: 2, reviewContext: { scanId: context.scanId, inventoryDigest: context.inventoryDigest, batchId: 'screen-01' }, feature, screens: [{ nodeId: 'batch:s1' }], components: [], aliases: [], notes: [] }, context);
    assert(!first.complete && first.completedBatchIds.length === 1, '第一個 GPT 批次貼回後應保存進度，但不能提前建立 Migration Pack');
    const second = await acceptReviewBatch({ schemaVersion: 2, reviewContext: { scanId: context.scanId, inventoryDigest: context.inventoryDigest, batchId: 'component-01' }, feature, screens: [], components: [{ nodeId: 'batch:c1' }], aliases: [], notes: [] }, context);
    assert(second.complete, '全部 GPT 批次貼回後應自動完成合併');
    assert(second.review.screens.length === 1 && second.review.components.length === 1, '合併結果應同時保留 screen 與 component');
    assert(second.review.reviewContext.batchId === 'full', '合併結果應轉成完整 Review 再執行總驗證');
  })();

  await (async function testComponentUsageFollowsVariantSetAndNestedDependencies() {
    const screen = makeNode('FRAME', 'Refund Screen', { id: 'usage:screen', width: 1600, height: 900 });
    const parentSet = makeNode('COMPONENT_SET', 'Forced Refund Dialog', { id: 'usage:parent-set' });
    const parentVariant = makeNode('COMPONENT', 'device=PC', { id: 'usage:parent-variant' });
    parentSet.appendChild(parentVariant);
    const childSet = makeNode('COMPONENT_SET', 'Event Type Badge', { id: 'usage:child-set' });
    const childVariant = makeNode('COMPONENT', 'type=Rush Hour', { id: 'usage:child-variant' });
    childSet.appendChild(childVariant);
    const parentInstance = makeNode('INSTANCE', 'Forced Refund Dialog', { id: 'usage:parent-instance' });
    screen.appendChild(parentInstance);
    const nestedChildInstance = makeNode('INSTANCE', 'Rush Hour', { id: 'usage:nested-child-instance' });
    parentVariant.appendChild(nestedChildInstance);
    parentVariant.getInstancesAsync = async () => [parentInstance];
    childVariant.getInstancesAsync = async () => [nestedChildInstance];
    for (const node of [screen, parentSet, parentVariant, childSet, childVariant, parentInstance, nestedChildInstance]) nodeRegistry.set(node.id, node);
    const components = [
      { nodeId: parentSet.id, type: 'COMPONENT_SET', parentType: 'SECTION' },
      { nodeId: parentVariant.id, type: 'COMPONENT', parentType: 'COMPONENT_SET', parentNodeId: parentSet.id },
      { nodeId: childSet.id, type: 'COMPONENT_SET', parentType: 'SECTION' },
      { nodeId: childVariant.id, type: 'COMPONENT', parentType: 'COMPONENT_SET', parentNodeId: childSet.id }
    ];
    const screens = [{ nodeId: screen.id, viewportHint: 'desktop', themeHint: 'light' }];
    const usage = await collectComponentUsageEvidence(components, screens);
    const parentUsage = usage.get(parentSet.id);
    const childUsage = usage.get(childSet.id);
    assert(parentUsage.directInstanceCount === 1 && parentUsage.usedByScreenCount === 1, 'Variant instance 應回歸母 Component Set 並記錄實際畫面使用');
    assert(childUsage.usedByComponentCount === 1, '巢狀子元件應記錄被哪個本地 Component Set 依賴');
    assert(childUsage.usedByScreenCount === 1, '父元件的畫面使用情境應傳遞給巢狀依賴元件');
    assert(childUsage.usedByViewports.includes('desktop'), '巢狀依賴元件應繼承實際使用畫面的 viewport 證據');
  })();

  await (async function testGlobalIdentityPlanKeepsFamiliesAcrossBatches() {
    const feature = { canonicalId: 'timeline-event-management' };
    const identityReview = normalizeReview({
      schemaVersion: 2, feature,
      screens: [
        { nodeId: 'edit-mobile', canonicalFamilyId: 'timeline-event-edit', viewport: 'mobile', theme: 'light', state: 'default' },
        { nodeId: 'create-desktop', canonicalFamilyId: 'timeline-event-create', viewport: 'desktop', theme: 'dark', state: 'default' },
        { nodeId: 'create-tablet', canonicalFamilyId: 'timeline-event-create', viewport: 'tablet', theme: 'dark', state: 'default' },
        { nodeId: 'create-mobile', canonicalFamilyId: 'timeline-event-create', viewport: 'mobile', theme: 'dark', state: 'default' }
      ], components: [], aliases: [], notes: []
    });
    const choices = { screens: identityReview.screens.map((s) => s.nodeId), components: [] };
    const plan = await buildMigrationIdentityPlan(feature, identityReview, choices);
    assert(plan.screens.get('create-tablet').familyId === 'timeline-event-create', 'Dark Tablet 即使位於後段批次，仍應留在新增事件 family');
    assert(plan.screens.get('create-mobile').familyId === 'timeline-event-create', 'Dark Mobile 即使位於最後批次，仍應留在新增事件 family');
    assert(/tablet-dark/.test(plan.screens.get('create-tablet').canonicalId), `Dark Tablet 的 canonicalId 應明確包含裝置與 Theme，實際 ${plan.screens.get('create-tablet').canonicalId}`);
    assert(/mobile-dark/.test(plan.screens.get('create-mobile').canonicalId), `Dark Mobile 的 canonicalId 應明確包含裝置與 Theme，實際 ${plan.screens.get('create-mobile').canonicalId}`);
    assert(validateIdentityPlan(plan).errors.length === 0, '整次任務的 identity plan 不應有 canonicalId 碰撞');
  })();

  await (async function testSourceHubReconciliationFindsMetadataMismatch() {
    const reconcileReview = normalizeReview({
      schemaVersion: 2,
      feature: { canonicalId: 'event-list', pageType: 'List', nameZh: '事件列表', nameEn: 'Event List' },
      screens: [
        { nodeId: 'source:1', action: 'keep', canonicalFamilyId: 'event-list', viewport: 'desktop', theme: 'light', state: 'default', pageType: 'List' },
        { nodeId: 'source:2', action: 'variant', canonicalFamilyId: 'event-list', viewport: 'tablet', theme: 'dark', state: 'default', pageType: 'List' }
      ], components: [], aliases: [], notes: []
    });
    const records = [
      { nodeId: 'hub:1', kind: 'screen', canonicalId: 'event-list-desktop-light', canonicalFamilyId: 'event-list', viewport: 'desktop', theme: 'light', state: 'default', pageType: 'List', functionSummary: '列出事件', sourceRef: { nodeId: 'source:1' } },
      { nodeId: 'hub:2', kind: 'screen', canonicalId: 'event-list-tablet-dark', canonicalFamilyId: 'event-list', viewport: 'tablet', theme: 'light', state: 'default', pageType: 'List', functionSummary: '列出事件', sourceRef: { nodeId: 'source:2' } }
    ];
    const result = await reconcileReviewWithHub(reconcileReview, records);
    assert(result.errors.some((i) => i.rule === 'theme-mismatch' && i.nodeId === 'source:2'), '來源 ↔ Hub 對帳應抓出 Dark Tablet 被寫成 light');
    assert(!result.errors.some((i) => i.rule === 'missing-hub-mapping'), '兩筆來源都有映射時不應誤報漏搬');
    assert(/Source ↔ Hub Reconciliation/.test(reconciliationToMarkdown(result)), '對帳結果應可輸出為人類可讀 Markdown');
  })();

  // --- validateReview must accept a real GPT reply shaped like the one that previously
  // tripped "aliases 只能包含字串" (aliases as relationship objects, not plain strings). ---
  nodeRegistry.clear();
  nodeRegistry.set('1:1', makeNode('FRAME', 'Screen', { id: '1:1' }));
  nodeRegistry.set('2:1', makeNode('COMPONENT', 'Comp', { id: '2:1' }));
  nodeRegistry.set('2:2', makeNode('COMPONENT', 'Comp Dup', { id: '2:2' }));
  const review = {
    feature: { nameZh: '事件管理列表', nameEn: 'Event Management List', canonicalId: 'event-management-list', moduleZh: '事件設置', moduleEn: 'Event Settings', pageType: 'List', functionSummary: '管理所有活動的列表，可篩選狀態並批次結算' },
    screens: [{ nodeId: '1:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: '1:1', reason: '代表畫面', functionSummary: '列出所有進行中活動，可篩選狀態' }],
    components: [{ nodeId: '2:1', action: 'migrate', nameZh: '輸入', nameEn: 'Input', canonicalId: 'input', sourceLayer: 'feature', reason: '可重用', functionSummary: '通用文字輸入欄位，用於表單' }],
    aliases: [{ type: 'component', nodeId: '2:2', canonicalId: 'input', reason: 'Dark theme duplicate' }],
    notes: []
  };
  await validateReview(review);
  assert(lastPosted && lastPosted.type === 'review-validation', 'validateReview 應送出 review-validation 訊息');
  assert(lastPosted.valid === true, `含關係型 aliases 的真實 GPT 回覆應通過驗證，實際錯誤：${JSON.stringify(lastPosted.errors)}`);

  // --- validateReview must now REQUIRE functionSummary (distinct from reason) on feature,
  // every screen and every component, so a GPT reply that omits it is caught before it ever
  // reaches the Hub with a blank/meaningless functional description. ---
  await (async function testValidateReviewRequiresFunctionSummary() {
    const withoutSummary = {
      feature: { nameZh: '事件管理列表', nameEn: 'Event Management List', canonicalId: 'event-management-list', moduleZh: '事件設置', moduleEn: 'Event Settings', pageType: 'List' },
      screens: [{ nodeId: '1:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: '1:1', reason: '代表畫面' }],
      components: [],
      aliases: [], notes: []
    };
    await validateReview(withoutSummary);
    assert(lastPosted.valid === false, '缺少 functionSummary 的 GPT 回覆不應通過驗證');
    assert(lastPosted.errors.some((e) => e.includes('feature.functionSummary')), '應提示 feature.functionSummary 為必填');
    assert(lastPosted.errors.some((e) => e.includes('screens[0].functionSummary')), '應提示 screens[0].functionSummary 為必填');
  })();

  // --- layoutChildren / layoutHubPage must not crash when one child's node has become
  // stale (Figma throws "the node with id ... does not exist" on any property touch) —
  // this is exactly the "in set_x: The node with id ... does not exist" crash dialog that
  // used to abort the whole 套用整理 step. ---
  (function testLayoutSkipsStaleChildren() {
    const section = makeNode('SECTION', 'Module Section');
    const good1 = makeNode('FRAME', 'Screen A');
    const stale = makeNode('FRAME', 'Screen B (stale)', { stale: true });
    const good2 = makeNode('FRAME', 'Screen C');
    section.appendChild(good1); section.appendChild(stale); section.appendChild(good2);
    let threw = false;
    try { layoutChildren(section, 40, 20); } catch (_) { threw = true; }
    assert(!threw, 'layoutChildren 遇到已失效的節點不應整個拋出例外');
    assert(good1.x !== undefined && good2.x !== undefined, 'layoutChildren 應繼續排列其餘正常的節點');

    const page = makeNode('PAGE', '01_內部正式元件 / Internal Components');
    const c1 = makeNode('COMPONENT', 'Comp A');
    const staleC = makeNode('COMPONENT', 'Comp B (stale)', { stale: true });
    page.appendChild(c1); page.appendChild(staleC);
    threw = false;
    try { layoutHubPage(page, { row: 240, column: 220 }); } catch (_) { threw = true; }
    assert(!threw, 'layoutHubPage 遇到已失效的節點不應整個拋出例外');
  })();

  // --- GPT can legitimately return descriptive kebab-case states beyond the suggestion list
  // (add-success-modal-open, empty-search, price-range-filtered, etc.). Intake validation must
  // preserve those distinct values instead of silently collapsing every row to `default`. ---
  (function testOrganizationValidationAcceptsDistinctCustomStates() {
    const base = {
      kind: 'screen', canonicalFamilyId: 'inventory-sell-control-list', viewport: 'desktop', theme: 'light',
      selected: true
    };
    const items = [
      { ...base, nodeId: '7753:45525', originalName: 'PC', canonicalId: 'inventory-list-desktop-light', state: 'default' },
      { ...base, nodeId: '7759:419183', originalName: 'PC', canonicalId: 'inventory-list-add', state: 'add-price-expanded' },
      { ...base, nodeId: '7759:429896', originalName: 'PC', canonicalId: 'inventory-list-add-success', state: 'add-success-modal-open' },
      { ...base, nodeId: '7815:1182628', originalName: 'PC', canonicalId: 'inventory-list-empty-search', state: 'empty-search' },
      { ...base, nodeId: '7759:540647', originalName: 'PC', canonicalId: 'inventory-list-filtered', state: 'price-range-filtered' }
    ];
    const result = validateOrganizationItems(items);
    assert(result.valid === true, `不同的自訂 State 應通過套用前驗證，實際錯誤：${JSON.stringify(result.errors)}`);
  })();

  // --- Duplicate tuple reporting should be concise and actionable: one grouped error listing
  // every affected node, not the same sentence repeated once per row after the first. ---
  (function testOrganizationValidationGroupsDuplicateTupleErrors() {
    const items = ['a:1', 'a:2', 'a:3'].map((nodeId, index) => ({
      kind: 'screen', nodeId, originalName: `PC ${index + 1}`, canonicalId: `inventory-screen-${index + 1}`,
      canonicalFamilyId: 'inventory-sell-control-list', viewport: 'desktop', theme: 'light', state: 'default', selected: true
    }));
    const result = validateOrganizationItems(items);
    assert(result.valid === false, '真正相同的 family/viewport/theme/state 仍必須阻擋套用');
    assert(result.errors.length === 1, `同一 tuple 應合併成一筆錯誤，不可重複洗版，實際 ${result.errors.length} 筆`);
    assert(items.every((item) => result.errors[0].includes(item.nodeId)), '合併後的錯誤應列出所有需要修正的 nodeId');
  })();

  // --- applyOrganization must skip an item whose node no longer resolves (a stale/already
  // consumed "掃描 Intake" result) and still finish moving every other selected item,
  // reporting what it had to skip instead of failing the whole batch. ---
  await (async function testApplyOrganizationSkipsMissingNode() {
    nodeRegistry.clear();
    const validNode = makeNode('FRAME', '事件管理列表', { id: 'ok:1' });
    nodeRegistry.set('ok:1', validNode);
    // 'gone:1' is deliberately NOT registered — simulates a stale nodeId.
    const destPage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    sandbox.figma.root.children = [destPage];

    const items = [
      { nodeId: 'ok:1', originalName: '事件管理列表', displayNameZh: '事件管理列表', displayNameEn: 'Event Management List', canonicalId: 'event-management-list', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'List', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', selected: true },
      { nodeId: 'gone:1', originalName: '已消失的畫面', displayNameZh: '已消失的畫面', displayNameEn: 'Gone Screen', canonicalId: 'gone-screen', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'List', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', selected: true }
    ];
    await applyOrganization(items, {});
    assert(lastPosted && lastPosted.type === 'organization-applied', 'applyOrganization 應送出 organization-applied 訊息');
    assert(lastPosted.moved === 1, `applyOrganization 應成功搬移仍存在的節點，實際 moved=${lastPosted.moved}`);
    assert(Array.isArray(lastPosted.skipped) && lastPosted.skipped.length === 1, 'applyOrganization 應回報 1 個因節點不存在而略過的項目');
    assert(lastPosted.skipped[0].nodeId === 'gone:1', 'applyOrganization 回報的略過項目應指出正確的 nodeId');
    assert(validNode.parent && validNode.parent.type === 'SECTION', '仍存在的節點應被正確搬進雙語模組 Section');
  })();

  // --- applyOrganization must make canonicalId + functionSummary visible OUTSIDE pluginData,
  // because Figma MCP (get_metadata / get_design_context) never reads pluginData — it only
  // sees node name, type, position/size, and (for components) the native `.description`. Two
  // channels, verified separately: layer name prefix (screens AND components), and native
  // `.description` (components only, since FRAME/SECTION has no such field). ---
  await (async function testApplyOrganizationWritesFigmaNativeSemantics() {
    nodeRegistry.clear();
    const screenNode = makeNode('FRAME', '事件管理列表', { id: 'screen:1' });
    const componentNode = makeNode('COMPONENT', '事件狀態', { id: 'comp:1' });
    nodeRegistry.set('screen:1', screenNode);
    nodeRegistry.set('comp:1', componentNode);
    const destPage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const componentPage = makeNode('PAGE', '04_功能元件 / Feature Components');
    sandbox.figma.root.children = [destPage, componentPage];

    const items = [
      { nodeId: 'screen:1', originalName: '事件管理列表', displayNameZh: '事件管理列表', displayNameEn: 'Event Management List', canonicalId: 'event-management-list', canonicalFamilyId: 'event-management-list', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'List', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', functionSummary: '列出所有進行中活動，可篩選狀態並批次結算', selected: true },
      { nodeId: 'comp:1', originalName: '事件狀態', displayNameZh: '事件狀態', displayNameEn: 'Event Status', canonicalId: 'event-status', canonicalFamilyId: 'event-status', kind: 'component', sourceLayer: 'feature', status: 'approved', pageType: 'Other', viewport: 'unknown', state: 'default', destination: '04_功能元件 / Feature Components', functionSummary: '顯示活動目前所處狀態的標籤，用於列表與詳情頁', selected: true }
    ];
    await applyOrganization(items, {});

    assert(screenNode.name === '[event-management-list] 事件管理列表 / Event Management List', `畫面圖層名稱應帶 canonicalId 前綴，實際「${screenNode.name}」`);
    assert(componentNode.name === '[event-status] 事件狀態 / Event Status', `元件圖層名稱應帶 canonicalId 前綴，實際「${componentNode.name}」`);
    assert(readMetadata(screenNode).functionSummary === '列出所有進行中活動，可篩選狀態並批次結算', 'functionSummary 應寫入畫面的 pluginData');

    assert(typeof componentNode.description === 'string' && componentNode.description.includes('event-status'), '元件的原生 Description 應包含 canonicalId');
    assert(componentNode.description.includes('顯示活動目前所處狀態的標籤，用於列表與詳情頁'), '元件的原生 Description 應包含功能說明');
    assert(screenNode.description === undefined, '畫面（FRAME）沒有原生 Description 欄位，不應被寫入');
  })();

  // --- v1.4.0（RQ-2026-12-03-07）：同一份 Review 連續套用兩次，第二次必須 0 寫入。
  // Figma 只要寫入 pluginData／description／name（即使內容相同）就會把元件標成待發布。---
  await (async function testApplyOrganizationTwiceWritesNothing() {
    nodeRegistry.clear();
    const screenNode = makeNode('FRAME', '營運總覽', { id: 'screen:twice' });
    const componentNode = makeNode('COMPONENT', '營運總覽指標卡', { id: 'comp:twice' });
    nodeRegistry.set('screen:twice', screenNode);
    nodeRegistry.set('comp:twice', componentNode);
    const destPage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const componentPage = makeNode('PAGE', '04_功能元件 / Feature Components');
    sandbox.figma.root.children = [destPage, componentPage];
    const items = [
      { nodeId: 'screen:twice', originalName: '營運總覽', displayNameZh: '營運總覽', displayNameEn: 'Operations Overview', canonicalId: 'platform-operations-overview', canonicalFamilyId: 'platform-operations-overview', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'Dashboard', viewport: 'desktop', theme: 'light', state: 'default', destination: '05_代表畫面 / Reference Screens', functionSummary: '平台營運主管查看玩家規模與交易概況', selected: true },
      { nodeId: 'comp:twice', originalName: '營運總覽指標卡', displayNameZh: '營運總覽指標卡', displayNameEn: 'Operations Overview KPI Card', canonicalId: 'platform-overview-kpi-card', canonicalFamilyId: 'platform-overview-kpi-card', kind: 'component', sourceLayer: 'feature', status: 'candidate', pageType: 'Other', viewport: 'unknown', state: 'default', destination: '04_功能元件 / Feature Components', functionSummary: '顯示單一營運指標', selected: true }
    ];
    await applyOrganization(items, {});
    assert(lastPosted.type === 'organization-applied' && lastPosted.moved === 2, `第一次套用應搬移 2 個，實際 ${JSON.stringify(lastPosted && lastPosted.moved)}`);
    assert(lastPosted.written >= 2, `第一次套用應有寫入，實際 written=${lastPosted.written}`);
    // 監聽第二次的所有寫入：pluginData、name、description、appendChild、座標與尺寸
    const writes = [];
    const spy = (node) => {
      const origSet = node.setPluginData.bind(node);
      node.setPluginData = (k, v) => { writes.push(`${node.name}.pluginData.${k}=${String(v).slice(0, 60)} (was ${String(node.getPluginData(k)).slice(0, 60)})`); origSet(k, v); };
      for (const prop of ['name', 'description', 'x', 'y']) {
        let value = node[prop];
        Object.defineProperty(node, prop, { configurable: true, get: () => value, set: (v) => { writes.push(`${node.id}.${prop}`); value = v; } });
      }
      const origResize = node.resizeWithoutConstraints;
      node.resizeWithoutConstraints = (w, h) => { writes.push(`${node.id}.resize`); origResize(w, h); };
      const origAppend = node.appendChild;
      node.appendChild = (child) => { writes.push(`${node.id}.appendChild(${child.id})`); return origAppend(child); };
      for (const c of node.children || []) spy(c);
    };
    for (const page of sandbox.figma.root.children) spy(page);
    await applyOrganization(items, {});
    assert(lastPosted.type === 'organization-applied', '第二次套用應送出 organization-applied');
    assert(lastPosted.moved === 0, `第二次套用不應再搬移，實際 moved=${lastPosted.moved}`);
    assert(writes.length === 0, `第二次套用不應對 Figma 節點做任何寫入，實際：${writes.slice(0, 10).join('、')}`);
    assert(lastPosted.written === 0, `第二次套用的寫入數必須是 0，實際 written=${lastPosted.written}（${lastPosted.writeSummary}）`);
    assert(lastPosted.unchanged >= 2, `第二次套用應回報跳過的未變更節點，實際 unchanged=${lastPosted.unchanged}`);
  })();

  // --- A component migrated with NO functionSummary must still get a Description written —
  // with a conspicuous placeholder, never silently blank — so a gap is visible without opening
  // the MD 智庫 at all. ---
  await (async function testApplyOrganizationPlaceholdersMissingFunctionSummary() {
    nodeRegistry.clear();
    const componentNode = makeNode('COMPONENT', '未填寫說明的元件', { id: 'comp:2' });
    nodeRegistry.set('comp:2', componentNode);
    const page = makeNode('PAGE', '04_功能元件 / Feature Components');
    sandbox.figma.root.children = [page];
    const items = [{ nodeId: 'comp:2', originalName: '未填寫說明的元件', displayNameZh: '未填寫說明的元件', displayNameEn: 'Undocumented Component', canonicalId: 'undocumented-component', kind: 'component', sourceLayer: 'feature', status: 'candidate', pageType: 'Other', viewport: 'unknown', state: 'default', destination: '04_功能元件 / Feature Components', functionSummary: '', selected: true }];
    await applyOrganization(items, {});
    assert(componentNode.description.includes('尚未填寫功能說明'), '缺少 functionSummary 時，Description 仍應寫入明顯的提示文字而非空白');
  })();

  // --- collectFontsInSubtree: gathers every distinct {family,style} used by TEXT nodes
  // anywhere under a subtree (via getStyledTextSegments, so it works without those fonts
  // already being loaded), deduping repeats and ignoring non-TEXT nodes. ---
  (function testCollectFontsInSubtreeGathersDistinctFonts() {
    // Builds the tree by pushing directly into `.children` (bypassing appendChild's own
    // font-load simulation below) — this test is only about reading which fonts a subtree
    // uses, not about the load-before-move enforcement that's covered separately.
    const attach = (parent, child) => { child.parent = parent; parent.children.push(child); };
    const frame = makeNode('FRAME', 'Screen');
    const title = makeNode('TEXT', 'Title', { fontSegments: [{ fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    const body = makeNode('TEXT', 'Body', { fontSegments: [{ fontName: { family: 'Inter', style: 'Regular' } }, { fontName: { family: 'Inter', style: 'Bold' } }] });
    const bodyAgain = makeNode('TEXT', 'Body 2', { fontSegments: [{ fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    const nested = makeNode('FRAME', 'Card');
    attach(nested, bodyAgain);
    attach(frame, title); attach(frame, body); attach(frame, nested);
    const fonts = [...collectFontsInSubtree(frame, new Map(), 0).values()];
    assert(fonts.length === 3, `應收集到 3 個不重複的字型（去除重複的 FONTSPRING Regular），實際 ${fonts.length}`);
    assert(fonts.some((f) => f.family === 'FONTSPRING DEMO - Sinter Black' && f.style === 'Regular'), '應收錄巢狀畫面內使用的自訂字型');
    assert(fonts.some((f) => f.family === 'Inter' && f.style === 'Bold'), '同一個 TEXT 節點內混用的多個字型也應各自收錄');
  })();

  // --- preloadFontsForSubtree: loads every distinct font found, tolerates one that genuinely
  // fails to load (e.g. not installed on this machine) without throwing — best effort, the
  // actual appendChild attempt is what surfaces a real remaining problem. ---
  await (async function testPreloadFontsForSubtreeLoadsEachDistinctFont() {
    const attach = (parent, child) => { child.parent = parent; parent.children.push(child); };
    const frame = makeNode('FRAME', 'Screen');
    attach(frame, makeNode('TEXT', 'A', { fontSegments: [{ fontName: { family: 'Test Preload Font', style: 'Regular' } }] }));
    attach(frame, makeNode('TEXT', 'B', { fontSegments: [{ fontName: { family: 'Test Preload Font', style: 'Regular' } }] }));
    attach(frame, makeNode('TEXT', 'C', { fontSegments: [{ fontName: { family: 'Test Preload Missing Font', style: 'Bold' } }] }));
    const attempted = [];
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      attempted.push(`${font.family}::${font.style}`);
      if (font.family === 'Test Preload Missing Font') throw new Error('font not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const failed = await preloadFontsForSubtree(frame);
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(attempted.filter((f) => f === 'Test Preload Font::Regular').length === 1, `重複出現在多個 TEXT 節點的同一個字型只應呼叫一次 loadFontAsync，實際呼叫 ${attempted.filter((f) => f === 'Test Preload Font::Regular').length} 次`);
    assert(failed.length === 1 && failed[0].family === 'Test Preload Missing Font', '真的載入失敗的字型應被回報，但不應中斷其餘字型的載入');
    assert(sandbox.figma.__loadedFonts.has('Test Preload Font::Regular'), '成功載入的字型應被記錄');
  })();

  // --- preloadFontsForSubtree with a shared cache: the real bug behind a large batch feeling
  // stuck — a font missing from this machine used to get a fresh failing figma.loadFontAsync()
  // call for EVERY screen/component that used it. Passing one Map across the whole batch
  // (createMigrationPack/applyOrganization now do this) must resolve each distinct font ONCE
  // and reuse that outcome for every subsequent subtree, for both a failing and a succeeding
  // font. ---
  await (async function testPreloadFontsForSubtreeReusesSharedCacheAcrossCalls() {
    const attempted = [];
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      attempted.push(`${font.family}::${font.style}`);
      if (font.family === 'Batch Missing Font') throw new Error('font not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const cache = new Map();
    const makeScreen = (n) => {
      const frame = makeNode('FRAME', `Screen ${n}`);
      frame.children.push(makeNode('TEXT', 'Title', { fontSegments: [{ fontName: { family: 'Batch Missing Font', style: 'Regular' } }] }));
      frame.children.push(makeNode('TEXT', 'Body', { fontSegments: [{ fontName: { family: 'Batch Shared Font', style: 'Regular' } }] }));
      return frame;
    };
    const results = [];
    for (let i = 0; i < 5; i += 1) results.push(await preloadFontsForSubtree(makeScreen(i), cache));
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(attempted.filter((f) => f === 'Batch Missing Font::Regular').length === 1, `5 個畫面共用同一個缺失字型時，只應嘗試載入一次，實際呼叫 ${attempted.filter((f) => f === 'Batch Missing Font::Regular').length} 次`);
    assert(attempted.filter((f) => f === 'Batch Shared Font::Regular').length === 1, `5 個畫面共用同一個可載入字型時，也只應呼叫一次 loadFontAsync，實際呼叫 ${attempted.filter((f) => f === 'Batch Shared Font::Regular').length} 次`);
    assert(results.every((f) => f.length === 1 && f[0].family === 'Batch Missing Font'), '即使之後只從快取讀取結果，每個畫面仍應正確回報自己用到的缺失字型');
  })();

  // --- The exact bug the user hit: 套用整理 aborting a screen with "in appendChild: unloaded
  // font ..." even though nothing about the screen itself was actually wrong — it just used a
  // custom font (e.g. a purchased font like "FONTSPRING DEMO - Sinter Black") that this plugin
  // had never loaded. applyOrganization must now preload the screen's own fonts before moving
  // it, so the move succeeds instead of being reported as skipped. ---
  await (async function testApplyOrganizationPreloadsFontsBeforeMovingScreen() {
    nodeRegistry.clear();
    sandbox.figma.__loadedFonts = new Set(); // this screen's font must NOT already be "loaded" from an earlier test
    const screenNode = makeNode('FRAME', '事件新增、編輯與匯入', { id: 'font-screen:1' });
    const titleText = makeNode('TEXT', '標題', { fontSegments: [{ fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    titleText.parent = screenNode; screenNode.children.push(titleText); // build the fixture directly — appendChild's own font-gate is exactly what this test exercises, via applyOrganization's real move below
    nodeRegistry.set('font-screen:1', screenNode);
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    sandbox.figma.root.children = [page];
    const items = [{ nodeId: 'font-screen:1', originalName: '事件新增、編輯與匯入', displayNameZh: '事件新增、編輯與匯入', displayNameEn: 'Event Authoring & Import', canonicalId: 'event-authoring-import', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'Create', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', functionSummary: '新增與編輯事件', selected: true }];
    await applyOrganization(items, {});
    assert(lastPosted.moved === 1 && lastPosted.skipped.length === 0, `使用未載入自訂字型的畫面應能正常搬移，不應因「unloaded font」被略過，實際 moved=${lastPosted.moved}，skipped=${JSON.stringify(lastPosted.skipped)}`);
    assert(screenNode.parent && screenNode.parent.type === 'SECTION', '搬移成功後節點應確實被放進雙語模組 Section');
  })();

  // --- substituteMissingFontsInSubtree: only rewrites TEXT ranges whose font is in the
  // failed set, leaving every other font (already-fine text elsewhere in the same node)
  // completely untouched. ---
  (function testSubstituteMissingFontsInSubtreeReplacesOnlyFailedFonts() {
    const attach = (parent, child) => { child.parent = parent; parent.children.push(child); };
    const frame = makeNode('FRAME', 'Screen');
    const missingText = makeNode('TEXT', 'Title', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    const fineText = makeNode('TEXT', 'Body', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'Inter', style: 'Regular' } }] });
    attach(frame, missingText); attach(frame, fineText);
    const failedKeys = new Set(['FONTSPRING DEMO - Sinter Black::Regular']);
    const fallback = { family: 'Noto Sans TC', style: 'Regular' };
    substituteMissingFontsInSubtree(frame, failedKeys, fallback, 0);
    assert(missingText.__fontSubstitutions && missingText.__fontSubstitutions.length === 1, '找不到的字型應被代換一次');
    assert(missingText.__fontSubstitutions[0].font.family === 'Noto Sans TC', '應代換成傳入的 fallback 字型');
    assert(!fineText.__fontSubstitutions, '已經正常的字型不應被動到');
    assert(missingText.getStyledTextSegments()[0].fontName.family === 'Noto Sans TC', '代換後重新讀取應反映新字型');
  })();

  // --- preloadFontsWithOptionalSubstitution: the setting gate — off (default) behaves
  // exactly like the plain preloadFontsForSubtree from v1.0.12 (report stillMissing, touch
  // nothing); on, a genuinely-unloadable font (simulating e.g. a Fontspring demo weight
  // that was never installed on this machine) gets swapped for a system fallback instead
  // of blocking the move, and is reported back so nothing happens silently. ---
  await (async function testPreloadFontsWithOptionalSubstitutionNoOpWhenNothingFails() {
    sandbox.figma.__loadedFonts = new Set(['Inter::Regular']);
    const frame = makeNode('FRAME', 'Screen');
    frame.children.push(makeNode('TEXT', 'Body', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'Inter', style: 'Regular' } }] }));
    const result = await preloadFontsWithOptionalSubstitution(frame, { autoSubstituteMissingFonts: true });
    assert(result.stillMissing.length === 0 && result.substituted.length === 0, '所有字型都已能載入時，不應有任何代換或未解決項目');
  })();

  await (async function testPreloadFontsWithOptionalSubstitutionDisabledReturnsStillMissing() {
    sandbox.figma.__loadedFonts = new Set();
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => { throw new Error(`${font.family} not installed`); };
    const frame = makeNode('FRAME', 'Screen');
    const text = makeNode('TEXT', 'Title', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    frame.children.push(text);
    const result = await preloadFontsWithOptionalSubstitution(frame, { autoSubstituteMissingFonts: false });
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(result.stillMissing.length === 1 && result.stillMissing[0].family === 'FONTSPRING DEMO - Sinter Black', '關閉自動代換時，載入失敗的字型應原樣回報在 stillMissing');
    assert(result.substituted.length === 0, '關閉自動代換時不應代換任何字型');
    assert(!text.__fontSubstitutions, '關閉自動代換時，文字節點本身不應被動到');
  })();

  await (async function testPreloadFontsWithOptionalSubstitutionEnabledSubstitutes() {
    sandbox.figma.__loadedFonts = new Set();
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      if (font.family === 'FONTSPRING DEMO - Sinter Black') throw new Error('not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const frame = makeNode('FRAME', 'Screen');
    const text = makeNode('TEXT', 'Title', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    frame.children.push(text);
    const result = await preloadFontsWithOptionalSubstitution(frame, { autoSubstituteMissingFonts: true });
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(result.stillMissing.length === 0, '開啟自動代換後，真的載入失敗的字型不應再阻擋搬移');
    assert(result.substituted.length === 1 && result.substituted[0].includes('FONTSPRING DEMO - Sinter Black'), '應回報哪個字型被代換了，而不是悄悄處理');
    assert(text.__fontSubstitutions && text.__fontSubstitutions.length === 1, '文字節點應被實際代換成 fallback 字型');
  })();

  // --- End-to-end: applyOrganization with the setting ON should successfully move a screen
  // whose font genuinely cannot be loaded on this machine (the user's real 28-item batch),
  // report it under `substituted` (not silently), and never touch anything but the Hub copy.
  // With the setting OFF (default), the same screen is still cleanly skipped — but now with
  // the new, friendlier Chinese reason that points at the setting, not Figma's raw error text. ---
  await (async function testApplyOrganizationSubstitutesMissingFontsWhenEnabled() {
    nodeRegistry.clear();
    sandbox.figma.__loadedFonts = new Set();
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      if (font.family === 'FONTSPRING DEMO - Sinter Black') throw new Error('not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const screenNode = makeNode('FRAME', '事件卡片審核', { id: 'font-screen:2' });
    const titleText = makeNode('TEXT', '標題', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    titleText.parent = screenNode; screenNode.children.push(titleText);
    nodeRegistry.set('font-screen:2', screenNode);
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    sandbox.figma.root.children = [page];
    const items = [{ nodeId: 'font-screen:2', originalName: '事件卡片審核', displayNameZh: '事件卡片審核', displayNameEn: 'Event Card Review', canonicalId: 'event-card-review', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'List', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', functionSummary: '審核事件卡片', selected: true }];
    await applyOrganization(items, { autoSubstituteMissingFonts: true });
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(lastPosted.moved === 1 && lastPosted.skipped.length === 0, `開啟自動代換後，真正缺字型的畫面也應能成功搬移，實際 moved=${lastPosted.moved}，skipped=${JSON.stringify(lastPosted.skipped)}`);
    const substituted = lastPosted.substituted || [];
    assert(substituted.length === 1 && substituted[0].nodeId === 'font-screen:2', '應在結果中明確列出哪個項目被代換了字型');
    assert(substituted[0].fonts.some((f) => f.includes('FONTSPRING DEMO - Sinter Black')), '代換清單應包含實際被代換掉的原始字型名稱');
  })();

  await (async function testApplyOrganizationSkipsWithFriendlyReasonWhenSubstitutionDisabled() {
    nodeRegistry.clear();
    sandbox.figma.__loadedFonts = new Set();
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      if (font.family === 'FONTSPRING DEMO - Sinter Black') throw new Error('not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const screenNode = makeNode('FRAME', '事件卡片審核 Dark', { id: 'font-screen:3' });
    const titleText = makeNode('TEXT', '標題', { fontSegments: [{ start: 0, end: 4, fontName: { family: 'FONTSPRING DEMO - Sinter Black', style: 'Regular' } }] });
    titleText.parent = screenNode; screenNode.children.push(titleText);
    nodeRegistry.set('font-screen:3', screenNode);
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    sandbox.figma.root.children = [page];
    const items = [{ nodeId: 'font-screen:3', originalName: '事件卡片審核 Dark', displayNameZh: '事件卡片審核 Dark', displayNameEn: 'Event Card Review Dark', canonicalId: 'event-card-review-dark', kind: 'screen', sourceLayer: 'feature', status: 'approved', pageType: 'List', viewport: 'desktop', state: 'default', destination: '05_代表畫面 / Reference Screens', functionSummary: '審核事件卡片', selected: true }];
    await applyOrganization(items, {});
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(lastPosted.moved === 0 && lastPosted.skipped.length === 1, `未開啟自動代換時，真正缺字型的畫面仍應被略過而非強行搬移，實際 moved=${lastPosted.moved}`);
    assert(lastPosted.skipped[0].reason.includes('自動代換'), `略過原因應提示可開啟「找不到字型時自動代換」設定，而不是 Figma 原始錯誤訊息，實際：${lastPosted.skipped[0].reason}`);
    assert(!screenNode.parent, '搬移失敗時，節點不應被移動到任何地方（維持原狀）');
  })();

  // --- createMigrationPack / buildScreenGroupBaseIds / resolveUniqueCanonicalIds: a single
  // GPT review batch can cover SEVERAL distinct canonical screens under one feature (e.g.
  // 未上架/已上架/待結算 event lists all reviewed together as "event-management-list").
  // Screens have no canonicalId field of their own in the schema, so falling back to
  // feature.canonicalId for every one of them collapses them onto the same id — exactly the
  // "重複 canonicalId" export warning a real user hit. canonicalId is now guaranteed UNIQUE
  // per Hub node (no more "same group shares one id"), with the shared/original id preserved
  // as canonicalFamilyId instead. ---
  await (async function testCreateMigrationPackDisambiguatesMultipleCanonicalScreens() {
    nodeRegistry.clear();
    const screenA = makeNode('FRAME', '未上架事件列表', { id: 'a:1' });
    const screenAVariant = makeNode('FRAME', '未上架事件列表 Tablet', { id: 'a:2' });
    const screenB = makeNode('FRAME', '已上架事件列表', { id: 'b:1' });
    nodeRegistry.set('a:1', screenA); nodeRegistry.set('a:2', screenAVariant); nodeRegistry.set('b:1', screenB);

    const review = {
      feature: { nameZh: '事件管理列表', nameEn: 'Event Management List', canonicalId: 'event-management-list', moduleZh: '事件設置', moduleEn: 'Event Setup', pageType: 'List' },
      screens: [
        { nodeId: 'a:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'a:1', reason: '未上架代表畫面' },
        { nodeId: 'a:2', action: 'variant', viewport: 'tablet', state: 'default', differenceType: 'schema-variant', canonicalNodeId: 'a:1', reason: '未上架 Tablet variant' },
        { nodeId: 'b:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'b:1', reason: '已上架代表畫面' }
      ],
      components: [], aliases: [], notes: []
    };
    const choices = { screens: ['a:1', 'a:2', 'b:1'], components: [] };

    const createdSections = [];
    const originalCreateSection = sandbox.figma.createSection;
    sandbox.figma.createSection = () => { const n = originalCreateSection(); createdSections.push(n); return n; };
    await createMigrationPack(review, choices);
    sandbox.figma.createSection = originalCreateSection;

    const screenRecords = [];
    (function walk(node) {
      const meta = readMetadata(node);
      if (meta.kind === 'screen' && meta.canonicalId) screenRecords.push({ ...meta, nodeName: node.name });
      (node.children || []).forEach(walk);
    })(createdSections[0]);
    const canonicalIds = screenRecords.map((r) => r.canonicalId);

    assert(canonicalIds.length === 3, `Migration Pack 應複製 3 個畫面並各自帶有 canonicalId，實際 ${canonicalIds.length}`);
    assert(!canonicalIds.includes('event-management-list'), '同一 feature 內有多個代表畫面時，不應該全部退回同一個 feature.canonicalId');
    assert(new Set(canonicalIds).size === 3, `每個 Hub 節點的 canonicalId 現在應保證各自獨立（包含同一 canonicalNodeId 群組內的 variants），實際不同值數量 ${new Set(canonicalIds).size}`);

    const groupARecord = screenRecords.find((r) => r.nodeName === '未上架事件列表');
    const groupAVariantRecord = screenRecords.find((r) => r.nodeName === '未上架事件列表 Tablet' || r.canonicalId.includes('tablet'));
    const groupBRecord = screenRecords.find((r) => r.nodeName === '已上架事件列表');
    assert(groupARecord.canonicalFamilyId === groupAVariantRecord.canonicalFamilyId, '同一個 canonicalNodeId 群組內的 variants 應共用同一個 canonicalFamilyId，方便 AI/MCP 找出彼此');
    assert(groupARecord.canonicalFamilyId !== groupBRecord.canonicalFamilyId, '不同代表畫面群組應有各自獨立的 canonicalFamilyId');
    assert(groupBRecord.canonicalId === groupBRecord.canonicalFamilyId, '群組內只有單一節點時，canonicalId 與 canonicalFamilyId 應相同（不需額外字尾）');

    // Sanity check against the plugin's own export-time duplicate detector: canonicalId is
    // now unique per node by construction, so this must always come back empty.
    const dups = findDuplicateCanonicalIds(screenRecords);
    assert(dups.length === 0, `canonicalId 現在應保證每個節點各自獨立，不應偵測到重複，實際偵測到重複：${JSON.stringify(dups)}`);
  })();

  // --- createMigrationPack now groups screens by FUNCTION (one Section per canonicalNodeId
  // group) instead of bucketing everything by viewport first ("Screens / Desktop" etc.) — the
  // actual fix behind the layout spec: a function's Desktop/Tablet/Mobile variants land in ONE
  // Section together, named from the representative screen's own layer name, with Desktop
  // ordered before Tablet inside it. ---
  await (async function testCreateMigrationPackGroupsScreensByFunctionNotViewport() {
    nodeRegistry.clear();
    const listDesktop = makeNode('FRAME', 'event-management-list-desktop', { id: 'list:desktop', width: 400 });
    const listTablet = makeNode('FRAME', 'event-management-list-tablet', { id: 'list:tablet', width: 300 });
    const createDesktop = makeNode('FRAME', 'event-create-desktop', { id: 'create:desktop', width: 400 });
    nodeRegistry.set('list:desktop', listDesktop);
    nodeRegistry.set('list:tablet', listTablet);
    nodeRegistry.set('create:desktop', createDesktop);

    const review = {
      feature: { nameZh: '事件管理', nameEn: 'Event Management', canonicalId: 'event-management', moduleZh: '事件設置', moduleEn: 'Event Setup', pageType: 'List' },
      screens: [
        { nodeId: 'list:desktop', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'list:desktop', reason: '列表 Desktop' },
        { nodeId: 'list:tablet', action: 'variant', viewport: 'tablet', state: 'default', differenceType: 'schema-variant', canonicalNodeId: 'list:desktop', reason: '列表 Tablet' },
        { nodeId: 'create:desktop', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'create:desktop', reason: '新增 Desktop' }
      ],
      components: [], aliases: [], notes: []
    };
    const choices = { screens: ['list:desktop', 'list:tablet', 'create:desktop'], components: [] };

    const createdSections = [];
    const originalCreateSection = sandbox.figma.createSection;
    sandbox.figma.createSection = () => { const n = originalCreateSection(); createdSections.push(n); return n; };
    await createMigrationPack(review, choices);
    sandbox.figma.createSection = originalCreateSection;

    const packSection = createdSections[0];
    const topLevelGroups = packSection.children.filter((n) => n.type === 'SECTION');
    assert(topLevelGroups.length === 2, `應依功能分成 2 個 Section（Event Management List、Event Create），而不是依裝置分成多個 Screens/桶，實際 ${topLevelGroups.length}`);
    assert(!topLevelGroups.some((n) => /^Screens \//.test(n.name)), `不應再出現舊版依裝置分類的「Screens / ...」桶，實際名稱：${topLevelGroups.map((n) => n.name).join(', ')}`);

    const listGroup = topLevelGroups.find((n) => n.name === 'Event Management List');
    const createGroup = topLevelGroups.find((n) => n.name === 'Event Create');
    assert(listGroup, `應有一個名為 "Event Management List" 的功能 Section（依代表畫面圖層名稱推導），實際名稱：${topLevelGroups.map((n) => n.name).join(', ')}`);
    assert(createGroup, `應有一個名為 "Event Create" 的功能 Section，實際名稱：${topLevelGroups.map((n) => n.name).join(', ')}`);
    assert(topLevelGroups.every((n) => readMetadata(n).kind === 'function-section'), 'Migration Pack 的功能 Section 必須明確標成 wrapper，貼到 Intake 後才不會被當成巨大單一畫面');
    assert(topLevelGroups.every((n) => !readMetadata(n).canonicalId), 'Migration Pack 功能外框不可擁有資產 canonicalId');
    assert(listGroup.children.length === 2, `Event Management List Section 內應包含 Desktop 與 Tablet 共 2 個畫面，實際 ${listGroup.children.length}`);

    const desktopClone = listGroup.children.find((n) => readMetadata(n).viewport === 'desktop');
    const tabletClone = listGroup.children.find((n) => readMetadata(n).viewport === 'tablet');
    assert(desktopClone && tabletClone && desktopClone.x < tabletClone.x, `同一功能 Section 內，Desktop 應排在 Tablet 左邊，實際 desktop.x=${desktopClone && desktopClone.x} tablet.x=${tabletClone && tabletClone.x}`);
  })();

  // --- End-to-end reproduction of the user's SECOND real GPT payload: ALL screens grouped
  // under ONE canonicalNodeId, covering 3 functional contexts (已上架/未上架/待結算) × 2
  // themes (light/dark), several sharing the exact same viewport+state — plus a component
  // (event-more-actions-dialog) deliberately shared by two distinct "migrate" components.
  // The full createMigrationPack pipeline, followed by the export-time duplicate detector,
  // must land on ZERO duplicate warnings. ---
  await (async function testCreateMigrationPackHandlesSingleGroupThemeCollisions() {
    nodeRegistry.clear();
    const screenIds = ['s:pub-light-desktop', 's:pub-dark-desktop', 's:unpub-light-desktop', 's:settle-light-desktop'];
    for (const id of screenIds) nodeRegistry.set(id, makeNode('FRAME', id, { id }));
    nodeRegistry.set('c:pub-dialog', makeNode('COMPONENT', '已上架 More Actions Dialog', { id: 'c:pub-dialog' }));
    nodeRegistry.set('c:unpub-dialog', makeNode('COMPONENT', '未上架 More Actions Dialog', { id: 'c:unpub-dialog' }));

    const review = {
      feature: { nameZh: '事件管理列表', nameEn: 'Event Management List', canonicalId: 'event-management-list', moduleZh: '事件設置', moduleEn: 'Event Setup', pageType: 'List' },
      screens: screenIds.map((id) => ({ nodeId: id, action: 'variant', viewport: 'desktop', state: 'default', differenceType: 'feature-variant', canonicalNodeId: '4001:21072', reason: id })),
      components: [
        { nodeId: 'c:pub-dialog', action: 'migrate', nameZh: '已上架更多操作', nameEn: 'Published More Actions Dialog', canonicalId: 'event-more-actions-dialog', sourceLayer: 'feature', reason: '已上架情境' },
        { nodeId: 'c:unpub-dialog', action: 'migrate', nameZh: '未上架更多操作', nameEn: 'Unpublished More Actions Dialog', canonicalId: 'event-more-actions-dialog', sourceLayer: 'feature', reason: '未上架情境' }
      ],
      aliases: [], notes: []
    };
    const choices = { screens: screenIds, components: ['c:pub-dialog', 'c:unpub-dialog'] };

    const createdSections = [];
    const originalCreateSection = sandbox.figma.createSection;
    sandbox.figma.createSection = () => { const n = originalCreateSection(); createdSections.push(n); return n; };
    await createMigrationPack(review, choices);
    sandbox.figma.createSection = originalCreateSection;

    const allRecords = [];
    (function walk(node) {
      const meta = readMetadata(node);
      if ((meta.kind === 'screen' || meta.kind === 'component') && meta.canonicalId) allRecords.push(meta);
      (node.children || []).forEach(walk);
    })(createdSections[0]);

    assert(allRecords.length === 6, `應複製 4 個畫面＋2 個元件，共 6 筆記錄，實際 ${allRecords.length}`);
    const dups = findDuplicateCanonicalIds(allRecords);
    assert(dups.length === 0, `同一 canonicalNodeId 群組內的 theme/情境 collisions 與元件 collisions 都應被消歧義，不應出現重複警告，實際：${JSON.stringify(dups)}`);
    const screenFamilyIds = allRecords.filter((r) => r.kind === 'screen').map((r) => r.canonicalFamilyId);
    assert(screenFamilyIds.every((id) => id === 'event-management-list'), '單一群組時，畫面的 canonicalFamilyId 應保留 feature.canonicalId');
    const dialogFamilyIds = allRecords.filter((r) => r.kind === 'component').map((r) => r.canonicalFamilyId);
    assert(dialogFamilyIds.every((id) => id === 'event-more-actions-dialog'), '元件的 canonicalFamilyId 應保留原始共用的 canonicalId');
  })();

  // --- The exact bug a real user hit on a large batch: several screens sharing one font this
  // machine doesn't have. createMigrationPack clones each source BEFORE checking its fonts —
  // clone() (see makeNode above) inserts that clone as a real sibling of the source, exactly
  // like real Figma. If a clone that can't be safely moved is simply abandoned instead of
  // removed, every skipped item leaves an untouched duplicate sitting on the SOURCE page —
  // which is what made the file feel like it was silently accumulating extra layers while the
  // Migration Pack itself stayed empty. Also exercises the shared font cache: 3 screens using
  // the same missing font must still only trigger one failing figma.loadFontAsync() call. ---
  await (async function testCreateMigrationPackRemovesOrphanClonesAndReusesFontCache() {
    nodeRegistry.clear();
    const sourcePage = makeNode('PAGE', 'Key Screens');
    // Attach directly (bypassing appendChild's own font-load simulation) — these are fixtures
    // being ASSEMBLED before the test's font mock is even installed below, not a move/copy the
    // font gate should be checking.
    const attach = (parent, child) => { child.parent = parent; parent.children.push(child); };
    const makeScreen = (id, name) => {
      const screen = makeNode('FRAME', name, { id });
      const title = makeNode('TEXT', '標題', { fontSegments: [{ fontName: { family: 'Batch Fontspring Demo', style: 'Regular' } }] });
      attach(screen, title);
      attach(sourcePage, screen);
      nodeRegistry.set(id, screen);
      return screen;
    };
    const okScreen = makeNode('FRAME', '正常畫面（沒有缺字型）', { id: 'ok:1' });
    attach(sourcePage, okScreen);
    nodeRegistry.set('ok:1', okScreen);
    const missingA = makeScreen('missing:1', '缺字型畫面 A');
    const missingB = makeScreen('missing:2', '缺字型畫面 B');
    const missingC = makeScreen('missing:3', '缺字型畫面 C');
    const originalChildCount = sourcePage.children.length;

    const attempted = [];
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      attempted.push(`${font.family}::${font.style}`);
      if (font.family === 'Batch Fontspring Demo') throw new Error('font not installed');
      sandbox.figma.__loadedFonts.add(`${font.family}::${font.style}`);
    };
    const review = {
      feature: { nameZh: '事件管理', nameEn: 'Event Management', canonicalId: 'event-management', moduleZh: '事件設置', moduleEn: 'Event Setup', pageType: 'List' },
      screens: [
        { nodeId: 'ok:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'ok:1', reason: '代表畫面' },
        { nodeId: 'missing:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'missing:1', reason: '缺字型畫面 A' },
        { nodeId: 'missing:2', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'missing:2', reason: '缺字型畫面 B' },
        { nodeId: 'missing:3', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'missing:3', reason: '缺字型畫面 C' }
      ],
      components: [], aliases: [], notes: []
    };
    const choices = { screens: ['ok:1', 'missing:1', 'missing:2', 'missing:3'], components: [] };
    await createMigrationPack(review, choices, {});
    sandbox.figma.loadFontAsync = originalLoadFontAsync;

    assert(attempted.filter((f) => f === 'Batch Fontspring Demo::Regular').length === 1, `3 個畫面共用同一個缺失字型時，整個 Migration Pack 只應嘗試載入一次，實際呼叫 ${attempted.filter((f) => f === 'Batch Fontspring Demo::Regular').length} 次`);
    assert(lastPosted.copied === 1 && lastPosted.fontSkipped === 3, `應只複製沒有缺字型的那 1 個畫面，另外 3 個因缺字型略過，實際 copied=${lastPosted.copied} fontSkipped=${lastPosted.fontSkipped}`);
    assert(sourcePage.children.length === originalChildCount, `略過的畫面不應在來源頁留下未清理的複製品，來源頁節點數應維持 ${originalChildCount}，實際 ${sourcePage.children.length}`);
    assert(sourcePage.children.includes(okScreen) && sourcePage.children.includes(missingA) && sourcePage.children.includes(missingB) && sourcePage.children.includes(missingC), '來源頁上原本的畫面本身都不應被動到');
  })();

  // --- "已建立" tracking: createMigrationPack must record every nodeId it actually copies
  // (via figma.clientStorage, keyed by feature.canonicalId) so a later validate-review or
  // batch run for the same feature can recognise it was already migrated. ---
  await (async function testCreateMigrationPackRecordsPackedNodeIds() {
    nodeRegistry.clear();
    const sourcePage = makeNode('PAGE', 'Key Screens');
    const screen = makeNode('FRAME', '單一畫面', { id: 'single:1' });
    sourcePage.appendChild(screen);
    nodeRegistry.set('single:1', screen);
    const review = {
      feature: { nameZh: '單一測試', nameEn: 'Single Test', canonicalId: 'single-test', moduleZh: 'M', moduleEn: 'M', pageType: 'List', functionSummary: 'x' },
      screens: [{ nodeId: 'single:1', action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: 'single:1', reason: 'x', functionSummary: 'x' }],
      components: [], aliases: [], notes: []
    };
    const result = await createMigrationPack(review, { screens: ['single:1'], components: [] }, {});
    assert(Array.isArray(result.packedNodeIds) && result.packedNodeIds.includes('single:1'), `createMigrationPack 回傳值應包含更新後的 packedNodeIds，實際 ${JSON.stringify(result.packedNodeIds)}`);
    const packed = await getPackedNodeIds('single-test');
    assert(packed.has('single:1'), 'getPackedNodeIds 應能讀回剛剛建立的 nodeId');

    await validateReview(review);
    assert(Array.isArray(lastPosted.packedNodeIds) && lastPosted.packedNodeIds.includes('single:1'), `review-validation 應一併回報 packedNodeIds，讓 UI 知道哪些項目已建立過，實際 ${JSON.stringify(lastPosted.packedNodeIds)}`);
  })();

  // --- createMigrationPackBatches: the actual "60 個項目太麻煩、會忘記建立到哪" fix. Splits
  // a big checked selection into fixed-size chunks (each its own Migration Pack Section, so no
  // single pack risks the memory ceiling described above), and — the important part — treats
  // anything already recorded as "packed" for this feature as done, so re-running the SAME full
  // selection (e.g. because the person reopened the plugin and just left everything checked,
  // having forgotten how far they got) picks up only the remainder instead of duplicating. ---
  await (async function testCreateMigrationPackBatchesSplitsAndSkipsAlreadyPacked() {
    nodeRegistry.clear();
    const sourcePage = makeNode('PAGE', 'Key Screens');
    const screens = [];
    for (let i = 1; i <= 7; i += 1) {
      const screen = makeNode('FRAME', `畫面 ${i}`, { id: `batch:${i}` });
      sourcePage.appendChild(screen);
      nodeRegistry.set(`batch:${i}`, screen);
      screens.push(screen);
    }
    const review = {
      feature: { nameZh: '批次測試', nameEn: 'Batch Test', canonicalId: 'batch-test', moduleZh: '批次', moduleEn: 'Batch', pageType: 'List', functionSummary: 'x' },
      screens: screens.map((s, i) => ({ nodeId: s.id, action: 'keep', viewport: 'desktop', state: 'default', differenceType: 'different-screen', canonicalNodeId: s.id, reason: `畫面 ${i + 1}`, functionSummary: 'x' })),
      components: [], aliases: [], notes: []
    };
    const choices = { screens: screens.map((s) => s.id), components: [] };

    // Each Migration Pack also creates 5 internal sub-group Sections (Screens / Desktop etc.)
    // via createPackGroups — only the OUTER "📦 ..." pack Section itself is what should be one-
    // per-batch, so filter created sections down to those before counting.
    const createdSections = [];
    const originalCreateSection = sandbox.figma.createSection;
    sandbox.figma.createSection = () => { const s = makeNode('SECTION', 'Section'); createdSections.push(s); return s; };

    await createMigrationPackBatches(review, choices, {}, 3);
    sandbox.figma.createSection = originalCreateSection;
    const outerPackSections = createdSections.filter((s) => s.name.startsWith('📦'));

    assert(lastPosted.type === 'pack-batches-created', 'createMigrationPackBatches 完成後應送出 pack-batches-created 訊息');
    assert(lastPosted.totalBatches === 3, `7 個項目、每批 3 個，應切成 3 批（3+3+1），實際 ${lastPosted.totalBatches}`);
    assert(lastPosted.totalCopied === 7, `3 批加總應複製全部 7 個節點，實際 ${lastPosted.totalCopied}`);
    assert(
      lastPosted.batches.length === 3 && lastPosted.batches[0].copied === 3 && lastPosted.batches[1].copied === 3 && lastPosted.batches[2].copied === 1,
      `每批筆數應為 3/3/1，實際 ${JSON.stringify(lastPosted.batches.map((b) => b.copied))}`
    );
    assert(outerPackSections.length === 3, `應各自建立獨立的 Migration Pack Section，而不是全部塞進同一個，實際建立 ${outerPackSections.length} 個`);
    assert(
      outerPackSections[0].name.includes('分批 1/3') && outerPackSections[1].name.includes('分批 2/3') && outerPackSections[2].name.includes('分批 3/3'),
      `每個分批的 Section 名稱應標示批次序號，方便使用者辨識，實際 ${outerPackSections.map((s) => s.name).join(' | ')}`
    );

    const packedAfter = await getPackedNodeIds('batch-test');
    assert(packedAfter.size === 7, `全部 7 個 nodeId 都應被記錄為已建立，實際 ${packedAfter.size}`);

    const secondRoundSections = [];
    sandbox.figma.createSection = () => { const s = makeNode('SECTION', 'Section'); secondRoundSections.push(s); return s; };
    await createMigrationPackBatches(review, choices, {}, 3);
    sandbox.figma.createSection = originalCreateSection;

    assert(
      lastPosted.totalBatches === 0 && lastPosted.totalCopied === 0,
      `用同樣完整勾選（模擬使用者忘記進度、整批重新勾選）再跑一次，全部項目都應已被視為建立過而略過，實際 totalBatches=${lastPosted.totalBatches} totalCopied=${lastPosted.totalCopied}`
    );
    assert(lastPosted.alreadyPacked === 7, `應回報 7 個項目先前已建立過，實際 ${lastPosted.alreadyPacked}`);
    assert(secondRoundSections.length === 0, '已全部建立過時，不應再建立任何新的 Migration Pack Section（避免重複）');
  })();

  // --- renameCanonicalId: resolves a "重複 canonicalId" warning from 資產總覽 by retagging ONE
  // node with a new id IN PLACE — the node is never moved or deleted, so two legitimately
  // different assets that happen to collide on the same id can both be kept. Every Figma-native
  // channel that already carries the old id (layer name prefix, component .description) must
  // move together with it, so nothing is left half-renamed. ---
  await (async function testRenameCanonicalIdResolvesDuplicateWithoutDeletingEither() {
    nodeRegistry.clear();
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const badgeA = makeNode('COMPONENT', '[event-type-badge] 活動類型徽章 / Event Type Badge', { id: 'dup:a' });
    writeMetadata(badgeA, {
      kind: 'component', canonicalId: 'event-type-badge', canonicalFamilyId: 'event-type-badge',
      displayNameZh: '活動類型徽章', displayNameEn: 'Event Type Badge', functionSummary: '顯示活動類型', sourceLayer: 'feature', status: 'approved'
    });
    badgeA.description = buildComponentDescription({ canonicalId: 'event-type-badge', displayNameZh: '活動類型徽章', displayNameEn: 'Event Type Badge', functionSummary: '顯示活動類型', sourceLayer: 'feature', status: 'approved', canonicalFamilyId: 'event-type-badge' });
    featurePage.appendChild(badgeA);
    nodeRegistry.set('dup:a', badgeA);

    const badgeB = makeNode('COMPONENT', '[event-type-badge] 徽章規則主題 / Badge Rules Theme', { id: 'dup:b' });
    writeMetadata(badgeB, {
      kind: 'component', canonicalId: 'event-type-badge', canonicalFamilyId: 'event-type-badge',
      displayNameZh: '徽章規則主題', displayNameEn: 'Badge Rules Theme', functionSummary: '控制徽章顯示規則與主題色', sourceLayer: 'feature', status: 'approved'
    });
    badgeB.description = buildComponentDescription({ canonicalId: 'event-type-badge', displayNameZh: '徽章規則主題', displayNameEn: 'Badge Rules Theme', functionSummary: '控制徽章顯示規則與主題色', sourceLayer: 'feature', status: 'approved', canonicalFamilyId: 'event-type-badge' });
    featurePage.appendChild(badgeB);
    nodeRegistry.set('dup:b', badgeB);

    sandbox.figma.root.children = [featurePage];

    const before = await collectAllAssetRecords();
    assert(findDuplicateCanonicalIds(before).includes('event-type-badge'), '兩個不同資產共用同一個 canonicalId 時，掃描應先偵測到重複，測試前提設置有誤');

    await renameCanonicalId('dup:b', 'event-badge-rules-theme');

    assert(featurePage.children.includes(badgeA) && featurePage.children.includes(badgeB), 'renameCanonicalId 不應搬移或刪除任何一個節點，兩個資產都應原地保留');
    const after = await collectAllAssetRecords();
    assert(!findDuplicateCanonicalIds(after).includes('event-type-badge'), `重新命名其中一個之後，不應再偵測到 event-type-badge 重複，實際重複清單：${JSON.stringify(findDuplicateCanonicalIds(after))}`);
    assert(readMetadata(badgeA).canonicalId === 'event-type-badge', '沒有被重新命名的那一個，canonicalId 應維持不變');
    const renamed = readMetadata(badgeB);
    assert(renamed.canonicalId === 'event-badge-rules-theme', `被重新命名的節點 canonicalId 應更新，實際 ${renamed.canonicalId}`);
    assert(renamed.canonicalFamilyId === 'event-badge-rules-theme', `原本是單一 family（family id 等於自己的 canonicalId）時，改名後 family id 也應一併更新，實際 ${renamed.canonicalFamilyId}`);
    assert(badgeB.name.startsWith('[event-badge-rules-theme]'), `Figma 原生的圖層名稱前綴應同步更新，實際 ${badgeB.name}`);
    assert(badgeB.description.startsWith('[event-badge-rules-theme]'), `元件原生的 Description 前綴應同步更新，實際 ${badgeB.description}`);
    assert(badgeA.name.startsWith('[event-type-badge]'), '沒有被重新命名的節點，圖層名稱前綴不應被動到');
  })();

  // --- renameCanonicalId must not touch canonicalFamilyId when the node is genuinely one
  // variant among real siblings (family id already differs from its own canonicalId) — only
  // that one variant's own identity is changing, not the whole family's grouping. ---
  await (async function testRenameCanonicalIdKeepsFamilyIdForRealVariants() {
    nodeRegistry.clear();
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const variant = makeNode('COMPONENT', '[event-type-badge-desktop] 徽章 Desktop', { id: 'variant:1' });
    writeMetadata(variant, {
      kind: 'component', canonicalId: 'event-type-badge-desktop', canonicalFamilyId: 'event-type-badge',
      displayNameZh: '徽章', displayNameEn: 'Badge', functionSummary: 'x', sourceLayer: 'feature', status: 'approved'
    });
    featurePage.appendChild(variant);
    nodeRegistry.set('variant:1', variant);
    sandbox.figma.root.children = [featurePage];

    await renameCanonicalId('variant:1', 'event-type-badge-desktop-v2');
    const meta = readMetadata(variant);
    assert(meta.canonicalId === 'event-type-badge-desktop-v2', `canonicalId 應更新，實際 ${meta.canonicalId}`);
    assert(meta.canonicalFamilyId === 'event-type-badge', `這個節點本來就是某個 family 裡的一個 variant（family id 與自己的 canonicalId 不同），改名時不應動到 family id，實際 ${meta.canonicalFamilyId}`);
  })();

  // --- renameCanonicalId should refuse a plain node that was never tagged as a Hub screen or
  // component (e.g. the Migration Pack wrapper Section itself), rather than silently tagging
  // something that was never meant to carry its own canonicalId. ---
  await (async function testRenameCanonicalIdRejectsUntaggedNode() {
    nodeRegistry.clear();
    const plain = makeNode('FRAME', '普通畫面', { id: 'plain:1' });
    nodeRegistry.set('plain:1', plain);
    let threw = false;
    try { await renameCanonicalId('plain:1', 'some-id'); } catch (_) { threw = true; }
    assert(threw, '對一個從未被標記為 screen/component 的節點呼叫 renameCanonicalId，應該丟出錯誤，而不是靜默寫入');
  })();

  // --- Asset Overview can repair a missing functionSummary without moving the asset back to
  // Intake. Components mirror plugin-managed text into native Description; screens keep it in
  // metadata; an unrelated hand-written component Description must never be overwritten. ---
  await (async function testUpdateFunctionSummaryInPlace() {
    nodeRegistry.clear();
    const page = makeNode('PAGE', '04_功能元件 / Feature Components');
    const component = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status', { id: 'summary:component' });
    writeMetadata(component, {
      kind: 'component', canonicalId: 'event-status', canonicalFamilyId: 'event-status',
      displayNameZh: '事件狀態', displayNameEn: 'Event Status', functionSummary: '', sourceLayer: 'feature', status: 'approved'
    });
    component.description = buildComponentDescription({
      canonicalId: 'event-status', canonicalFamilyId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status',
      functionSummary: '', sourceLayer: 'feature', status: 'approved'
    });
    page.appendChild(component);
    nodeRegistry.set(component.id, component);

    const screen = makeNode('FRAME', '[event-list] 事件列表 / Event List', { id: 'summary:screen' });
    writeMetadata(screen, { kind: 'screen', canonicalId: 'event-list', canonicalFamilyId: 'event-list', displayNameZh: '事件列表', functionSummary: '' });
    page.appendChild(screen);
    nodeRegistry.set(screen.id, screen);

    const custom = makeNode('COMPONENT', '[legacy-badge] 舊徽章 / Legacy Badge', { id: 'summary:custom' });
    writeMetadata(custom, { kind: 'component', canonicalId: 'legacy-badge', canonicalFamilyId: 'legacy-badge', displayNameZh: '舊徽章', displayNameEn: 'Legacy Badge', functionSummary: '' });
    custom.description = '這是設計團隊手寫的特殊注意事項，請勿覆蓋。';
    page.appendChild(custom);
    nodeRegistry.set(custom.id, custom);
    sandbox.figma.root.children = [page];

    await updateFunctionSummary(component.id, '顯示事件目前狀態，供列表與詳情頁辨識。');
    assert(readMetadata(component).functionSummary.includes('顯示事件目前狀態'), '資產總覽儲存後應更新 Component 的 functionSummary metadata');
    assert(component.description.includes('顯示事件目前狀態'), '插件管理的 Component Description 應同步新功能說明');
    assert(lastPosted && lastPosted.type === 'function-summary-updated' && lastPosted.nativeDescriptionUpdated === true, '應回報元件 Description 已同步');

    await updateFunctionSummary(screen.id, '供營運人員搜尋、篩選及批次處理事件。');
    assert(readMetadata(screen).functionSummary.includes('供營運人員'), '畫面沒有原生 Description，但 functionSummary metadata 仍應直接補齊');

    const mobile = makeNode('FRAME', '[event-list-mobile] 事件列表手機版 / Event List Mobile', { id: 'summary:mobile' });
    writeMetadata(mobile, { kind: 'screen', canonicalId: 'event-list-mobile', canonicalFamilyId: 'event-list', displayNameZh: '事件列表手機版', functionSummary: '' });
    page.appendChild(mobile);
    nodeRegistry.set(mobile.id, mobile);
    await updateFamilyFunctionSummary(screen.id, '供營運人員跨裝置搜尋與管理事件。');
    assert(readMetadata(screen).functionSummary.includes('跨裝置') && readMetadata(mobile).functionSummary.includes('跨裝置'), '套用同 family 應一次更新 Desktop／Mobile 等全部 variants');
    assert(lastPosted.count === 2 && lastPosted.familyId === 'event-list', `同 family 更新結果應回報 2 筆，實際 ${lastPosted.count}`);

    await updateFunctionSummary(custom.id, '顯示舊版流程的狀態徽章。');
    assert(readMetadata(custom).functionSummary.includes('舊版流程'), '手寫 Description 的元件仍應更新索引 metadata');
    assert(custom.description.startsWith('這是設計團隊手寫的特殊注意事項，請勿覆蓋。'), '非插件格式的手寫 Description 原文不應被覆蓋');
    assert(custom.description.includes('--- Backoffice Design Hub ---') && custom.description.includes('顯示舊版流程的狀態徽章'), '手寫 Description 後應追加插件管理區塊，讓 MCP 也能讀到功能說明');
    assert(lastPosted.nativeDescriptionPreserved === true, '應告知 UI 原本的手寫 Description 已保留');

    await updateFunctionSummary(custom.id, '供營運人員辨識舊版事件狀態。');
    assert((custom.description.match(/--- Backoffice Design Hub ---/g) || []).length === 1, '再次編輯應更新既有插件區塊，不可重複追加');
    assert(custom.description.includes('供營運人員辨識舊版事件狀態'), '再次編輯後 MCP 可見區塊應改成最新功能說明');

    let emptyRejected = false;
    try { await updateFunctionSummary(screen.id, '   '); } catch (_) { emptyRejected = true; }
    assert(emptyRejected, '功能說明不可儲存為空白，避免 review-queue 警告立刻復發');
  })();

  // --- collectHubLibraryIndex: walks the Hub's organized pages (never Intake/Guide) and
  // picks up already-migrated screens/components for cross-scan duplicate detection. ---
  await (async function testCollectHubLibraryIndex() {
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const migratedComponent = makeNode('COMPONENT', '事件狀態 / Event Status', { id: 'hub:comp:1' });
    migratedComponent.key = 'figma-key-abc';
    writeMetadata(migratedComponent, { kind: 'component', canonicalId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status' });
    featurePage.appendChild(migratedComponent);

    const intakePage = makeNode('PAGE', '06_待整理 / Intake');
    const notYetOrganized = makeNode('FRAME', '尚未整理的畫面');
    intakePage.appendChild(notYetOrganized);

    sandbox.figma.root.children = [featurePage, intakePage];
    const index = await collectHubLibraryIndex();
    assert(index.length === 1, `collectHubLibraryIndex 應只收錄已整理的資產，實際 ${index.length}`);
    assert(index[0].canonicalId === 'event-status' && index[0].key === 'figma-key-abc', 'collectHubLibraryIndex 應保留 canonicalId 與 Figma key');
    const excluded = await collectHubLibraryIndex('04_功能元件 / Feature Components');
    assert(excluded.length === 0, 'collectHubLibraryIndex 應排除傳入的 excludePageName（正在掃描的來源頁）');
  })();

  // --- layoutChildren / arrangeGrid: content-driven sizing, no more hardcoded canvas
  // dimensions or a single unbroken row that made real Migration Packs balloon into absurd,
  // overlapping layouts ("2600 × 26067"). ---
  (function testLayoutIsContentDrivenAndWraps() {
    const section = makeNode('SECTION', 'Wrap Test');
    // Three 1000-wide children with a 40 gap: first two fit one row (<=2400), third must wrap.
    const a = makeNode('FRAME', 'A', { width: 1000, height: 200 });
    const b = makeNode('FRAME', 'B', { width: 1000, height: 300 });
    const c = makeNode('FRAME', 'C', { width: 1000, height: 150 });
    section.appendChild(a); section.appendChild(b); section.appendChild(c);
    layoutChildren(section, 40, 20);
    assert(a.y === b.y, '同一列的子節點應有相同的 y');
    assert(c.y > a.y, '超出行寬上限的子節點應換行，而不是無限延伸成一整行');
    assert(section.width < 2600 && section.width > 0, `layoutChildren 應依實際內容重新計算寬度，而不是固定寫死，實際 ${section.width}`);
    assert(section.height > b.height, `layoutChildren 換行後高度應包含第二列的內容，而不是只等於單列最大高度，實際 ${section.height}`);

    // arrangeGrid — the primitive that arranges a SET OF SECTIONS (function-group Sections
    // inside a Migration Pack, or module Sections on a Hub page) — must be equally
    // content-driven, wrapping into a new row once the given row-width cap is exceeded.
    const group1 = makeNode('SECTION', 'Event Management List', { width: 3000, height: 500 });
    const group2 = makeNode('SECTION', 'Components', { width: 400, height: 200 });
    const size = arrangeGrid([group1, group2], { gapX: 100, gapY: 100, padding: 80, maxRowWidth: 3200 });
    assert(group2.y > group1.y, '超出列寬上限時，下一個 Section 應換到下一列，而不是互相重疊');
    assert(size.width >= group1.width, `arrangeGrid 回傳的寬度應以最寬的內容為準，而不是寫死，實際 ${size.width}`);
    assert(size.height >= group1.height + group2.height, 'arrangeGrid 回傳的高度應反映所有列疊加後的實際內容');
  })();

  // --- The exact bug behind a real batch's "screens overlapping in a diagonal stack": one
  // child reporting an unusable width (undefined/NaN/0 right after clone, or a stale read)
  // used to poison the running x/rowHeight accumulator with NaN — once that happens, every
  // wrap-check and position for every LATER child in the same group silently evaluates false,
  // so every screen after the bad one gets stacked on the exact same spot instead of laid
  // out into the grid. layoutChildren must fall back to a sane placeholder size for that one
  // child and keep laying out everything after it normally. ---
  (function testLayoutChildrenSurvivesUnusableWidth() {
    const section = makeNode('SECTION', 'Bad Width Test');
    const a = makeNode('FRAME', 'A', { width: 400, height: 200 });
    const bad = makeNode('FRAME', 'Bad', { width: 400, height: 200 });
    bad.width = undefined; // simulates a node whose width isn't a usable number right after clone()
    const c = makeNode('FRAME', 'C', { width: 400, height: 200 });
    section.appendChild(a); section.appendChild(bad); section.appendChild(c);
    layoutChildren(section, 40, 20, 2400);
    assert(Number.isFinite(bad.x) && Number.isFinite(bad.y), '寬度不可用的節點本身仍應被安全地放到某個座標，而不是讓後續全部崩潰');
    assert(c.x > bad.x, `寬度不可用的節點不應讓後面的節點全部疊在同一個位置，實際 bad.x=${bad.x} c.x=${c.x}`);
    assert(Number.isFinite(section.width) && Number.isFinite(section.height), `即使有節點寬度不可用，Section 最終仍應得到有效的數值尺寸，實際 width=${section.width} height=${section.height}`);
  })();

  // --- settings.layoutMode replaces the old hubLayoutDirection 'horizontal'/'vertical' toggle
  // with the 4 modes from the layout spec: 'grid' (default, bounded width-wrap — what used to
  // be the implicit-only default), 'vertical' (one item per row, top-to-bottom), 'horizontal'
  // (a single unbounded row — the explicit LEGACY opt-in for "保留目前舊版橫向排法", never the
  // default), and 'original' (no repositioning at all). ---
  (function testLayoutChildrenLayoutModes() {
    const gridSection = makeNode('SECTION', 'Grid Mode');
    const g1 = makeNode('FRAME', 'A', { width: 1000, height: 200 });
    const g2 = makeNode('FRAME', 'B', { width: 1000, height: 300 });
    const g3 = makeNode('FRAME', 'C', { width: 1000, height: 150 });
    gridSection.appendChild(g1); gridSection.appendChild(g2); gridSection.appendChild(g3);
    layoutChildren(gridSection, 40, 20, 2400); // omitted mode must default to 'grid'
    assert(g1.y === g2.y, "省略 mode 時應預設為 'grid'，依寬度換行、同一列 y 相同");
    assert(g3.y > g1.y, "'grid' 模式超出列寬時應換到下一列");

    const vSection = makeNode('SECTION', 'Vertical Mode');
    const v1 = makeNode('FRAME', 'A', { width: 300, height: 200 });
    const v2 = makeNode('FRAME', 'B', { width: 300, height: 200 });
    const v3 = makeNode('FRAME', 'C', { width: 300, height: 200 });
    vSection.appendChild(v1); vSection.appendChild(v2); vSection.appendChild(v3);
    layoutChildren(vSection, 40, 20, undefined, 'vertical');
    assert(v1.x === v2.x && v2.x === v3.x, "'vertical' 模式下每個項目應各自佔一列，x 應相同");
    assert(v1.y < v2.y && v2.y < v3.y, "'vertical' 模式應由上往下排列，不換行");

    const hSection = makeNode('SECTION', 'Horizontal Mode');
    const h1 = makeNode('FRAME', 'A', { width: 1000, height: 200 });
    const h2 = makeNode('FRAME', 'B', { width: 1000, height: 200 });
    const h3 = makeNode('FRAME', 'C', { width: 1000, height: 200 });
    hSection.appendChild(h1); hSection.appendChild(h2); hSection.appendChild(h3);
    layoutChildren(hSection, 40, 20, undefined, 'horizontal');
    assert(h1.y === h2.y && h2.y === h3.y, "'horizontal'（舊版橫向排法）應維持單一列，完全不換行");
    assert(h3.x > h2.x && h2.x > h1.x, "'horizontal' 模式下的項目應持續往右排列");

    const oSection = makeNode('SECTION', 'Original Mode');
    const o1 = makeNode('FRAME', 'A', { width: 300, height: 200 });
    o1.x = 123; o1.y = 456;
    oSection.appendChild(o1);
    layoutChildren(oSection, 40, 20, undefined, 'original');
    assert(o1.x === 123 && o1.y === 456, "'原始位置' 模式不應變動任何節點的座標");
  })();

  // --- resolveGridLimits: 'Auto'（推薦預設）由插件自行決定合理的最大列寬，而不是完全不設限；
  // 明確指定「每列最多群組」或「最大列寬」時應優先採用該值。 ---
  (function testResolveGridLimitsAutoAndExplicit() {
    const autoLimits = resolveGridLimits({});
    assert(autoLimits.maxRowWidth === 9000, `Auto（預設）應由插件自行決定一個合理的最大列寬，而不是完全不設限，實際 ${JSON.stringify(autoLimits)}`);
    const perRowLimits = resolveGridLimits({ gridMaxPerRow: 4 });
    assert(perRowLimits.maxPerRow === 4, `明確指定「每列最多群組」時應優先採用，實際 ${JSON.stringify(perRowLimits)}`);
    const widthLimits = resolveGridLimits({ gridMaxRowWidth: 8000 });
    assert(widthLimits.maxRowWidth === 8000, `明確指定「最大列寬」時應採用該值，實際 ${JSON.stringify(widthLimits)}`);
    const autoStringLimits = resolveGridLimits({ gridMaxPerRow: 'auto', gridMaxRowWidth: 'auto' });
    assert(autoStringLimits.maxRowWidth === 9000, `字串 "auto" 也應視為未設定，回退到插件預設值，實際 ${JSON.stringify(autoStringLimits)}`);
  })();

  // --- arrangeSectionsByLayoutMode: the between-FUNCTION (or between-MODULE) 2D grid — wraps
  // to a new row once either the max-per-row count or the row-width cap is hit, and 'vertical'
  // stacks one group per row instead. This is what actually stops a big batch from growing into
  // one endless line, in either direction. ---
  (function testArrangeSectionsByLayoutModeWrapsAndSupportsVertical() {
    const outer = makeNode('SECTION', 'Outer');
    const s1 = makeNode('SECTION', 'Fn 1', { width: 500, height: 500 });
    const s2 = makeNode('SECTION', 'Fn 2', { width: 500, height: 500 });
    const s3 = makeNode('SECTION', 'Fn 3', { width: 500, height: 500 });
    const s4 = makeNode('SECTION', 'Fn 4', { width: 500, height: 500 });
    arrangeSectionsByLayoutMode(outer, [s1, s2, s3, s4], { layoutMode: 'grid', gridMaxPerRow: 3 });
    assert(s1.y === s2.y && s2.y === s3.y, '每列最多群組=3 時，前 3 個 Section 應在同一列');
    assert(s4.y > s1.y, '第 4 個 Section 應換到下一列，而不是無限往右延伸');
    assert(outer.width > 0 && outer.height > 0, '外層 Section 應依實際排列結果重新計算尺寸');

    arrangeSectionsByLayoutMode(outer, [s1, s2, s3], { layoutMode: 'vertical' });
    assert(s1.x === s2.x && s2.x === s3.x, "layoutMode 'vertical' 時，每個功能應各自佔一列（x 相同）");
    assert(s1.y < s2.y && s2.y < s3.y, "layoutMode 'vertical' 應由上往下排列");
  })();

  // --- groupScreensByFunction / deriveFunctionLabel / functionGroupLabel: the "以功能作為主要
  // 群組" requirement — screens sharing one canonicalNodeId (GPT Review's own field for a
  // representative screen + its RWD/state variants) belong to the same function, and the
  // function's Section name is derived from the representative's own Figma layer name with
  // viewport/state tokens stripped off. ---
  (function testGroupScreensByFunctionGroupsByCanonicalNodeId() {
    const screens = [
      { nodeId: 'a:1', canonicalNodeId: 'rep:1' },
      { nodeId: 'a:2', canonicalNodeId: 'rep:1' },
      { nodeId: 'b:1', canonicalNodeId: 'rep:2' },
      { nodeId: 'c:1' } // no canonicalNodeId of its own -> its own standalone group
    ];
    const selected = new Set(['a:1', 'a:2', 'b:1', 'c:1']);
    const groups = groupScreensByFunction(screens, selected);
    assert(groups.length === 3, `應依 canonicalNodeId 分成 3 組（3 個功能），實際 ${groups.length}`);
    const groupA = groups.find((g) => g.groupId === 'rep:1');
    assert(groupA && groupA.items.length === 2, 'canonicalNodeId 相同的畫面應歸為同一組（同一功能）');
    const groupC = groups.find((g) => g.groupId === 'c:1');
    assert(groupC && groupC.items.length === 1, '沒有 canonicalNodeId 的畫面應以自己的 nodeId 獨立成一組');
  })();

  (function testDeriveFunctionLabelStripsViewportAndStateTokens() {
    assert(deriveFunctionLabel('event-management-list-desktop') === 'Event Management List', `應去除裝置字尾並轉為可讀名稱，實際 ${deriveFunctionLabel('event-management-list-desktop')}`);
    assert(deriveFunctionLabel('event-management-list-tablet') === 'Event Management List', '不同裝置字尾應得到相同的功能名稱，方便同一功能的三個尺寸歸為同一組');
    assert(deriveFunctionLabel('event-create-mobile-empty') === 'Event Create', `應同時去除裝置與 State 字尾，實際 ${deriveFunctionLabel('event-create-mobile-empty')}`);
    assert(deriveFunctionLabel('[event-status] 事件狀態') === '事件狀態', '應去除 canonicalId 前綴標籤，只保留可讀名稱');
  })();

  await (async function testFunctionGroupLabelUsesRepresentativeNodeName() {
    nodeRegistry.clear();
    const rep = makeNode('FRAME', 'event-management-list-desktop', { id: 'rep:1' });
    nodeRegistry.set('rep:1', rep);
    const label = await functionGroupLabel('rep:1', [{ nodeId: 'rep:1' }]);
    assert(label === 'Event Management List', `應以代表節點目前的圖層名稱推導功能名稱，實際 ${label}`);
    const fallbackLabel = await functionGroupLabel('missing:1', [{ nodeId: 'missing:1' }]);
    assert(fallbackLabel, `代表節點已找不到時，仍應回傳一個可用的名稱而不是拋出例外，實際 ${fallbackLabel}`);
  })();

  // --- layoutFunctionSection: within one function's Section, Desktop → Tablet → Mobile as
  // side-by-side columns, and — when a device has more than one State — Default → Empty →
  // Loading → Error stacked top-to-bottom inside that device's column. Reads each child's own
  // metadata rather than insertion order, since createMigrationPack appends screens in whatever
  // order GPT Review listed them, not in device/state order. ---
  (function testLayoutFunctionSectionOrdersDeviceAndState() {
    const section = makeNode('SECTION', 'Event Management List');
    const desktopDefault = makeNode('FRAME', 'Desktop Default', { width: 300, height: 200 });
    writeMetadata(desktopDefault, { kind: 'screen', canonicalId: 'x1', viewport: 'desktop', state: 'default' });
    const desktopEmpty = makeNode('FRAME', 'Desktop Empty', { width: 300, height: 200 });
    writeMetadata(desktopEmpty, { kind: 'screen', canonicalId: 'x2', viewport: 'desktop', state: 'empty' });
    const tablet = makeNode('FRAME', 'Tablet', { width: 300, height: 200 });
    writeMetadata(tablet, { kind: 'screen', canonicalId: 'x3', viewport: 'tablet', state: 'default' });
    const mobile = makeNode('FRAME', 'Mobile', { width: 300, height: 200 });
    writeMetadata(mobile, { kind: 'screen', canonicalId: 'x4', viewport: 'mobile', state: 'default' });
    // Appended out of device/state order on purpose — layoutFunctionSection must sort by
    // metadata, not by insertion order.
    section.appendChild(mobile); section.appendChild(desktopEmpty); section.appendChild(tablet); section.appendChild(desktopDefault);
    layoutFunctionSection(section, 40, 20);
    assert(desktopDefault.x === desktopEmpty.x, 'Desktop 的不同 State 應排在同一欄（相同 x）');
    assert(desktopDefault.y < desktopEmpty.y, '同一裝置內，State 應依 Default → Empty → Loading → Error 排序（Default 在最上面）');
    assert(tablet.x > desktopDefault.x, 'Tablet 欄應排在 Desktop 欄的右邊');
    assert(mobile.x > tablet.x, 'Mobile 欄應排在 Tablet 欄的右邊（Desktop → Tablet → Mobile 順序）');
  })();

  // --- applyOrganization keeps permanent Hub pages flat: Page -> function Section -> asset.
  // Three unrelated families should become three top-level Sections, balanced side-by-side,
  // without recreating v1.1.8's one giant module wrapper. ---
  await (async function testApplyOrganizationDefaultsToGridHubLayout() {
    nodeRegistry.clear();
    const intakePage = makeNode('PAGE', '06_待整理 / Intake');
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const screens = [1, 2, 3].map((i) => {
      const s = makeNode('FRAME', `畫面 ${i}`, { id: `hz:${i}`, width: 300, height: 1400 });
      intakePage.appendChild(s);
      nodeRegistry.set(`hz:${i}`, s);
      return s;
    });
    sandbox.figma.root.children = [intakePage, featurePage];
    const items = screens.map((s, i) => ({
      nodeId: s.id, selected: true, originalName: s.name, displayNameZh: `畫面 ${i + 1}`, displayNameEn: `Screen ${i + 1}`,
      canonicalId: `hz-screen-${i + 1}`, sourceLayer: 'feature', status: 'approved', destination: '04_功能元件 / Feature Components',
      pageType: 'List', functionSummary: 'x', moduleZh: '批次模組', moduleEn: 'Batch Module', kind: 'screen', viewport: 'desktop', state: 'default'
    }));
    await applyOrganization(items, {});
    const moduleSections = featurePage.children.filter((n) => readMetadata(n).kind === 'module-section');
    const functionSections = featurePage.children.filter((n) => readMetadata(n).kind === 'function-section');
    assert(moduleSections.length === 0, '永久索引頁不可再建立包住全部內容的巨型模組 Section');
    assert(functionSections.length === 3, `三個不同 family 應建立 3 個頂層功能 Section，實際 ${functionSections.length}`);
    assert(functionSections.every((section) => familyAssets(section).length === 1), '每個功能 Section 應透過 Theme × Device 小分組保留自己的真實畫面');
    assert(functionSections.every((section) => section.y === functionSections[0].y), `預設平衡 grid 下三個窄功能區應排在同一列，實際 y：${JSON.stringify(functionSections.map((n) => n.y))}`);
    assert(new Set(functionSections.map((section) => section.x)).size === 3, `同列功能區應各有不同 x，實際 ${JSON.stringify(functionSections.map((n) => n.x))}`);
  })();

  // --- Permanent Hub hierarchy: variants of one canonical family must remain together in a
  // nested function Section after Intake is applied. This is the missing permanent layer that
  // previously let one module grow into an endless vertical strip. ---
  await (async function testApplyOrganizationKeepsPermanentFunctionFamilyLayer() {
    nodeRegistry.clear();
    const intakePage = makeNode('PAGE', '06_待整理 / Intake');
    const referencePage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const variants = [
      ['fam:desktop', 'desktop', 1200, 900],
      ['fam:tablet', 'tablet', 760, 900],
      ['fam:mobile', 'mobile', 390, 900]
    ].map(([id, viewport, width, height]) => {
      const node = makeNode('FRAME', `${viewport} light`, { id, width, height });
      intakePage.appendChild(node); nodeRegistry.set(id, node); return { node, viewport };
    });
    sandbox.figma.root.children = [intakePage, referencePage];
    const items = variants.map(({ node, viewport }) => ({
      nodeId: node.id, selected: true, originalName: node.name,
      displayNameZh: `事件列表 ${viewport}`, displayNameEn: `Event List ${viewport}`,
      canonicalId: `event-list-${viewport}-light`, canonicalFamilyId: 'event-list', functionId: 'event-list',
      sourceLayer: 'feature', status: 'approved', destination: '05_代表畫面 / Reference Screens',
      pageType: 'List', functionSummary: '列出事件', moduleZh: '事件管理', moduleEn: 'Event Management',
      kind: 'screen', viewport, theme: 'light', state: 'default'
    }));
    await applyOrganization(items, {});
    const moduleSections = referencePage.children.filter((n) => readMetadata(n).kind === 'module-section');
    const functionSections = referencePage.children.filter((n) => readMetadata(n).kind === 'function-section');
    assert(moduleSections.length === 0, '同 family 的 variants 仍不需要巨型模組外框');
    assert(functionSections.length === 1, `同一 canonicalFamilyId 應只建立 1 個永久功能 Section，實際 ${functionSections.length}`);
    assert(functionSections[0].children.length === 3, `Light 列應建立 Desktop/Tablet/Mobile 三個小 Section，實際 ${functionSections[0].children.length}`);
    assert(functionSections[0].children.every((n) => readMetadata(n).kind === 'variant-group'), '功能 Section 的直接子層應是可閱讀的 Theme × Device 小 Section');
    assert(functionSections[0].getPluginData('canonicalId') === '', '功能外框本身不可帶 canonicalId，避免 MD 把外框重複索引成資產');
    assert(new Set(familyAssets(functionSections[0]).map((n) => readMetadata(n).canonicalId)).size === 3, '重新分層不可改掉三張真實畫面各自的 canonicalId');
  })();

  // --- The permanent family layout is a fixed Theme × Device matrix, independent of input
  // insertion order. Every theme is one row and Desktop/Tablet/Mobile keep fixed columns. ---
  await (async function testPermanentFunctionUsesStableThemeDeviceMatrix() {
    const section = makeNode('SECTION', '事件參數管理');
    writeMetadata(section, { kind: 'function-section', canonicalFamilyId: 'event-parameters' });
    const variants = [
      ['mobile-dark', 'mobile', 'dark'], ['tablet-light', 'tablet', 'light'],
      ['desktop-dark', 'desktop', 'dark'], ['mobile-light', 'mobile', 'light'],
      ['desktop-light', 'desktop', 'light'], ['tablet-dark', 'tablet', 'dark']
    ].map(([id, viewport, theme]) => {
      const node = makeNode('FRAME', id, { id, width: viewport === 'desktop' ? 1200 : viewport === 'tablet' ? 760 : 390, height: 900 });
      writeMetadata(node, { kind: 'screen', canonicalId: id, canonicalFamilyId: 'event-parameters', viewport, theme, state: 'default' });
      section.appendChild(node);
      return node;
    });
    await layoutPermanentFunctionSection(section, 100, {}, new Map());
    const groups = new Map(section.children.map((group) => [variantGroupKey(readMetadata(group).viewport, readMetadata(group).theme), group]));
    const ld = groups.get('desktop|light'); const lt = groups.get('tablet|light'); const lm = groups.get('mobile|light');
    const dd = groups.get('desktop|dark'); const dt = groups.get('tablet|dark'); const dm = groups.get('mobile|dark');
    assert(groups.size === 6, `完整 RWD × Theme 應建立 6 個小 Section，實際 ${groups.size}`);
    assert(ld.x < lt.x && lt.x < lm.x, 'Light 列的裝置順序必須固定 Desktop → Tablet → Mobile');
    assert(dd.x < dt.x && dt.x < dm.x, 'Dark 列的裝置順序必須固定 Desktop → Tablet → Mobile');
    assert(ld.x === dd.x && lt.x === dt.x && lm.x === dm.x, '同一裝置在 Light/Dark 兩列必須使用相同欄位 x');
    assert(ld.y === lt.y && lt.y === lm.y, '所有 Light 小 Section 必須位於同一列');
    assert(dd.y === dt.y && dt.y === dm.y && dd.y > ld.y, '所有 Dark 小 Section 必須位於下一列，不可和 Light 混排');
  })();

  // --- A missing Desktop variant must not cause Tablet to jump into the first column. This
  // blank-space reservation is what makes each family immediately scannable. ---
  await (async function testTabletKeepsMiddleColumnWhenDesktopMissing() {
    const section = makeNode('SECTION', '只有平板與手機');
    writeMetadata(section, { kind: 'function-section', canonicalFamilyId: 'tablet-mobile-only' });
    for (const [id, viewport, width] of [['tablet-only', 'tablet', 760], ['mobile-only', 'mobile', 390]]) {
      const node = makeNode('FRAME', id, { id, width, height: 900 });
      writeMetadata(node, { kind: 'screen', canonicalId: id, canonicalFamilyId: 'tablet-mobile-only', viewport, theme: 'light', state: 'default' });
      section.appendChild(node);
    }
    await layoutPermanentFunctionSection(section, 100, {}, new Map());
    const groups = section.children;
    const tablet = groups.find((g) => readMetadata(g).viewport === 'tablet');
    const mobile = groups.find((g) => readMetadata(g).viewport === 'mobile');
    assert(tablet.x > 1000, `缺 Desktop 時 Tablet 仍應保留在第二欄，而不是跑到最左邊，實際 x=${tablet.x}`);
    assert(mobile.x > tablet.x, 'Mobile 仍應位於 Tablet 右側');
  })();

  // --- Component pages must not inherit the screen matrix's reserved 1520/848/470px device
  // slots. Most atomic components are viewport/theme unknown; their wrapper should hug the
  // content at the upper-left instead of placing it several thousand pixels to the right. ---
  await (async function testUnknownComponentUsesCompactContentSizedLayout() {
    const section = makeNode('SECTION', '事件分類欄');
    writeMetadata(section, { kind: 'function-section', canonicalFamilyId: 'event-classification-cell' });
    const component = makeNode('COMPONENT', '事件分類欄', { id: 'component:compact', width: 180, height: 64 });
    writeMetadata(component, {
      kind: 'component', canonicalId: 'event-classification-cell', canonicalFamilyId: 'event-classification-cell',
      viewport: 'unknown', theme: 'unknown', state: 'default'
    });
    section.appendChild(component);

    await layoutPermanentFunctionSection(section, 100, {}, new Map());

    const group = component.parent;
    assert(readMetadata(group).kind === 'variant-group', '元件仍應保留 Theme × Device 語意分組');
    assert(group.x === 40, `只有 unknown 的元件分組應從左側 padding 開始，不可排在第四個空欄後，實際 x=${group.x}`);
    assert(section.width <= 600, `單一小元件的功能 Section 應貼合內容，不可保留數千像素空白，實際 width=${section.width}`);
    assert(group.width <= 400, `元件小 Section 應依內容縮放，實際 width=${group.width}`);
    assert(component.x === 28 && component.y === 28, `元件應位於小 Section 的緊湊 padding，實際 x=${component.x}, y=${component.y}`);
  })();

  // --- Even when a component family has several explicit device groups, compact layout keeps
  // only populated columns while preserving their semantic Desktop → Tablet → Mobile order. ---
  await (async function testComponentFamilyKeepsOnlyPopulatedDeviceColumns() {
    const section = makeNode('SECTION', '裝置型元件');
    writeMetadata(section, { kind: 'function-section', canonicalFamilyId: 'responsive-filter' });
    for (const [id, viewport] of [['component-tablet', 'tablet'], ['component-mobile', 'mobile']]) {
      const component = makeNode('COMPONENT', id, { id, width: 240, height: 80 });
      writeMetadata(component, { kind: 'component', canonicalId: id, canonicalFamilyId: 'responsive-filter', viewport, theme: 'light', state: 'default' });
      section.appendChild(component);
    }

    await layoutPermanentFunctionSection(section, 100, {}, new Map());

    const tablet = section.children.find((group) => readMetadata(group).viewport === 'tablet');
    const mobile = section.children.find((group) => readMetadata(group).viewport === 'mobile');
    assert(tablet.x === 40, `元件 family 沒有 Desktop 時，不應預留 Desktop 空欄，Tablet 應從左開始，實際 x=${tablet.x}`);
    assert(mobile.x > tablet.x, '元件 family 仍應維持 Tablet → Mobile 的閱讀順序');
    assert(section.width < 1200, `兩個小元件分組的外框應保持緊湊，實際 width=${section.width}`);
  })();

  // --- Ignore-auto-layout / absolute children can render outside the nominal frame. The
  // visual bounds fast path must shift the node and enlarge its small Section accordingly. ---
  await (async function testVisualOverflowStaysInsideVariantSection() {
    const section = makeNode('SECTION', '溢出範例');
    writeMetadata(section, { kind: 'function-section', canonicalFamilyId: 'overflow-example' });
    const screen = makeNode('FRAME', '忽略 Auto Layout 的畫面', {
      id: 'overflow:1', width: 300, height: 200,
      absoluteBoundingBox: { x: 1000, y: 1000, width: 300, height: 200 },
      absoluteRenderBounds: { x: 950, y: 900, width: 500, height: 600 }
    });
    writeMetadata(screen, { kind: 'screen', canonicalId: 'overflow-screen', canonicalFamilyId: 'overflow-example', viewport: 'desktop', theme: 'light', state: 'default' });
    section.appendChild(screen);
    const metrics = nodeVisualMetrics(screen);
    assert(metrics.left === -50 && metrics.top === -100 && metrics.width === 500 && metrics.height === 600, `應讀出超出原 Frame 的可見範圍，實際 ${JSON.stringify(metrics)}`);
    await layoutPermanentFunctionSection(section, 100, {}, new Map());
    const group = screen.parent;
    assert(readMetadata(group).kind === 'variant-group', '溢出畫面仍應進入正確的小分組 Section');
    assert(screen.x === 90 && screen.y === 140, `應把負向溢出移回 Section padding 內，實際 x=${screen.x}, y=${screen.y}`);
    assert(group.width >= 580 && group.height >= 680, `小 Section 尺寸應包含完整可見溢出，實際 ${group.width}×${group.height}`);
  })();

  // --- relayoutHub: lets someone retroactively re-lay-out a batch that was already organized
  // under an older layout, WITHOUT re-scanning/re-migrating anything — no nodeId lookups, no
  // metadata changes, just re-running the current layout settings over whatever module Sections
  // are already sitting on the page. ---
  await (async function testRelayoutHubReflowsExistingModuleSectionWithGridMode() {
    nodeRegistry.clear();
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const moduleSection = makeNode('SECTION', '批次模組 / Batch Module');
    writeMetadata(moduleSection, { kind: 'module-section', displayNameZh: '批次模組', displayNameEn: 'Batch Module' });
    featurePage.appendChild(moduleSection);
    const screens = [1, 2, 3].map((i) => {
      const screen = makeNode('FRAME', `舊畫面 ${i}`, { width: 300, height: 1400 });
      writeMetadata(screen, { kind: 'screen', canonicalId: `legacy-screen-${i}`, canonicalFamilyId: `legacy-family-${i}`, functionId: `legacy-family-${i}`, displayNameZh: `舊畫面 ${i}`, displayNameEn: `Legacy Screen ${i}`, moduleZh: '批次模組', moduleEn: 'Batch Module', viewport: 'desktop', theme: 'light', state: 'default' });
      return screen;
    });
    screens.forEach((s, i) => { s.x = 0; s.y = i * 1400; moduleSection.appendChild(s); });
    sandbox.figma.root.children = [featurePage];
    sandbox.figma.currentPage = featurePage;

    await relayoutHub('page', {});

    const functionSections = featurePage.children.filter((n) => readMetadata(n).kind === 'function-section');
    assert(lastPosted.type === 'hub-relayouted' && lastPosted.pages === 1 && lastPosted.sections === 3, `應把舊模組攤平成 3 個頂層功能 Section，實際 ${JSON.stringify(lastPosted)}`);
    assert(!featurePage.children.includes(moduleSection), '搬空的 v1.1.8 巨型模組 Section 應自動移除');
    assert(screens.every((s) => readMetadata(s.parent).kind === 'variant-group' && readMetadata(s.parent.parent).kind === 'function-section'), '舊畫面都應搬進 Theme × Device 小分組，再由功能 Section 包覆');
    assert(functionSections.every((s) => s.y === functionSections[0].y), `Auto Grid 應把三個窄功能區排成同一列，實際 y：${JSON.stringify(functionSections.map((s) => s.y))}`);
    assert(new Set(functionSections.map((s) => s.x)).size === 3, `同列功能區仍應各有不同 x，實際 ${JSON.stringify(functionSections.map((s) => s.x))}`);
  })();

  // --- Old broken Hub: a whole function wrapper was saved as a top-level screen while the
  // real tagged assets remained inside it. Relayout must repair the wrapper in place, preserve
  // every child canonicalId, and adopt it under the correct module. ---
  await (async function testRelayoutRepairsLegacyWrapperMisclassifiedAsScreen() {
    nodeRegistry.clear();
    const referencePage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const wrapper = makeNode('SECTION', '[wrong-wrapper] 事件列表 / Event List');
    writeMetadata(wrapper, { kind: 'screen', canonicalId: 'wrong-wrapper', canonicalFamilyId: 'wrong-wrapper', moduleZh: '事件管理', moduleEn: 'Event Management' });
    const desktop = makeNode('FRAME', 'Desktop Light', { width: 1200, height: 900 });
    const mobile = makeNode('FRAME', 'Mobile Light', { width: 390, height: 900 });
    writeMetadata(desktop, { kind: 'screen', canonicalId: 'event-list-desktop-light', canonicalFamilyId: 'event-list', functionId: 'event-list', moduleZh: '事件管理', moduleEn: 'Event Management', displayNameZh: '事件列表', displayNameEn: 'Event List', viewport: 'desktop', theme: 'light', state: 'default' });
    writeMetadata(mobile, { kind: 'screen', canonicalId: 'event-list-mobile-light', canonicalFamilyId: 'event-list', functionId: 'event-list', moduleZh: '事件管理', moduleEn: 'Event Management', displayNameZh: '事件列表', displayNameEn: 'Event List', viewport: 'mobile', theme: 'light', state: 'default' });
    wrapper.appendChild(desktop); wrapper.appendChild(mobile); referencePage.appendChild(wrapper);
    sandbox.figma.root.children = [referencePage]; sandbox.figma.currentPage = referencePage;

    await relayoutHub('page', {});

    assert(!referencePage.children.some((n) => readMetadata(n).kind === 'module-section'), '修復後不應再建立會持續變高的模組外框');
    assert(wrapper.parent === referencePage, '舊版錯誤外框應原地轉成 Page 頂層功能 Section，而不是刪除重建');
    assert(readMetadata(wrapper).kind === 'function-section', `錯誤外框應改回 function-section，實際 ${readMetadata(wrapper).kind}`);
    assert(wrapper.getPluginData('canonicalId') === '', '修復後外框的錯誤 canonicalId 應清除，避免索引重複');
    assert(readMetadata(desktop).canonicalId === 'event-list-desktop-light' && readMetadata(mobile).canonicalId === 'event-list-mobile-light', '修復外框不可改變內部真實畫面的 canonicalId');
    assert(lastPosted.legacyRepaired === 1, `重新排版結果應回報修復 1 個舊版錯誤外框，實際 ${JSON.stringify(lastPosted)}`);
  })();

  // --- relayoutHub must never touch a still-pending Migration Pack sitting on a page (its
  // internal function-Section structure is intentional and different from a plain module
  // Section's grid) — only 套用整理 turns it into real module Sections this function then
  // knows how to re-layout. ---
  await (async function testRelayoutHubSkipsPendingMigrationPack() {
    nodeRegistry.clear();
    const intakePage = makeNode('PAGE', '06_待整理 / Intake');
    const pack = makeNode('SECTION', '📦 未整理批次 / Unorganized Batch');
    writeMetadata(pack, { kind: 'migration-pack', canonicalId: 'unorganized-batch' });
    const subGroup = makeNode('SECTION', 'Event List');
    const screen = makeNode('FRAME', '畫面', { width: 300, height: 1400 });
    screen.x = 0; screen.y = 0;
    subGroup.appendChild(screen);
    pack.appendChild(subGroup);
    intakePage.appendChild(pack);
    sandbox.figma.root.children = [intakePage];
    sandbox.figma.currentPage = intakePage;

    await relayoutHub('page', {});

    assert(lastPosted.sections === 0, `還沒經過「套用整理」的 Migration Pack 不應被重新排版，實際處理了 ${lastPosted.sections} 個 Section`);
    assert(screen.x === 0 && screen.y === 0, 'Migration Pack 內部的畫面座標不應被 relayoutHub 動到');
  })();

  // --- scope: 'page' only touches figma.currentPage; scope: 'all' walks every Hub asset/Intake
  // page but never 00_說明 / Guide, whose content is fixed instructional material. ---
  await (async function testRelayoutHubScopeAllSkipsGuidePage() {
    nodeRegistry.clear();
    const guidePage = makeNode('PAGE', '00_說明 / Guide');
    const guideSection = makeNode('SECTION', '說明區塊');
    const guideChild = makeNode('FRAME', '說明圖', { width: 300, height: 1400 });
    guideChild.x = 0; guideChild.y = 0;
    guideSection.appendChild(guideChild);
    guidePage.appendChild(guideSection);

    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const moduleSection = makeNode('SECTION', '批次模組 / Batch Module');
    writeMetadata(moduleSection, { kind: 'module-section', displayNameZh: '批次模組', displayNameEn: 'Batch Module' });
    const featureScreens = [1, 2, 3].map((i) => {
      const screen = makeNode('FRAME', `畫面 ${i}`, { width: 300, height: 1400 });
      writeMetadata(screen, { kind: 'screen', canonicalId: `scope-screen-${i}`, canonicalFamilyId: `scope-family-${i}`, functionId: `scope-family-${i}`, displayNameZh: `畫面 ${i}`, displayNameEn: `Screen ${i}`, moduleZh: '批次模組', moduleEn: 'Batch Module', viewport: 'desktop', theme: 'light', state: 'default' });
      return screen;
    });
    featureScreens.forEach((s, i) => { s.x = 0; s.y = i * 1400; moduleSection.appendChild(s); });
    featurePage.appendChild(moduleSection);

    sandbox.figma.root.children = [guidePage, featurePage];
    sandbox.figma.currentPage = featurePage; // scope 'all' should not depend on which page is current

    await relayoutHub('all', {});

    assert(lastPosted.pages === 1, `scope 'all' 應排除 00_說明 / Guide，只重新排版真正的資產/Intake Page，實際處理了 ${lastPosted.pages} 個 Page`);
    assert(guideChild.x === 0 && guideChild.y === 0, 'Guide Page 的內容不應被 relayoutHub 動到');
    const featureSections = featureScreens.map((s) => s.parent.parent);
    const xs = [...new Set(featureSections.map((s) => s.x))];
    assert(xs.length === 3, `scope 'all' 仍應正常重新排版真正的資產 Page（預設 grid 模式應排在同一列），實際 x 值：${JSON.stringify(featureSections.map((s) => s.x))}`);
  })();

  // --- settings.layoutMode 'vertical': one group per row, top-to-bottom — for someone with few
  // functions but many screens each. relayoutHub must honor it exactly like applyOrganization
  // does. ---
  await (async function testRelayoutHubRespectsVerticalLayoutMode() {
    nodeRegistry.clear();
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const moduleSection = makeNode('SECTION', '批次模組 / Batch Module');
    writeMetadata(moduleSection, { kind: 'module-section', displayNameZh: '批次模組', displayNameEn: 'Batch Module' });
    const screens = [1, 2, 3].map((i) => {
      const screen = makeNode('FRAME', `畫面 ${i}`, { width: 300, height: 1400 });
      writeMetadata(screen, { kind: 'screen', canonicalId: `vertical-screen-${i}`, canonicalFamilyId: `vertical-family-${i}`, functionId: `vertical-family-${i}`, displayNameZh: `畫面 ${i}`, displayNameEn: `Screen ${i}`, moduleZh: '批次模組', moduleEn: 'Batch Module', viewport: 'desktop', theme: 'light', state: 'default' });
      return screen;
    });
    screens.forEach((s) => moduleSection.appendChild(s));
    featurePage.appendChild(moduleSection);
    sandbox.figma.root.children = [featurePage];
    sandbox.figma.currentPage = featurePage;

    await relayoutHub('page', { layoutMode: 'vertical' });

    const functionSections = screens.map((s) => s.parent.parent);
    assert(functionSections[0].x === functionSections[1].x && functionSections[1].x === functionSections[2].x, `layoutMode 'vertical' 下，每個功能 Section 應各自佔一列（x 相同），實際 x 值：${JSON.stringify(functionSections.map((s) => s.x))}`);
    assert(functionSections[0].y < functionSections[1].y && functionSections[1].y < functionSections[2].y, "layoutMode 'vertical' 應由上往下排列");
  })();

  // --- settings.layoutMode 'original'（原始位置）: only reclassify/rename, never reposition —
  // relayoutHub's entire job is repositioning already-organized content, so this mode must be a
  // true no-op on every coordinate it would otherwise touch. ---
  await (async function testRelayoutHubOriginalModeSkipsRepositioning() {
    nodeRegistry.clear();
    const featurePage = makeNode('PAGE', '04_功能元件 / Feature Components');
    const moduleSection = makeNode('SECTION', '批次模組 / Batch Module');
    writeMetadata(moduleSection, { kind: 'module-section', displayNameZh: '批次模組', displayNameEn: 'Batch Module' });
    const screen = makeNode('FRAME', '畫面', { width: 300, height: 1400 });
    screen.x = 777; screen.y = 888;
    moduleSection.appendChild(screen);
    featurePage.appendChild(moduleSection);
    sandbox.figma.root.children = [featurePage];
    sandbox.figma.currentPage = featurePage;

    await relayoutHub('page', { layoutMode: 'original' });

    assert(screen.x === 777 && screen.y === 888, "layoutMode '原始位置' 時，relayoutHub 不應變動任何座標");
    assert(lastPosted.sections === 0, "layoutMode '原始位置' 時，不應有任何 Section 被計入重新排版");
  })();

  // --- Empty Sections cannot provide a visual/index asset. v1.1.9 removes only the empty Hub
  // copy; a normal non-empty screen Section remains intact. ---
  (function testPruneEmptyIndexedSectionsButKeepRealContent() {
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const empty = makeNode('SECTION', '[empty-screen] 空畫面');
    writeMetadata(empty, { kind: 'screen', canonicalId: 'empty-screen', canonicalFamilyId: 'empty-screen', sourceRef: { nodeId: 'source:1' } });
    const real = makeNode('SECTION', '[real-screen] 真實畫面');
    writeMetadata(real, { kind: 'screen', canonicalId: 'real-screen', canonicalFamilyId: 'real-screen', sourceRef: { nodeId: 'source:2' } });
    real.appendChild(makeNode('FRAME', 'Visible content'));
    page.appendChild(empty); page.appendChild(real);
    const removed = pruneEmptyGeneratedWrappers(page);
    assert(removed === 1, `應只清掉 1 個空的索引 Section，實際 ${removed}`);
    assert(empty.parent === null && real.parent === page, '空索引副本應移除，有內容的 Section 必須保留');
  })();

  // --- Performance guard: cleanup must stop at a tagged asset and never inspect/remove
  // internal Sections belonging to the actual product design. ---
  (function testPruneTreatsIndexedAssetAsLeaf() {
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const screen = makeNode('SECTION', '[complex-screen] 複雜畫面');
    writeMetadata(screen, { kind: 'screen', canonicalId: 'complex-screen', canonicalFamilyId: 'complex-screen' });
    const internalEmpty = makeNode('SECTION', '畫面內部暫時為空的區塊');
    writeMetadata(internalEmpty, { kind: 'function-section' });
    screen.appendChild(internalEmpty); page.appendChild(screen);
    const removed = pruneEmptyGeneratedWrappers(page);
    assert(removed === 0 && internalEmpty.parent === screen, '清理器不可深入已索引畫面的內部設計樹，避免大型檔案卡住或誤刪內部 Section');
  })();

  // --- Direct navigation makes a very large Page usable without manually scrolling to its
  // canvas bounds. Navigation targets function Sections and wraps at either end. ---
  await (async function testNavigateHubFunctions() {
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const first = makeNode('SECTION', 'A 功能');
    const second = makeNode('SECTION', 'B 功能');
    const third = makeNode('SECTION', 'C 功能');
    [first, second, third].forEach((section, index) => {
      writeMetadata(section, { kind: 'function-section', canonicalFamilyId: `family-${index}` });
      section.x = index * 1000; section.y = index * 1000; page.appendChild(section);
    });
    sandbox.figma.currentPage = page;
    await navigateHub('last');
    assert(page.selection[0] === third && lastPosted.index === 3, '「最後一個功能」應直接定位最後一個功能 Section');
    await navigateHub('next');
    assert(page.selection[0] === first && lastPosted.index === 1, '在最後一個功能按「下一個」應循環回第一個');
    await navigateHub('previous');
    assert(page.selection[0] === third && lastPosted.index === 3, '在第一個功能按「上一個」應循環到最後一個');
  })();

  // --- Auto columns are dimension-aware and stay two-dimensional as functions increase;
  // explicit manual settings remain available for deliberate layouts. ---
  (function testBalancedColumnsUsesDimensionsAndHonorsOverride() {
    const tall = Array.from({ length: 9 }, (_, i) => makeNode('SECTION', `功能 ${i}`, { width: 500, height: 1500 }));
    const auto = balancedColumns(tall, { column: 220, row: 240 });
    assert(auto > 1 && auto < 9, `Auto Grid 應選擇真正的二維欄數，而非單欄或無限單列，實際 ${auto}`);
    assert(balancedColumns(tall, { column: 220, row: 240, gridMaxPerRow: '3' }) === 3, '使用者明確填 3 時仍應固定每列 3 個功能區');
  })();

  // --- loadTextFont: falls back through CJK-capable fonts instead of hardcoding Inter,
  // which has no Traditional Chinese glyphs and rendered Guide page text as blank. ---
  await (async function testLoadTextFontFallsBackToCjkFont() {
    const attempted = [];
    const originalLoadFontAsync = sandbox.figma.loadFontAsync;
    sandbox.figma.loadFontAsync = async (font) => {
      attempted.push(font.family);
      if (font.family !== 'Microsoft JhengHei') throw new Error('font not available in this sandbox');
    };
    const font = await loadTextFont();
    sandbox.figma.loadFontAsync = originalLoadFontAsync;
    assert(font.family === 'Microsoft JhengHei', `loadTextFont 應依序嘗試候選字型直到成功為止，實際選到 ${font.family}`);
    assert(attempted[0] === 'PingFang TC', 'loadTextFont 應優先嘗試 PingFang TC 等 CJK 字型，而不是直接用 Inter');
  })();

  // --- splitDisplayName: the "[canonicalId] " prefix now written into node.name must not be
  // treated as part of the guessed Chinese name when re-scanning an asset with no pluginData
  // (e.g. it was renamed by hand). Only a fallback path — assets tagged via Intake already
  // carry displayNameZh/En in pluginData and never reach this guesser. ---
  (function testSplitDisplayNameStripsCanonicalIdPrefix() {
    const plain = splitDisplayName('事件管理列表 / Event Management List');
    assert(plain.zh === '事件管理列表' && plain.en === 'Event Management List', 'splitDisplayName 應照常拆解沒有前綴的名稱');
    const prefixed = splitDisplayName('[event-management-list] 事件管理列表 / Event Management List');
    assert(prefixed.zh === '事件管理列表' && prefixed.en === 'Event Management List', `splitDisplayName 應先去除 [canonicalId] 前綴再拆解，實際 ${JSON.stringify(prefixed)}`);
    const packAndPrefixed = splitDisplayName('📦 [event-management-list] 事件管理列表 / Event Management List');
    assert(packAndPrefixed.zh === '事件管理列表', 'splitDisplayName 應同時去除 📦 Migration Pack 標記與 canonicalId 前綴');
  })();

  // --- classifyHubItem: functionSummary written by applyOrganization/createMigrationPack must
  // round-trip back out when the asset is later re-scanned (e.g. re-running 掃描 Intake). ---
  (function testClassifyHubItemCarriesFunctionSummary() {
    const node = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status', { id: 'comp:reclassify' });
    writeMetadata(node, { kind: 'component', canonicalId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status', functionSummary: '顯示活動目前所處狀態的標籤' });
    const classified = classifyHubItem({ node, meta: readMetadata(node) });
    assert(classified.functionSummary === '顯示活動目前所處狀態的標籤', 'classifyHubItem 應把既有的 functionSummary 帶到整理預覽，供編輯後再寫回');
  })();

  // --- buildKnowledgeFiles: 功能說明 and 遷移備註 must be two separate, clearly labeled lines
  // (not the pre-1.0.7 "用途 = aiReviewReason" conflation), missing summaries must be flagged
  // rather than silently defaulted to a meaningless placeholder, and hub-structure.md must
  // carry the field glossary / maintenance guide for non-technical maintainers and AI/MCP. ---
  (function testBuildKnowledgeFilesSeparatesFunctionSummaryFromReason() {
    const records = [
      { page: '05_代表畫面 / Reference Screens', nodeId: 's:1', nodeName: '[event-management-list] 事件管理列表 / Event Management List', kind: 'screen', canonicalId: 'event-management-list', canonicalFamilyId: 'event-management-list', displayNameZh: '事件管理列表', displayNameEn: 'Event Management List', functionSummary: '列出所有進行中活動，可篩選狀態並批次結算', aiReviewReason: '桌面版代表畫面', sourceLayer: 'feature', status: 'approved' },
      { page: '04_功能元件 / Feature Components', nodeId: 'c:1', nodeName: '[undocumented] 未填寫 / Undocumented', kind: 'component', canonicalId: 'undocumented', canonicalFamilyId: 'undocumented', displayNameZh: '未填寫', displayNameEn: 'Undocumented', functionSummary: '', aiReviewReason: '可重用', sourceLayer: 'feature', status: 'candidate' }
    ];
    const files = buildKnowledgeFiles(records, []);
    assert(files['page-index.md'].includes('功能說明: 列出所有進行中活動，可篩選狀態並批次結算'), 'page-index.md 應把 functionSummary 標示為「功能說明」，而不是覆用 aiReviewReason');
    assert(files['page-index.md'].includes('遷移備註: 桌面版代表畫面'), '原本的 aiReviewReason 應改標示為「遷移備註」，與功能說明分開');
    assert(files['patterns-bundle.md'].includes('⚠️ 尚未填寫'), '缺少 functionSummary 的元件應在 MD 匯出中顯示明顯的待補提示');
    assert(files['hub-structure.md'].includes('canonicalFamilyId') && files['hub-structure.md'].includes('功能說明'), 'hub-structure.md 應包含欄位字典，說明 canonicalId/canonicalFamilyId/功能說明等欄位給人與 AI 看');
    assert(files['hub-structure.md'].includes('[canonicalId]'), 'hub-structure.md 應說明 Figma 圖層名稱的 [canonicalId] 命名慣例，方便只讀 Figma 結構的 AI/MCP 找到對應資產');
    assert(files['hub-structure.md'].includes('⚠️ 有 1 筆資產尚未填寫'), 'hub-structure.md 應統計並提示尚未填寫功能說明的資產數量');
  })();

  // --- ownerPage: walks up from any node to its containing PAGE — the piece locateNode needs
  // to call setCurrentPageAsync() before selecting/zooming to a node that may be on a
  // different page than whatever is currently open. ---
  (function testOwnerPageWalksUpToPage() {
    const page = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const section = makeNode('SECTION', 'Module Section');
    const screen = makeNode('FRAME', '[event-status] 事件狀態 / Event Status');
    page.appendChild(section); section.appendChild(screen);
    assert(ownerPage(screen) === page, 'ownerPage 應從任意深度的節點往上找到所屬的 Page');
    assert(ownerPage(page) === page, 'ownerPage 對 Page 節點本身應直接回傳自己');
  })();

  // --- scanAssetIndex: powers the 資產總覽 browser — must return every already-tagged asset
  // across ALL pages (Hub pages AND anything still sitting in Intake), plus a per-page count,
  // exactly mirroring what exportKnowledgeBase() would include (same collectAllAssetRecords). ---
  await (async function testScanAssetIndexReturnsAllTaggedAssets() {
    const referencePage = makeNode('PAGE', '05_代表畫面 / Reference Screens');
    const screen = makeNode('FRAME', '[event-status-list] 事件狀態列表 / Event Status List', { id: 'asset:1' });
    writeMetadata(screen, { kind: 'screen', canonicalId: 'event-status-list', canonicalFamilyId: 'event-status-list', displayNameZh: '事件狀態列表', displayNameEn: 'Event Status List', functionSummary: '列出所有事件狀態' });
    referencePage.appendChild(screen);

    const intakePage = makeNode('PAGE', '06_待整理 / Intake');
    const pending = makeNode('COMPONENT', '[pending-widget] 待整理元件 / Pending Widget', { id: 'asset:2' });
    writeMetadata(pending, { kind: 'component', canonicalId: 'pending-widget', canonicalFamilyId: 'pending-widget', displayNameZh: '待整理元件', displayNameEn: 'Pending Widget' });
    intakePage.appendChild(pending);

    sandbox.figma.root.children = [referencePage, intakePage];
    lastPosted = null;
    await scanAssetIndex();
    assert(lastPosted && lastPosted.type === 'asset-index', 'scanAssetIndex 應送出 asset-index 訊息');
    assert(lastPosted.count === 2, `scanAssetIndex 應涵蓋所有 Page（含 Intake），實際 ${lastPosted.count}`);
    assert(lastPosted.pageCounts['05_代表畫面 / Reference Screens'] === 1 && lastPosted.pageCounts['06_待整理 / Intake'] === 1, 'scanAssetIndex 應依 Page 分別統計筆數');
    assert(lastPosted.records.some((r) => r.canonicalId === 'event-status-list' && r.functionSummary === '列出所有事件狀態'), 'scanAssetIndex 回傳的每筆記錄應保留 functionSummary，供瀏覽器直接顯示');
  })();

  // --- locateNode: switches to the node's page, selects it, and reports success — or reports
  // a clear error (not a thrown exception) when the nodeId is stale. ---
  await (async function testLocateNodeSwitchesPageAndSelects() {
    nodeRegistry.clear();
    const page = makeNode('PAGE', '04_功能元件 / Feature Components');
    const target = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status', { id: 'locate:1' });
    page.appendChild(target);
    nodeRegistry.set('locate:1', target);
    sandbox.figma.currentPage = makeNode('PAGE', '某個不相關的 Page');

    lastPosted = null;
    await locateNode('locate:1');
    assert(sandbox.figma.currentPage === page, 'locateNode 應切換到節點所屬的 Page（setCurrentPageAsync）');
    assert(sandbox.figma.currentPage.selection[0] === target, 'locateNode 應選取目標節點');
    assert(lastPosted && lastPosted.type === 'located' && lastPosted.nodeId === 'locate:1', 'locateNode 應回報 located 訊息');

    lastPosted = null;
    await locateNode('does-not-exist');
    assert(lastPosted && lastPosted.type === 'error', 'locateNode 對已失效的 nodeId 應回報明確錯誤，而不是拋出例外中斷整個插件');
  })();
  // --- exportLibraryComponentIndex: walks every page of the file (a fresh page.loadAsync() per
  // Figma's dynamic-page requirement) and collects components with their native key/name/
  // description — a plain component's own internal children (even another nested component used
  // to build it) are implementation detail, not separate library entries the audit should ever
  // match against. Run this INSIDE the shared library file, per its own code comment, then paste
  // the result into the Hub file's 稽核 tab. ---
  await (async function testExportLibraryComponentIndexWalksPagesWithoutDescending() {
    const libPage1 = makeNode('PAGE', 'Badges & Tooltips');
    const badge = makeNode('COMPONENT', 'Badge / Default', { key: 'key-badge', description: '狀態標籤' });
    const badgeInner = makeNode('COMPONENT', 'Badge Inner Dot', { key: 'key-badge-inner' });
    badge.appendChild(badgeInner);
    libPage1.appendChild(badge);

    const libPage2 = makeNode('PAGE', 'Colors');
    const wrapperFrame = makeNode('FRAME', 'Wrapper');
    // A Component Set with an actual variant inside — this is the realistic shape (a set is
    // never instantiated directly; each variant is its own publish-time key).
    const tooltip = makeNode('COMPONENT_SET', 'Tooltip');
    const tooltipDefault = makeNode('COMPONENT', 'Style=Default', { key: 'key-tooltip-default' });
    tooltip.appendChild(tooltipDefault);
    wrapperFrame.appendChild(tooltip);
    libPage2.appendChild(wrapperFrame);

    sandbox.figma.root.children = [libPage1, libPage2];
    lastPosted = null;
    await exportLibraryComponentIndex();
    sandbox.figma.root.children = [];

    assert(lastPosted && lastPosted.type === 'library-index-export', 'exportLibraryComponentIndex 應送出 library-index-export 訊息');
    assert(lastPosted.count === 2, `應收錄 Badge 與 Tooltip 的 Default variant 共 2 筆，不含巢狀內部元件，實際 ${lastPosted.count}`);
    const keys = lastPosted.components.map((c) => c.key).sort();
    assert(JSON.stringify(keys) === JSON.stringify(['key-badge', 'key-tooltip-default'].sort()), `應收錄正確的 key 清單，實際 ${JSON.stringify(keys)}`);
    assert(!lastPosted.components.some((c) => c.key === 'key-badge-inner'), '不應把元件內部巢狀的子元件也當成獨立的元件庫項目');
    assert(lastPosted.components.find((c) => c.key === 'key-badge').description === '狀態標籤', '應保留元件的原生 Description');
    const tooltipEntry = lastPosted.components.find((c) => c.key === 'key-tooltip-default');
    assert(tooltipEntry && tooltipEntry.variantSet === 'Tooltip', 'Component Set 底下的 variant 應各自收錄，並帶上所屬 variant set 的名稱');
    assert(typeof lastPosted.markdown === 'string' && lastPosted.markdown.includes('key-badge') && lastPosted.markdown.includes('key-tooltip-default'), 'exportLibraryComponentIndex 應同時附帶一份可讀的 MD 說明文件，內容包含每個元件的 key');
  })();

  // --- The exact scenario the user described: a shared library where a component's original
  // ("母元件") and a modified derivative ("改過來的元件") both exist side by side because many
  // backoffices reuse them — implemented the realistic way, as two variants of ONE Component
  // Set rather than two unrelated top-level components. Each variant must still get its own row
  // with its own key, because instance.getMainComponentAsync() always resolves to the specific
  // variant actually used, never to the parent set — if only the set were recorded, a real reuse
  // of either variant would be misreported as remote-unmatched during 重用稽核. ---
  await (async function testExportLibraryComponentIndexHandlesOriginalAndModifiedVariants() {
    const page = makeNode('PAGE', 'Layout');
    const headerSet = makeNode('COMPONENT_SET', 'Header');
    // remote:true because, from the Hub file's point of view, these are cross-file references
    // to the PUBLISHED shared library — exactly the case 重用稽核 has to classify correctly.
    const headerOriginal = makeNode('COMPONENT', 'Variant=Default', { key: 'key-header-original', description: '原始 Header，一般後台使用', remote: true });
    const headerModified = makeNode('COMPONENT', 'Variant=Modified', { key: 'key-header-modified', description: '事件管理後台改過的版本，多了篩選列', remote: true });
    headerSet.appendChild(headerOriginal);
    headerSet.appendChild(headerModified);
    page.appendChild(headerSet);

    sandbox.figma.root.children = [page];
    lastPosted = null;
    await exportLibraryComponentIndex();
    sandbox.figma.root.children = [];

    assert(lastPosted.count === 2, `母元件與改過的版本應各自收錄一筆，實際 ${lastPosted.count}`);
    const byKey = Object.fromEntries(lastPosted.components.map((c) => [c.key, c]));
    assert(byKey['key-header-original'] && byKey['key-header-original'].variantSet === 'Header', '母元件應保留自己的 key，並標示所屬的 Header variant set');
    assert(byKey['key-header-modified'] && byKey['key-header-modified'].description.includes('事件管理'), '改過來的版本應保留自己獨立的 key 與 Description，不會被母元件覆蓋或合併');

    // Now simulate an AI-generated screen that reused the MODIFIED variant specifically, and
    // confirm 稽核 correctly matches it (not the original) purely off the resolved instance key.
    const libraryComponents = lastPosted.components;
    const screen = makeNode('FRAME', 'AI 生成的事件管理畫面');
    screen.appendChild(makeNode('INSTANCE', 'Header', { mainComponent: headerModified }));
    sandbox.figma.currentPage.selection = [screen];
    const originalGetAsync = sandbox.figma.clientStorage.getAsync;
    sandbox.figma.clientStorage.getAsync = async () => libraryComponents;
    lastPosted = null;
    await auditSelection('selection');
    sandbox.figma.clientStorage.getAsync = originalGetAsync;
    sandbox.figma.currentPage.selection = [];
    assert(lastPosted.summary['library-reuse-confirmed'] === 1, '重用了 Header 改過來版本的 instance 應被正確判定為 library-reuse-confirmed，而不是因為只記錄了 set 的 key 而判定為 remote-unmatched');
    assert(lastPosted.instances[0].matchedLibraryComponent.key === 'key-header-modified', '應比對到「改過來的」那個 variant，而不是誤配到母元件');
  })();

  // --- buildLibraryIndexMarkdown: the GitHub-facing companion doc for the shared library —
  // must use Figma key (not canonicalId) as its identification system, explicitly explain how
  // it differs in scope from the Hub's own MD 智庫 (so the two never get confused as one file
  // overwriting the other), group by Page, surface components missing a key (unpublished /
  // pasted-in components can't be reliably matched during 重用稽核), and flag same-named
  // components (a common shape for 母元件 vs 改過來的版本 when NOT modeled as variants) so a
  // human or AI skimming the doc doesn't pick the wrong one just by name. ---
  (function testBuildLibraryIndexMarkdown() {
    const list = [
      { key: 'key-badge', name: 'Badge / Default', description: '狀態標籤', type: 'COMPONENT', page: 'Badges & Tooltips' },
      { key: '', name: '未發佈的元件', description: '', type: 'COMPONENT', page: 'Badges & Tooltips' },
      { key: 'key-tooltip-default', name: 'Style=Default', variantSet: 'Tooltip', description: '', type: 'COMPONENT', page: 'Colors' },
      { key: 'key-header-a', name: 'Header', description: '', type: 'COMPONENT', page: 'Layout' },
      { key: 'key-header-b', name: 'Header', description: '', type: 'COMPONENT', page: 'Layout' }
    ];
    const md = buildLibraryIndexMarkdown(list, '共用元件庫');
    assert(md.includes('共用元件庫索引'), '應有清楚的標題，避免與 Hub 的 MD 智庫混淆');
    assert(md.includes('Tooltip / Style=Default'), '屬於 variant set 的元件應在名稱中標示所屬的 set，方便分辨（例如「Tooltip / Style=Default」）');
    assert(md.includes('⚠️ 有 1 個名稱重複出現'), '兩個不同 key、但名稱完全相同的元件（例如母元件與改過的版本沒有用 variant 建模）應被明確標示為需要留意，而不是靜默混在一起');
    assert(md.includes('canonicalId') && md.includes('key'), '應說明這份索引用 Figma key 而非 canonicalId 識別，且要點出兩者的差異');
    assert(md.includes('Badges & Tooltips') && md.includes('Colors'), '應依 Page 分組列出元件');
    assert(md.includes('key-badge') && md.includes('key-tooltip'), '應列出每個已發佈元件的 key');
    assert(md.includes('⚠️ 有 1 個元件沒有 Figma key'), '沒有 key（未發佈/複製貼上）的元件應被明確列為警告，而不是靜默漏掉');
    assert(md.includes('狀態標籤'), '應保留元件的原生 Description');
  })();

  // --- collectInstanceAudit: resolves each INSTANCE's real master component and classifies the
  // ground-truth signal (Hub-tagged local component vs. remote/library vs. untracked local vs.
  // unresolved) — this is the one thing an AI cannot fake by drawing a look-alike box. ---
  await (async function testCollectInstanceAuditResolvesEachInstance() {
    const hubMain = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status', { id: 'main:hub' });
    writeMetadata(hubMain, { kind: 'component', canonicalId: 'event-status', displayNameZh: '事件狀態', displayNameEn: 'Event Status', functionSummary: '顯示活動狀態的標籤' });

    const remoteMain = makeNode('COMPONENT', 'Badge/Default', { id: 'main:remote', key: 'key-badge', remote: true });
    const untrackedLocalMain = makeNode('COMPONENT', '隨手畫的元件', { id: 'main:local-untracked' });

    const root = makeNode('FRAME', '審核畫面');
    const hubInstance = makeNode('INSTANCE', 'Event Status', { id: 'inst:hub', mainComponent: hubMain });
    const remoteInstance = makeNode('INSTANCE', 'Badge', { id: 'inst:remote', mainComponent: remoteMain });
    const untrackedInstance = makeNode('INSTANCE', '隨手畫的元件', { id: 'inst:untracked', mainComponent: untrackedLocalMain });
    const unresolvedInstance = makeNode('INSTANCE', '已刪除主元件的實例', { id: 'inst:unresolved' });
    root.appendChild(hubInstance); root.appendChild(remoteInstance); root.appendChild(untrackedInstance); root.appendChild(unresolvedInstance);

    const instances = await collectInstanceAudit(root);
    const byId = Object.fromEntries(instances.map((i) => [i.instanceNodeId, i]));

    assert(instances.length === 4, `collectInstanceAudit 應找到全部 4 個 INSTANCE，實際 ${instances.length}`);
    assert(byId['inst:hub'].hubCanonicalId === 'event-status' && byId['inst:hub'].hubFunctionSummary === '顯示活動狀態的標籤', 'Hub 已標記的本地主元件應帶出 canonicalId 與 functionSummary');
    assert(byId['inst:remote'].remote === true && byId['inst:remote'].mainComponentKey === 'key-badge' && byId['inst:remote'].hubCanonicalId === '', '遠端（共用元件庫）主元件不應誤判為 Hub 標記，應保留 key 供比對');
    assert(byId['inst:untracked'].resolved === true && byId['inst:untracked'].remote === false && byId['inst:untracked'].hubCanonicalId === '', '本地但未標記 canonicalId 的主元件應視為未追蹤');
    assert(byId['inst:unresolved'].resolved === false, '找不到主元件（已被刪除/不存在）的實例應標記為 resolved=false，而不是拋出例外');
  })();

  // --- collectNewLocalComponents: finds local COMPONENT/COMPONENT_SET nodes with no Hub
  // canonicalId anywhere under the audited root — a plausible signal the AI created a brand-new
  // component for this feature — without descending into an already-found component's own
  // internals (those are implementation detail, not separate "new component" candidates). ---
  (function testCollectNewLocalComponentsFindsUntaggedOnes() {
    const root = makeNode('FRAME', '審核畫面 2');
    const tagged = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status');
    writeMetadata(tagged, { kind: 'component', canonicalId: 'event-status' });
    const untagged = makeNode('COMPONENT', '新畫的價格標籤');
    const untaggedInner = makeNode('COMPONENT', '標籤內部圖示');
    untagged.appendChild(untaggedInner);
    root.appendChild(tagged); root.appendChild(untagged);

    const found = collectNewLocalComponents(root);
    assert(found.length === 1, `應只找到 1 個未標記 canonicalId 的新元件，實際 ${found.length}`);
    assert(found[0].name === '新畫的價格標籤', 'collectNewLocalComponents 應回傳未標記元件的名稱供人工確認');
    assert(!found.some((c) => c.name === '標籤內部圖示'), '不應把新元件內部的巢狀子元件也當成獨立的新元件候選');
  })();

  // --- auditSelection: end-to-end classification of an AI-generated screen into hub-reuse /
  // library-reuse-confirmed / remote-unmatched / local-untracked / unresolved, plus any brand
  // new local components it introduced — the actual verification step for "did the AI really
  // reuse my components, or just draw look-alikes". ---
  await (async function testAuditSelectionClassifiesWholeScreen() {
    const hubMain = makeNode('COMPONENT', '[event-status] 事件狀態 / Event Status', { id: 'main:hub2' });
    writeMetadata(hubMain, { kind: 'component', canonicalId: 'event-status' });
    const confirmedRemoteMain = makeNode('COMPONENT', 'Badge/Default', { id: 'main:confirmed', key: 'key-badge', remote: true });
    const unmatchedRemoteMain = makeNode('COMPONENT', '別的檔案元件', { id: 'main:unmatched', key: 'key-unknown', remote: true });
    const untrackedLocalMain = makeNode('COMPONENT', '隨手畫的元件', { id: 'main:untracked2' });

    const screen = makeNode('FRAME', 'AI 生成的新畫面');
    screen.appendChild(makeNode('INSTANCE', 'Event Status', { mainComponent: hubMain }));
    screen.appendChild(makeNode('INSTANCE', 'Badge', { mainComponent: confirmedRemoteMain }));
    screen.appendChild(makeNode('INSTANCE', '別的檔案元件', { mainComponent: unmatchedRemoteMain }));
    screen.appendChild(makeNode('INSTANCE', '隨手畫的元件', { mainComponent: untrackedLocalMain }));
    screen.appendChild(makeNode('INSTANCE', '已刪除主元件'));
    const newComponent = makeNode('COMPONENT', 'AI 新畫的價格牌');
    screen.appendChild(newComponent);

    sandbox.figma.currentPage.selection = [screen];
    const originalGetAsync = sandbox.figma.clientStorage.getAsync;
    sandbox.figma.clientStorage.getAsync = async () => [{ key: 'key-badge', name: 'Badge/Default', description: '', type: 'COMPONENT', page: 'Badges' }];

    lastPosted = null;
    await auditSelection('selection');
    sandbox.figma.clientStorage.getAsync = originalGetAsync;
    sandbox.figma.currentPage.selection = [];

    assert(lastPosted && lastPosted.type === 'audit-result', 'auditSelection 應送出 audit-result 訊息');
    assert(lastPosted.totalInstances === 5, `應找到全部 5 個 INSTANCE，實際 ${lastPosted.totalInstances}`);
    assert(lastPosted.summary['hub-reuse'] === 1, 'Hub 已標記的本地元件應歸類為 hub-reuse');
    assert(lastPosted.summary['library-reuse-confirmed'] === 1, '主元件 key 有出現在共用元件庫索引中的應歸類為 library-reuse-confirmed');
    assert(lastPosted.summary['remote-unmatched'] === 1, '遠端但 key 不在共用元件庫索引中的應歸類為 remote-unmatched（可能是索引未更新或誤用了其他檔案的元件）');
    assert(lastPosted.summary['local-untracked'] === 1, '本地但未標記 canonicalId 的元件應歸類為 local-untracked');
    assert(lastPosted.summary.unresolved === 1, '找不到主元件的實例應歸類為 unresolved');
    assert(lastPosted.newComponents.length === 1 && lastPosted.newComponents[0].name === 'AI 新畫的價格牌', '應同時回報畫面中疑似全新建立的本地元件');
    assert(lastPosted.libraryIndexLoaded === 1, '應回報目前已載入的共用元件庫索引筆數');
  })();

  // --- auditSelection must refuse with a clear, catchable error (not silently do nothing) when
  // scope is 'selection' but nothing is selected — the most common real mistake (running 稽核
  // before clicking the AI-generated screen). ---
  await (async function testAuditSelectionRequiresSelection() {
    sandbox.figma.currentPage.selection = [];
    let threw = false;
    try { await auditSelection('selection'); } catch (err) { threw = true; assert(/請先選取/.test(err.message), 'auditSelection 應提示使用者先選取要稽核的範圍'); }
    assert(threw, 'scope=selection 但目前沒有選取任何節點時，auditSelection 應丟出明確錯誤');
  })();

  // --- loadLibraryIndex: clientStorage.getAsync's return value before anything has ever been
  // saved can be non-array (undefined, or this sandbox's default {}) — must safely default to
  // [], never leave downstream .map()/.get() calls crashing on a non-array value. ---
  await (async function testLoadLibraryIndexDefaultsToEmptyArray() {
    const originalGetAsync = sandbox.figma.clientStorage.getAsync;
    sandbox.figma.clientStorage.getAsync = async () => undefined;
    const empty = await loadLibraryIndex();
    assert(Array.isArray(empty) && empty.length === 0, 'loadLibraryIndex 在尚未儲存過索引時應回傳空陣列，而不是 undefined');

    sandbox.figma.clientStorage.getAsync = async () => [{ key: 'k1', name: 'X' }];
    const loaded = await loadLibraryIndex();
    sandbox.figma.clientStorage.getAsync = originalGetAsync;
    assert(loaded.length === 1 && loaded[0].key === 'k1', 'loadLibraryIndex 應原樣回傳已儲存的元件庫索引');
  })();
})().then(() => {
  console.log('✓ Hub 組織邏輯（collectOrganizable / ensureBilingualSection / migrationScore / findDuplicateCanonicalIds / aliases 關係物件 / 套用整理容錯 / 重用稽核）測試通過');
}).catch((err) => {
  console.error('✗ 非同步測試失敗:', err);
  process.exitCode = 1;
});
