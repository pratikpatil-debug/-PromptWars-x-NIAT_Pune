# Deep Code Quality Audit Report — NULVYRA

## 1. Audit Scope & Static Analysis Overview

- **Source Files Inspected:** `126` files (`23,979` lines in `src/`), `6` test files (`2,347` lines in `tests/`)
- **Compiler & Lint Posture:** Zero `any` annotations (`0`), zero `as unknown as` double casts (`0`), zero `@ts-ignore`/`@ts-expect-error` suppressions (`0`), zero `eslint-disable` pragmas (`0`), zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` sinks (`0`), zero inline Context provider object literals (`0`).
- **Why Code Quality Scored `88/100`:** Despite clean syntax and strong engine isolation, static AST analysis and line-level inspection surfaced structural bloat, duplicated helper maps, two genuine state/audit lifecycle bugs inside monolithic UI files, and avoidable TypeScript assertions (`!`, `as never`).

## 2. Prioritized Findings Ledger

### CQ-01 (High) — Monolithic Provider & Workspace Components
- **Evidence:**
  - `src/features/dashboard/DashboardUIProvider.tsx`: `1,512` lines (provider function `1,377` lines) mixing UI state, live debounce/cancellation, sanitization planning, selection history, document counters, and `localStorage` audit retention.
  - `src/features/documents/DocumentSanitizationWorkspace.tsx`: `1,440` lines (`handleSanitizeDocument`: `263` lines; `handleScanDocument`: `191` lines).
  - `src/components/comparison/ComparisonDiffViewer.tsx`: `1,240` lines (single component `1,125` lines) combining text diff rendering, granular navigation, and CSV cell diff tables.
  - `src/components/documents/DocumentSplitPreview.tsx`: `890` lines (single component `773` lines) combining TXT split editor/preview and CSV table preview.
  - `src/components/dashboard/SplitEditor.tsx` (`822` lines), `src/features/sanitization/SanitizationWorkspaceShell.tsx` (`808` lines), `src/components/audit/ConsolidatedAuditPanel.tsx` (`616` lines).
- **Remediation Plan:** Extract pure helper/builder modules (`useAuditSessionState.ts`, `sanitizationSessionHelpers.ts`, `documentAuditBuilders.ts`) and split cohesive visual views (`TextComparisonView.tsx`, `CsvComparisonView.tsx`, `TxtDocumentSplitPreview.tsx`, `CsvDocumentSplitPreview.tsx`) while preserving all public interfaces and behaviors.

### CQ-02 (High) — Premature `markOperationExported` Calls & 5x Duplicated Config Logs
- **Evidence:**
  - In `src/features/documents/DocumentSanitizationWorkspace.tsx:570-575` (`handleScanDocument`) and `907-912` (`handleSanitizeDocument`), `markOperationExported(activeDocOperationId, ...)` was invoked outside `handleDownloadExport`, risking false export audit flags on prior operations when scanning or sanitizing before any file download occurred.
  - Identical `configLog` construction blocks (`detectionPreset`, `enabledAdvancedCategoriesCount`, `enabledCategories`, `sanitizationMode`, `sanitizationPresetUsed`, `encodingUsed`) were duplicated across `5` places in `DocumentSanitizationWorkspace.tsx` (`596`, `633`, `709`, `780`, `879`), alongside repeated `recordUnifiedOperation` assembly in `DashboardUIProvider.tsx` (`620`, `956`, `985`, `1012`).
- **Remediation Plan:** Remove the stray `markOperationExported` calls from scan/sanitize handlers so only `handleDownloadExport` records exports, and centralize `configLog` and operation payload builders into pure shared helpers.

### CQ-03 (High) — Impure State Updater & Stale Audit Closures in `DashboardUIProvider`
- **Evidence:**
  - `src/features/dashboard/DashboardUIProvider.tsx:227-384`: `recordUnifiedAuditEvent` invokes `syncAuditSnapshot(unifiedOperations, updated)` (which triggers `setAuditRetentionNotice`) from *inside* `setUnifiedAuditEvents((prev) => ...)` and closes over potentially stale `unifiedOperations` / `unifiedAuditEvents`.
  - `undoRedoStack.past` / `undoRedoStack.future` dependencies caused frequent provider context memo invalidation alongside inline `toggleSidebar`.
- **Remediation Plan:** Extract `src/features/dashboard/useAuditSessionState.ts` using ref-backed latest snapshots and pure state updates + stabilized `useCallback` handlers.

### CQ-04 (Medium) — Duplicated Display Maps & Utility Helpers Across Components/Engines
- **Evidence:**
  - `MODE_LABEL` / `MODE_DISPLAY_NAMES` / `MODE_DISPLAY` repeated identically across `6` files (`ActivityFeed.tsx:15`, `SanitizationSummaryCard.tsx:11`, `SplitEditor.tsx:52`, `DocumentSplitPreview.tsx:55`, `DocumentSummaryAndExportCard.tsx:29`, `ActivityPage.tsx:73`).
  - `getValidationBadgeTone` and `getSelectionStatusBadge`/`getCsvSelectionBadge` duplicated across `EntityResultsTable.tsx:56-90` and `DocumentSplitPreview.tsx:61-89`.
  - `nowMs()` duplicated identically in `detectPii.ts:56`, `sanitizationEngine.ts:65`, `txtProcessor.ts:69`, `csvSanitizer.ts:19`.
  - `EMPTY_BUCKETS` duplicated in `DashboardUIProvider.tsx:84` and `DocumentSanitizationWorkspace.tsx:95`.
  - `clonePolicies` in `DashboardUIProvider.tsx:122` duplicating `cloneDefaultPartialPolicies` in `maskingPolicyRegistry.ts:179`.
  - `REDUCED_MOTION_QUERY` duplicated in `MotionProvider.tsx:4` and `usePrefersReducedMotion.ts:8`.
- **Remediation Plan:** Consolidate into single canonical sources (`src/lib/sanitizationLabels.ts`, `src/utils/timing.ts`, `EMPTY_SELECTION_BUCKETS`, `clonePartialPolicies`, shared `REDUCED_MOTION_QUERY`).

### CQ-05 (Medium) — Unused Constants & Internal-Only Exports
- **Evidence:**
  - `PLANNED_PII_CATEGORIES` in `src/lib/constants.ts:92` is never imported anywhere in `src/` or `tests/`.
  - Several internal engine helper functions (`isLeapYear`, `extractFileExtension`, `getDefaultColumnLetterLabel`, `encodeTextWithEncoding`, `MAX_UNDO_HISTORY`, `MAX_LINE_DIFF_ROWS`) were exported without external callers.
- **Remediation Plan:** Remove dead `PLANNED_PII_CATEGORIES`, narrow unimported internal helpers to module-private, and keep only genuinely public/tested APIs exported.

### CQ-06 (Medium) — Type Assertions & Accessibility Modal Focus Trapping
- **Evidence:** `1` `as never` cast (`ComparisonDiffViewer.tsx:188`), `12` `!` non-null assertions across `src/`, unchecked `JSON.parse(...) as Partial<PersistedAuditSnapshot>` (`auditRetentionStore.ts:191`), `<select>` `as` casts, missing modal `Tab` focus trap in `EntityDetailsDrawer.tsx`, and missing mobile dialog role/focus trap in `DashboardSidebar.tsx`.
- **Remediation Plan:** Address comprehensively alongside Phase 6 & Phase 10 refactoring.
