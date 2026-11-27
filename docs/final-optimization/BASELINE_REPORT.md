# NULVYRA — Stage Final Optimization Baseline Report

## 1. Baseline Snapshot & Safe Rollback Point

- **Project:** NULVYRA ("Your Identity Stays Yours.") — privacy-first, client-side PII detection and sanitization web application
- **Branch / Commit:** `main` at `37a627177fa3cc6694fcedbcf89b944251c02c99`
- **Safe Rollback Tag Created:** `baseline-opt-37a6271` (non-destructive lightweight tag on `37a6271`)
- **Runtime & Toolchain:** Node `v26.13.0`, npm `11.20.0`, Vite `v8.4.0`
- **Reported Starting Benchmark (Input Prompt):** Code Quality `88/100`, Security `100/100`, Efficiency `100/100`, Testing `99/100`, Accessibility `99/100`, Problem Statement Alignment `100/100`, Overall `96.93/100`.

## 2. Baseline Verification Gate Results

| Gate Command | Outcome | Key Evidence |
| --- | --- | --- |
| `npm run typecheck` (`tsc -b`) | Pass (exit `0`) | Strict TypeScript enabled (`strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess` in `tsconfig.app.json`) |
| `npm run lint` (`eslint .`) | Pass (exit `0`) | `0` lint errors or warnings reported |
| `npm run build` (`tsc -b && vite build`) | Pass (exit `0`) | `2350` modules transformed, built in `923ms`; main JS `400.25 kB` (`120.09 kB` gzip), `SanitizationPage` chunk `233.99 kB` (`52.50 kB` gzip), CSS `61.00 kB` (`11.29 kB` gzip) |
| `npm test` | Pass (exit `0`) | `65` tests across `26` suites passed (`0` failed, `0` skipped, `2047.71ms`) |

## 3. Baseline File Size & Structural Inventory (`src/` & `tests/`)

Measured prior to any optimization edits:

| Lines | Relative File Path | Initial Observation |
| ---: | --- | --- |
| 1425 | `src/features/dashboard/DashboardUIProvider.tsx` | Oversized provider handling workspace prefs, live detection/debouncing, selection history, sanitization, documents state, and audit retention |
| 1340 | `src/features/documents/DocumentSanitizationWorkspace.tsx` | Oversized multi-stage TXT/CSV parsing, column/header config, scanning, comparison, and export orchestrator |
| 1181 | `src/components/comparison/ComparisonDiffViewer.tsx` | Large comparison workbench combining view controls, filtering, inline/side-by-side text diff, entity ledger, and CSV diff table |
| 843 | `src/components/documents/DocumentSplitPreview.tsx` | Large preview component for TXT/CSV sanitization output and table inspection |
| 776 | `src/components/dashboard/SplitEditor.tsx` | Primary text live-editor + output panel with manual selection & highlight sync |
| 750 | `src/features/sanitization/SanitizationWorkspaceShell.tsx` | Text sanitization workspace coordinator |
| 584 | `tests/sanitization/sanitization.test.ts` | Sanitization engine & selection test suite |
| 581 | `src/components/audit/ConsolidatedAuditPanel.tsx` | Unified audit dashboard panel |
| 557 | `src/pages/LandingPage.tsx` | Marketing landing page composition |
| 471 | `src/features/comparison/engine/textDiffEngine.ts` | Line/word/char/entity diff engine |
| 469 | `src/components/dashboard/EntityResultsTable.tsx` | Entity ledger table component |
| 402 | `src/features/audit/export/auditReportGenerator.ts` | JSON/TXT/CSV audit exporter |
| 385 | `src/features/documents/csv/csvSanitizer.ts` | CSV sanitization engine |
| 383 | `src/components/dashboard/AdvancedMaskingSettings.tsx` | Partial-mask and custom-token settings UI |
| 367 | `src/components/documents/DocumentSummaryAndExportCard.tsx` | Document KPI summary and export actions |
| 337 | `src/features/documents/csv/csvParser.ts` | Delimiter detection & PapaParse wrapper |

## 4. Baseline Test Suite Inventory (`65` tests across `26` suites)

| Test File | Suites / Coverage Focus | Baseline Gaps Observed |
| --- | --- | --- |
| `tests/detection/detection.test.ts` (`249` lines) | Mandatory detectors, opt-in India detectors, UTF-16 offsets, overlap resolution, cancellation | Needs deeper edge/boundary stress cases for false positives & normalized key consistency |
| `tests/sanitization/sanitization.test.ts` (`584` lines) | Full Mask, Partial Mask, Pseudonymize, manual redaction, selection presets, `NO_CHANGES` | Live preview pipeline race/cancellation semantics in provider & UI state transition helpers not directly tested |
| `tests/documents/documents.test.ts` (`447` lines) | Encoding validation, TXT chunking, CSV delimiter/quoting/columns, formula guard, Blob export | Needs additional boundary/malformed structure checks |
| `tests/comparison/comparison.test.ts` (`179` lines) | Text diff, review-item handling, bounded diff safeguards, CSV diff | Could expand `NO_CHANGES` & multiline CSV cell diff edge cases |
| `tests/audit/audit.test.ts` (`268` lines) | Privacy filtering, memory-only retention, date grouping, JSON/TXT/CSV audit export | Needs additional sanitization-mode coverage & strict error handling tests |
| `tests/security/stage9_hardening.test.ts` (`374` lines) | XSS payload inertness, formula injection, ReDoS bounds, privacy boundary, Blob revocation | Missing DOM/UI accessibility & live-preview browser E2E regression tests inside repository suite |

## 5. Initial Focus Hypotheses (To Verify in Audits)

Why Code Quality sits around `88/100` while Testing and Accessibility sit at `99/100`:
1. **Structural Decomposition & Maintainability:** Several React workspace and UI files (`1425`, `1340`, `1181`, `843`, `776`, `750`, `581` lines) consolidate multiple responsibilities and local subcomponents into monolithic modules.
2. **Duplication & Helper Fragmentation:** Verify whether display label dictionaries, badge tone helpers, formatting helpers, and policy helpers are duplicated across workspace and document modules.
3. **TypeScript & React Strictness:** Audit AST-level assertions (`as`), non-null assertions (`!`), unused exports, context memoization, and hook dependency stability.
4. **Testing & Accessibility Final 1%:** Add targeted automated tests for live-preview orchestration, state reducers/helpers, motion/reduced-motion logic, edge cases, and comprehensive live Chromium keyboard/ARIA/a11y verification across every route.
