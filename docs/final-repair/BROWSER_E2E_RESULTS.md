# NULVYRA — Live Browser E2E Verification Results

- **Target Environment:** Running Vite development server (`http://localhost:5173/`) + headless Chromium.
- **Console Errors:** `0`
- **Page / Uncaught Exceptions:** `0`
- **Status:** `ALL_PASSED`

## 0. Brand Identity & Favicon Assets Verification

- `public/nulvyra-logo.svg` & `public/nulvyra-favicon.svg` served with HTTP `200 OK` from Vite dev server (`http://localhost:5173/`).
- `<head>` declares `<link rel="icon" type="image/svg+xml" href="/nulvyra-favicon.svg" />`, `<link rel="icon" type="image/svg+xml" sizes="any" href="/nulvyra-logo.svg" />`, and `<link rel="apple-touch-icon" href="/nulvyra-logo.svg" />`.
- Reusable `BrandLogo` / `BrandMark` chamfered geometric N monogram rendered visibly across:
  - Landing Navbar (`/`) + Mobile Navigation Drawer (`390px`)
  - Landing Footer (`"NULVYRA"` + `"Your Identity Stays Yours."`)
  - Dashboard Collapsed & Expanded Sidebar (`/app`) without SVG duplication
  - Empty / Waiting / Scanning cards, Documents panel, and 404 route (`/route-does-not-exist`)
- Interactive motion confirmed across Entity inspection drawer (`animationName: "nv-drawer-slide-in"`), `.nv-bar-enter` dashboard bars (`"nv-bar-grow"`), `.nv-swap-enter` activity filters & audit rows (`31` nodes), and TXT document scan/sanitize/export confirmation.

## 1. Automatic Live Preview Checklist Verification

| Case | Verification Step | Observed Browser Result | Status |
| :--- | :--- | :--- | :--- |
| Default Live State | Load `/app/sanitize` | `Live Preview: On` (`aria-checked="true"`), no blocking `Sanitize Text` button, `Waiting for Input` shown, Copy/Export disabled | PASS |
| Valid Phone Auto-Preview | Enter `Contact me at 8459735343` under Partial Mask | `Copy Output` disabled during debounce; settled automatically to `Contact me at XXXXXX5343` | PASS |
| Mode Switch (Auto) | Switch Partial Mask -> Full Mask -> Pseudonymize | Output updated instantaneously without rescan: `[REDACTED]` -> `PHONE_01` | PASS |
| Toolbar Undo & Redo | Click `Undo` then `Redo` | Reverted `PHONE_01` -> `[REDACTED]`, then restored `PHONE_01` automatically | PASS |
| No-PII Text | Enter `'Ordinary non-sensitive team meeting summary at 3 PM.'` | Unchanged text displayed, `"No sensitive information detected — output unchanged."`, `0 replaced`, Copy exact match | PASS |
| Multi-PII + Export + Diff | Click `Sample Text`, verify Copy, `Export .TXT`, Diff Viewer | 9 entities detected & masked cleanly; clipboard & downloaded `.txt` matched output verbatim; Diff Viewer aligned | PASS |
| Entity Exclusion | Exclude `beta@example.test`, then click `Exclude All` | Mixed output preserved `beta@example.test` immediately; `Exclude All` preserved both addresses as `NO_CHANGES` | PASS |
| Add / Delete Entity | Add `lead@example.test`, then remove PII from draft | Added email masked automatically; deleting PII cleared stale `[REDACTED]` markers | PASS |
| Uncertain Review Gate | Scan ambiguous DOB under `Advanced India`, then approve | Unchanged `04/05/1996` until clicking inline `Approve Review Items` -> `[REDACTED]` | PASS |
| Hindi / Marathi + Emoji | Enter Marathi/Devanagari + emoji + mixed PII | Exact UTF-16 Unicode & grapheme preservation; original `<textarea>` untouched | PASS |
| Rapid Typing Race | Continuous `pressSequentially` with mid-stream changes | Latest typed text won cleanly (`Rapid typing [REDACTED] wait no [REDACTED] finalize [REDACTED]`) | PASS |
| Large Multi-Paragraph Text | 100x multi-line PII text (>13k chars) | Processed cleanly with zero UI lock or console error | PASS |
| Dashboard & Activity Continuity | Client-side navigation to `/app` & `/app/activity` | Live KPI counters (`Total Scans: 11`, `Entities Detected: 200`), zero raw PII in audit log | PASS |

## 2. Mobile Responsive Audit (`390x844`)

| Route | Horizontal Overflow | Stuck Hidden Elements | Motion Dataset | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `false` | `0` | `system` | PASS |
| `/app` | `false` | `0` | `system` | PASS |
| `/app/sanitize` | `false` | `0` | `system` | PASS |
| `/app/activity` | `false` | `0` | `system` | PASS |
| `/app/settings` | `false` | `0` | `system` | PASS |

## 3. Captured Screenshot Evidence (`docs/final-repair/assets/`)

- `landing_standard.png`
- `dashboard_standard.png`
- `sanitization_scan.png`
- `sanitized_output_success.png`
- `no_pii_unchanged_output.png`
- `diff_result.png`
- `reduced_motion.png`
