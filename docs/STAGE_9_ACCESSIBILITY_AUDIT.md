# NULVYRA — Stage 9 Accessibility Audit Report

**Standard Target:** WCAG 2.2 AA  
**Design System Constraint:** Preserve all locked **Industrial Ember** palette hex tokens in `src/styles/tokens.css`.

---

## 1. Color Contrast Audit & Remediation (WCAG 2.2 AA `>= 4.5:1`)
Relative luminance contrast of the locked `tokens.css` palette against core Industrial Ember dark backgrounds (`#0B0908` Canvas, `#171310` Surface, `#110E0C` Subtle, `#201A16` Elevated):

| Token | Hex | Canvas (`#0B0908`) | Surface (`#171310`) | Subtle (`#110E0C`) | Elevated (`#201A16`) | Status / Usage Policy |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `--text-primary` | `#F2ECE7` | `16.96:1` | `15.77:1` | `16.42:1` | `14.69:1` | PASS (AAA) — Primary copy & headings |
| `--text-secondary` | `#B9AAA0` | `8.82:1` | `8.20:1` | `8.54:1` | `7.63:1` | PASS (AAA) — Secondary copy, table headers, labels, metadata |
| `--text-muted` | `#85766E` | `4.56:1` | **`4.23:1`** | **`4.41:1`** | **`3.94:1`** | Below `4.5:1` on surface panels; removed from active readable text |
| `--copper-bright` | `#D17B55` | `6.32:1` | `5.87:1` | `6.11:1` | `5.47:1` | PASS (AA) — Interactive accents, links, active controls |
| `--status-success-text` | `#8CB394` | `8.51:1` | `7.91:1` | `8.23:1` | `7.36:1` | PASS (AA/AAA) — Validated/sanitized states |
| `--status-warning-text` | `#E2B370` | `10.33:1` | `9.60:1` | `10.00:1` | `8.94:1` | PASS (AAA) — Candidate/formula warning states |
| `--status-danger-text` | `#E07D75` | `6.96:1` | `6.47:1` | `6.74:1` | `6.03:1` | PASS (AA/AAA) — Removed/critical states |

### Contrast Remediations Applied
Replaced `text-[var(--text-muted)]` with `text-[var(--text-secondary)]` (`7.63:1–8.82:1`) on readable text labels, table column headers, row numbers, `<dt>` metadata labels, timestamps, status strings, and helper hints across:
- `src/components/audit/ConsolidatedAuditPanel.tsx`
- `src/components/comparison/ComparisonDiffViewer.tsx`
- `src/components/documents/DocumentSplitPreview.tsx`
- `src/components/dashboard/EntityResultsTable.tsx`
- `src/components/dashboard/DetectionConfigPanel.tsx`
- `src/components/dashboard/AdvancedMaskingSettings.tsx`
- `src/components/layout/DashboardHeader.tsx`
- `src/features/sanitization/SanitizationWorkspaceShell.tsx`
- `src/components/dashboard/ActivityFeed.tsx`
- `src/components/dashboard/DistributionChart.tsx`
- `src/components/dashboard/SplitEditor.tsx`
- `src/components/common/ProductPreview.tsx`

---

## 2. Keyboard Navigation & Semantic ARIA Improvements
1. **Roving TabIndex + Arrow Key Preset Selection (`src/components/dashboard/DetectionConfigPanel.tsx`):**
   - Added `ArrowRight`, `ArrowDown`, `ArrowLeft`, `ArrowUp`, `Home`, and `End` handlers plus `tabIndex` management (`0` on active radio, `-1` on inactive radio) on the `role="radiogroup"` detection preset buttons (`Essential PII` / `Advanced India`).
   - Verified in headless Chromium (`stage9_qa.mjs`): pressing `ArrowRight` shifts active focus to Preset 2 and flips `aria-checked="true"`.
2. **Keyboard-Focusable Inspection Buttons in Data Tables:**
   - `src/components/audit/ConsolidatedAuditPanel.tsx`: wrapped operation IDs inside `<button type="button" aria-pressed={isSelected}>` so keyboard-only users can focus and select any audit row without relying on `<tr onClick>`.
   - `src/components/comparison/ComparisonDiffViewer.tsx`: wrapped CSV cell references inside `<button type="button" aria-pressed={isSelected}>` so keyboard-only users can inspect cell character diffs directly via Tab/Enter.
   - Verified in Chromium: `activityOperationButtons.hasAriaPressed === "true"`, `hasCsvCellButtonsForKeyboard === true`.
3. **Focus Indicators, Landmarks & Reduced Motion:**
   - Verified `src/styles/globals.css` enforces `:focus-visible { outline: 2px solid var(--focus-ring-color); outline-offset: 2px; }` (`#D17B55`) across buttons, links, inputs, textareas, selects, and `[tabindex]`.
   - Landing landmark structure checked in Chromium: `1` `<main>`, `1` `<h1>`, `0` images missing `alt`, `smallTextMutedOnSurface: []`.
   - Verified `@media (prefers-reduced-motion: reduce)` and `:root[data-reduced-motion="true"]` reduce animation duration to `0.01ms` (`1e-05s` observed in Chromium).

---

## 3. Remaining Non-Blocking / Structural Accessibility Notes
- Inactive placeholder visual dashes/checkbox icons in disabled/decorative slots intentionally retain subtle styling (`Square` icons with `aria-hidden="true"` paired with full `aria-label` attributes on interactive parent `<button>` elements).
- `SplitEditor.tsx` draggable resizer supports `ArrowLeft`/`ArrowRight` keyboard adjustments with `role="separator"` / ARIA attributes.
- Note: Full screen-reader voiceover announcements (NVDA / JAWS) were not executed in this headless CLI environment; ARIA roles (`radiogroup`, `radio`, `switch`, `tablist`, `tab`, `tabpanel`, `checkbox`, `aria-pressed`, `aria-expanded`) and keyboard DOM behaviors were verified programmatically.
