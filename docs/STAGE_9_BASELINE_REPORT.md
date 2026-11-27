# NULVYRA — Stage 9 Baseline Report

**Stage:** Stage 9 (Pre-Modification Baseline)  
**Product:** NULVYRA — *Your Identity Stays Yours.*  
**Scope Notice:** Captured strictly **before** any Stage 9 security, privacy, accessibility, or performance code edits. All metrics and findings reflect direct inspection and runtime execution on the Stage 8 repository state.

---

## 1. Repository & Stage Verification Summary

| Verification Check | Baseline Status | Observed Detail |
| :--- | :--- | :--- |
| TypeScript (`tsc -b`) | Passed (`0` errors) | Strict TypeScript project build passes cleanly |
| ESLint (`eslint .`) | Passed (`0` errors / warnings) | Clean across `src/` and configuration files |
| Production Build (`vite build`) | Passed | `2347` modules transformed in `750 ms` |
| Existing Automated Tests (`npm test`) | Passed (`54 / 54`) | `21` suites across `detection`, `sanitization`, `documents`, `comparison`, `audit` |
| Dependency Security Audit (`npm audit`) | Passed (`0` vulnerabilities) | Runtime deps: `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `react-router` (`^8.5.3`), `lucide-react` (`^1.81.0`), `papaparse` (`^5.7.1`) |
| Stages 2–8 Completeness | Verified Real & Active | Multi-route dashboard, 17 PII detectors (6 mandatory + 11 advanced modules/helpers), 3 redaction modes, TXT/CSV streaming/cell sanitization & export, diff comparison viewer, audit retention & report generator |

---

## 2. Baseline Production Bundle Breakdown (`dist/`)

| Asset | Baseline Size (Bytes) | Category |
| :--- | ---: | :--- |
| `index-BBFnMs80.js` | `395,713` | Core runtime, React, Router, landing/shared UI |
| `SanitizationPage-CbjrAikj.js` | `224,111` | Lazy route: detection, sanitization, docs, comparison workspace |
| `entitySelectionManager-CBPb-jk-.js` | `48,386` | Shared selection state & engine chunk |
| `ActivityPage-BG7CXGd6.js` | `35,495` | Lazy route: consolidated audit & session ledger |
| `DashboardLayout-B9gQNnzq.js` | `30,253` | Lazy dashboard shell, header, sidebar |
| `documentExporter-BorEh4Tq.js` | `23,188` | TXT/CSV serialization & formula guard |
| `DashboardPage-CvwQFzxR.js` | `18,834` | Lazy route: dashboard overview |
| `SettingsPage-Aua_0Ljr.js` | `8,525` | Lazy route: privacy & session controls |
| `detectorRegistry-CU4IjyII.js` | `4,471` | PII detector registry |
| `auditRetentionStore-DdZqVIiq.js` | `2,605` | Opt-in metadata retention adapter |
| `index-t1F1Lu9r.css` | `56,749` | Compiled Tailwind + Industrial Ember tokens |
| `index.html` / `favicon.svg` | `1,049` / `1,013` | Strictly local HTML entry + local SVG vector mark |

---

## 3. Baseline Runtime Performance & ReDoS Probe Metrics (Node v26.13.0)

### 3.1 Large Payload Pipeline Benchmarks
- **~100k-char Text (`98,700` chars, `5,250` entities, `1,051` lines):**
  - PII Detection (`detectPii`): `145.28 ms`
  - Text Sanitization: `124.07 ms`
  - **Comparison Diff Engine (`buildTextComparison`): `2,695.81 ms`** (`diffLineRows: 1,051`) — **Severe O(N²) Bottleneck Identified**
    - Root cause 1 (`src/features/comparison/engine/textDiffEngine.ts`): `countNewlinesBefore(text, index)` linearly scans from character offset `0` on every segment and replacement operation.
    - Root cause 2 (`src/features/comparison/engine/textDiffEngine.ts`): `detectedEntities.find((e) => e.id === op.sourceId)` executes an O(N) linear scan per operation inside the operation loop.
- **2,000-Row CSV (`8,000` cells, `4,000` PII matches):**
  - CSV Parse: `6.32 ms`
  - CSV Cell Detection Scan: `40.27 ms`
  - CSV Cell Sanitization: `34.29 ms`
  - CSV Export + Formula Guard: `6.72 ms` (`92,022` bytes)

### 3.2 Baseline Adversarial ReDoS Timings (`advanced_india`)
- `email_repeat` (`'a'.repeat(10000) + '@invalid'`): `6.12 ms`
- `ipv6_repeat` (`'1:'.repeat(4000) + '1'`): `0.73 ms`
- `card_repeat` (`'4'.repeat(10000)`): `1.03 ms`
- `phone_repeat` (`'91 '.repeat(3000)`): `5.53 ms`
- `addr_repeat` (`'Address: ' + 'flat '.repeat(3000)`): `2.06 ms`
- `dob_repeat` (`'born on ' + 'a '.repeat(3000) + '14/08/1996'`): `0.81 ms`

---

## 4. Baseline Security & Privacy Inspection Findings

### 4.1 Verified Controls Already Active
- Recursive static scan of all `.ts` / `.tsx` files in `src/` confirmed:
  - **0** occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `new Function(`, or `document.write`.
  - **0** occurrences of `fetch(`, `XMLHttpRequest`, `WebSocket`, `navigator.sendBeacon`, `indexedDB`, or `sessionStorage`.
  - **0** third-party external CDN links in `index.html` or `src/styles/tokens.css`.
  - Only `window.localStorage` reference is `src/features/audit/storage/auditRetentionStore.ts` (explicitly opt-in, storing metadata-only summaries).

### 4.2 Baseline Security & Data-Integrity Gaps Found
1. **CSV Formula Injection Bypass (`src/features/documents/export/formulaInjectionGuard.ts`):**
   - Line 25 checks `value.charCodeAt(padEnd) <= 32`, which misses non-ASCII whitespace and zero-width characters (`\u00A0`, `\u200B`, `\uFEFF`, etc.) used to evade prefix checks.
   - Line 64 allows `/^\+[0-9X*][0-9X* .-]*$/` unconditionally, allowing arithmetic formula expressions without spaces/masks such as `+1-2` or `+10-20` to pass unflagged even though spreadsheet tools evaluate `+1-2`.
2. **Regex Tightening Opportunity (`src/features/detection/detectors/advanced/dateOfBirthDetector.ts`):**
   - Line 37 uses unbounded `[a-z]*` and `[ ,-]+` after month abbreviations; bounding to `[a-z]{0,9}[ ,-]{1,3}` eliminates unnecessary backtracking variance on malformed month prefixes.
3. **Unicode Grapheme Splitting (`src/features/comparison/engine/textDiffEngine.ts`):**
   - `computeGranularDiffPair` (line 130) splits slices with `Array.from()`, which preserves surrogate pairs but can tear multi-codepoint grapheme clusters (combining diacritics, Devanagari vowel signs, ZWJ emojis). Upgrading to `Intl.Segmenter` (`granularity: 'grapheme'`) prevents broken rendering spans.

---

## 5. Baseline Accessibility & Contrast Audit Findings

### 5.1 WCAG 2.2 AA Contrast Measurement on `src/styles/tokens.css` (Industrial Ember Palette)
| Foreground Token | `#0B0908` Canvas | `#171310` Surface | `#110E0C` Subtle | `#201A16` Elevated | AA Text Status (`4.5:1`) |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `--text-primary` (`#F2ECE7`) | `16.96:1` | `15.77:1` | `16.42:1` | `14.69:1` | PASS (AAA) |
| `--text-secondary` (`#B9AAA0`) | `8.82:1` | `8.20:1` | `8.54:1` | `7.63:1` | PASS (AAA) |
| `--text-muted` (`#85766E`) | `4.56:1` | **`4.23:1`** | **`4.41:1`** | **`3.94:1`** | **FAIL on Surface / Subtle / Elevated** |
| `--copper-bright` (`#D17B55`) | `6.32:1` | `5.87:1` | `6.11:1` | `5.47:1` | PASS (AA) |
| `--copper-primary` (`#B85F3D`) | `4.49:1` | `4.17:1` | `4.34:1` | `3.88:1` | Graphical / Large text accent |
| `--status-success-text` (`#8CB394`) | `8.51:1` | `7.91:1` | `8.23:1` | `7.36:1` | PASS (AA/AAA) |
| `--status-warning-text` (`#E2B370`) | `10.33:1` | `9.60:1` | `10.00:1` | `8.94:1` | PASS (AAA) |
| `--status-danger-text` (`#E07D75`) | `6.96:1` | `6.47:1` | `6.74:1` | `6.03:1` | PASS (AA/AAA) |

**Baseline Finding:** Multiple readable UI labels, table headers, timestamps, `<dt>` metadata labels, and status tags in `ComparisonDiffViewer.tsx`, `ConsolidatedAuditPanel.tsx`, `DocumentSplitPreview.tsx`, `EntityResultsTable.tsx`, `DetectionConfigPanel.tsx`, `AdvancedMaskingSettings.tsx`, `SanitizationWorkspaceShell.tsx`, `DashboardHeader.tsx`, and `ProductPreview.tsx` apply `text-[var(--text-muted)]` (`#85766E`), falling below `4.5:1` on surface panels. Switching readable text elements to `var(--text-secondary)` (`7.63:1–8.82:1`) resolves contrast failures without altering any locked Industrial Ember token hex value.

### 5.2 Baseline Keyboard & ARIA Items Queued for Inspection & Remediation
- Inspect clickable `<tr onClick>` patterns in `ConsolidatedAuditPanel.tsx`, `ComparisonDiffViewer.tsx`, `DocumentSplitPreview.tsx`, and `EntityResultsTable.tsx` to ensure keyboard-only users can focus and activate row inspection controls.
- Inspect `DetectionConfigPanel.tsx` `role="radiogroup"` preset selector for ArrowLeft / ArrowRight / Home / End keyboard navigation parity with `WorkspaceModeSelector.tsx`.

---

## 6. Stage 9 Remediation Plan (Locked Prior to Edits)
1. Harden `formulaInjectionGuard.ts`, `dateOfBirthDetector.ts`, and `textDiffEngine.ts` (`Intl.Segmenter` grapheme clusters + O(log L) `lineStarts` binary search + `Map` lookup).
2. Remediate readable `text-[var(--text-muted)]` contrast occurrences and keyboard row/radiogroup controls across affected components without altering locked design tokens or aesthetics.
3. Add dedicated Stage 9 adversarial security, privacy-boundary, grapheme, and performance regression tests (`tests/security/stage9_hardening.test.ts`).
4. Run full verification (`tsc -b`, `eslint .`, `vite build`, `npm test`, before/after benchmarks, and multi-viewport Playwright Chromium E2E + responsive + privacy network/storage verification), then publish the remaining 6 Stage 9 reports.
