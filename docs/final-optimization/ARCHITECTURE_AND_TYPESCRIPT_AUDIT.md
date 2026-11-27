# Architecture & TypeScript Audit Report — NULVYRA

## 1. Architecture & Feature Boundary Evaluation

NULVYRA follows a layered, browser-local feature architecture:

- `src/app/` — Route definitions (`router.tsx`), top-level providers (`providers.tsx`), application shell (`App.tsx`).
- `src/layouts/` — `MarketingLayout.tsx` (navbar, `<main>`, footer, skip link) and `DashboardLayout.tsx` (sidebar, header, `<main>`, `PageTransition`, skip link).
- `src/features/` — Cohesive domain engines separated cleanly from presentation components:
  - `detection/` (detectors, validators, overlap resolver, duplicate grouper, `detectPii.ts`)
  - `sanitization/` (modes, policy registry, placeholder registry, selection manager, replacement planner, output builder, `sanitizationEngine.ts`)
  - `documents/` (file validation & BOM decoding, TXT processor, CSV PapaParse wrapper & sanitizer, integrity verifier, formula injection guard, Blob exporter)
  - `comparison/` (entity-anchored + Myers LCS diff engine, CSV cell comparison engine)
  - `audit/` (privacy boundary filter, opt-in retention store, JSON/TXT/CSV report generator)
  - `dashboard/` & `motion/` (React context providers and preference resolvers)
- `src/components/` — Reusable UI primitives (`ui/`), layout (`layout/`), landing (`landing/`), dashboard (`dashboard/`), document (`documents/`), comparison (`comparison/`), audit (`audit/`), and motion (`motion/`).

### Architectural Bottlenecks Identified
1. **State & Business Logic Coupled Inside UI Containers:** `DashboardUIProvider.tsx` (`1,512` lines) and `DocumentSanitizationWorkspace.tsx` (`1,440` lines) embedded operation payload assembly, cloning, and retention synchronization inline within React component bodies.
2. **Presentation Subcomponent Monoliths:** `ComparisonDiffViewer.tsx` (`1,240` lines) and `DocumentSplitPreview.tsx` (`890` lines) rendered completely distinct TXT vs CSV sub-trees inside single monolithic TSX components.

## 2. TypeScript Configuration & Strictness Audit

Inspecting `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, and `eslint.config.js`:

- `tsconfig.app.json` enables:
  - `"strict": true`
  - `"noUnusedLocals": true`
  - `"noUnusedParameters": true`
  - `"noFallthroughCasesInSwitch": true`
  - `"noUncheckedIndexedAccess": true`
- `tsconfig.node.json` enables `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`.
- AST scan across all `126` `src/` files confirmed:
  - **0** explicit `any` types
  - **0** `as unknown as` double casts
  - **0** `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck` directives
  - **0** `eslint-disable` suppressions

## 3. Specific Type-Safety Weaknesses Found & Action Plan

| ID | File & Location | Current Pattern | Root Cause & Fix |
| --- | --- | --- | --- |
| `TS-01` | `src/components/comparison/ComparisonDiffViewer.tsx:188` | `entityFilter as never` | `entityTypesPresent` only contains `DetectionEntityType`, whereas `entityFilter` includes `'manual'`; explicitly short-circuit `entityFilter === 'manual'` before calling `.includes(entityFilter)`. |
| `TS-02` | `src/features/audit/storage/auditRetentionStore.ts:191` | `JSON.parse(raw) as Partial<PersistedAuditSnapshot>` | Parse to `unknown`, validate via an `isPlainObject` / runtime schema predicate checking `version === 1`, array fields, and forbidden-field scan. |
| `TS-03` | `src/features/sanitization/policies/maskingPolicyRegistry.ts:180` & `DashboardUIProvider.tsx:123` | `{} as PartialMaskPolicyMap` + `key as DetectionEntityType \| 'manual'` | Replace dynamic `Object.entries` cast with explicit shallow spread `{ ...source }` + typed key cloning in a single `clonePartialPolicies` utility. |
| `TS-04` | `src/features/comparison/engine/textDiffEngine.ts:72,73,189,361` | `dp[i]!`, `dp[i+1]!`, `lineStarts[mid]!`, `skippedEntities[skippedCursor]!` | Narrow indexed accesses safely under `noUncheckedIndexedAccess` with explicit undefined guards (`if (!row \|\| !nextRow) continue;`, `lineStarts[mid] ?? 0`, `while ((current = skippedEntities[cursor]) && ...)`). |
| `TS-05` | `src/components/landing/RedactionModeSelector.tsx:50`, `WorkspacePreviewShowcase.tsx:95`, `WorkspaceModeSelector.tsx:25`, `DashboardLayout.tsx:44` | `ARR[0]!` / `RECORD[ROUTES.dashboard]!` | Replace indexed `!` on non-empty literals with named fallback constants or explicit tuple indexing / `??` object literal fallback. |
| `TS-06` | `DashboardUIProvider.tsx:850`, `DocumentSanitizationWorkspace.tsx:1298`, `ComparisonDiffViewer.tsx:551,1225` | `created.selection!`, `activeChange.entityId!`, `activeCsvCell.primaryMatch!` | Extract `const selection = created.selection;` and check `if (!selection)` or narrow in local const before callback closure. |
| `TS-07` | `<select>` `onChange` casts in `ComparisonDiffViewer.tsx`, `EntityCategoryTabs.tsx`, `AdvancedMaskingSettings.tsx`, `ConsolidatedAuditPanel.tsx` | `e.target.value as UnionType` | Add small type-safe option parser helpers or `ReadonlyArray` membership predicates instead of blind `as` assertions. |
| `TS-08` | `SplitEditor.tsx:352`, `DocumentSplitPreview.tsx:243` | `{ '--split-left': ... } as CSSProperties` | Centralize a clean `createSplitPaneStyle(percent: number)` helper or keep one typed CSS custom property helper. |
