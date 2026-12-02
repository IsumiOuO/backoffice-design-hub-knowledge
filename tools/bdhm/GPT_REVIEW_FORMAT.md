# GPT Review v2 回傳格式

把 `ai-review-package.md`、`ai-review-package.json`、`gpt-review-prompt.md` 與 ZIP 內的 `previews/` 一起提供給 AI。縮圖用來核對功能、裝置、Theme 與 State；JSON 的機械提示不是答案。新版縮圖會跨 `semanticGroupKey`、composition/state、裝置與 Theme 抽樣；元件判斷應優先讀取 `usageEvidence`，不要只看名稱型 `usageCount`。

## 嚴格輸出要求

AI 回覆必須只包含一個合法 JSON Object，nodeId 只能來自 Inventory。插件可擷取 code fence 或前後文字中的 JSON，但建議仍輸出純 JSON。

## Schema v2

```json
{
  "schemaVersion": 2,
  "reviewContext": {
    "scanId": "scan-bdhm-12345678",
    "inventoryDigest": "bdhm-12345678",
    "batchId": "full",
    "batchIndex": 0,
    "totalBatches": 4
  },
  "feature": {
    "nameZh": "事件管理列表",
    "nameEn": "Event Management List",
    "canonicalId": "event-management-list",
    "moduleZh": "事件管理",
    "moduleEn": "Event Management",
    "pageType": "List",
    "functionSummary": "供營運人員查找、篩選與批次處理事件"
  },
  "screens": [
    {
      "nodeId": "1:2",
      "action": "keep",
      "role": "product-screen",
      "canonicalFamilyId": "event-management-list",
      "functionId": "event-management-list",
      "viewport": "desktop",
      "theme": "light",
      "state": "default",
      "pageType": "List",
      "differenceType": "different-screen",
      "canonicalNodeId": "1:2",
      "confidence": 0.94,
      "evidence": ["縮圖顯示完整列表與篩選器", "祖先標籤為 Light PC"],
      "needsHumanReview": false,
      "reason": "同家族的桌面代表畫面",
      "functionSummary": "列出事件並提供狀態篩選、搜尋與批次操作"
    }
  ],
  "components": [
    {
      "nodeId": "3:4",
      "action": "migrate",
      "nameZh": "事件狀態",
      "nameEn": "Event Status",
      "canonicalId": "event-status",
      "sourceLayer": "feature",
      "confidence": 0.91,
      "evidence": ["Component Set 被多個事件畫面使用"],
      "needsHumanReview": false,
      "reason": "同功能多畫面重用",
      "functionSummary": "顯示事件目前狀態，用於列表與詳情頁"
    }
  ],
  "aliases": [],
  "notes": []
}
```

## 關係與判斷規則

- `reviewContext` 必須從該資料包的 inventory 逐字複製。不要混用不同 ZIP 或不同批次的 `scanId`、`inventoryDigest`、`batchId`、`batchIndex`、`totalBatches`。
- 回傳必須逐筆包含該資料包列出的全部 Screens 與 Components；即使 `action=skip` 也不可省略。`previews/` 只是視覺證據，不是項目清單，沒有縮圖的項目仍要依 MD/JSON metadata 回傳。
- 大型掃描可使用 `review-batches/*`。每個批次只回傳該批節點；插件會逐批保存，全部完成後依完整 inventory 順序合併，再做跨批次 family／variant 檢查。
- `canonicalFamilyId` 是功能家族。相同功能的 Desktop／Tablet／Mobile、Light／Dark 與不同 State 共用同一 family；新增與編輯等不同功能必須分開。
- 每個 keep/variant 的 `canonicalFamilyId + viewport + theme + state` 組合必須唯一。同裝置、同 Theme 若同時有展開與收合畫面，請使用 `expanded`／`collapsed`；內容真的相同才將其中一筆標成 `duplicate`。
- `canonicalId` 是 Hub 實際節點的唯一識別。插件會從完整 Review 先產生一次 identity plan，再分批建立，不會因批次大小改名。
- `variantKey` 由插件保存為 `viewport|theme|state`。
- `theme` 必須是 `light|dark|both|variables|unknown`。有明確視覺、祖先標籤或 Variable mode 證據才可判為 light/dark；沒有就填 unknown。
- 缺少 Dark 只有在同一 family 已明確同時出現 light 與 dark 分流後才是警告。Light-only 或 unknown 不會被誤報。
- `role` 必須是 `product-screen|supporting-artifact|container|unknown`。User Flow、User Story、規格、驗證說明和元件展示不是產品畫面。
- 同一個展示容器若同時包含 Desktop／Tablet／Mobile，請設為 `action=skip`、`role=supporting-artifact`、`viewport=unknown`；不得自創 `multi-device`。`state-showcase`、`screen-fragment`、`component-showcase`、`modal-content-showcase` 等細分類也必須統一輸出為 `supporting-artifact`。
- `confidence` 為 0–1；低於 0.7 或證據衝突時將 `needsHumanReview` 設為 true。
- 每個 component 也必須輸出 `confidence`、至少一條 `evidence` 與 `needsHumanReview`。可使用 migrationScore、跨畫面使用次數、Figma key、Component Set 結構或 existingMatch 作為證據。
- `functionSummary` 描述實際用途；`reason` 只解釋分類決策，兩者皆不可留空或複製同一句。

## Enum

- screens.action：`keep|skip|variant|legacy|duplicate`
- viewport：`desktop|tablet|mobile|unknown`
- state 常用值：`default|modal-open|loading|empty|error|disabled|expanded|collapsed`
- differenceType：`exact-duplicate|data-only|schema-variant|feature-variant|extended-variant|different-screen`
- components.action：`migrate|candidate|skip`
- sourceLayer：`internal-core|shared-pattern|feature|candidate|local|vendor-core`

舊版 v1 Review 仍可貼回；插件會補成 v2 並把缺少 Theme／Family 證據的部分列為警告。若舊回傳與最近掃描沒有共同 nodeId，插件會判定為不同批次，不再逐筆列出 nodeId 錯誤。新掃描應一律使用 ZIP 內自動產生的 v2 Prompt。

v1.1.0 曾產生一版元件範例未列出 evidence 的 Prompt。v1.1.1 會以元件既有的 reason 補成相容證據，並將多裝置展示的 `multi-device` 正規化為 `unknown`，因此不需要重新請 AI 分析；之後新產生的 Prompt 會直接要求正確欄位。
