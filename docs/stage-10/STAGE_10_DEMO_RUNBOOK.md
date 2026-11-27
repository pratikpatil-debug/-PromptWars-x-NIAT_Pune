# NULVYRA — Live Demo Execution Runbook

## 1. Pre-Demo Preparation Checklist (5 Minutes Before Stage)
1. **Verify Local Build & Server:**
   ```bash
   npm run build
   npm run preview -- --port 4173 --strictPort
   ```
   *(Or use `npm run dev` during interactive development demos.)*
2. **Prepare Clean Browser Profile / Window:**
   - Open `http://localhost:4173/` in Chrome/Chromium (normal zoom `100%`, desktop `1440×900` recommended).
   - Keep DevTools (`F12`) **Network** tab ready (`Fetch/XHR` checked, `Preserve log` enabled) for Segment 6.
   - Verify no unrelated personal bookmarks, emails, or real files remain visible on screen.
3. **Stage Demo Fixtures:**
   - Copy contents of [`demo/demo_raw_text.txt`](../../demo/demo_raw_text.txt) to system clipboard before walking on stage.
   - Keep [`demo/demo_customers.csv`](../../demo/demo_customers.csv) (and [`demo/demo_incident_note.txt`](../../demo/demo_incident_note.txt)) ready in the `demo/` folder.

---

## 2. Step-by-Step Repeatable Demo Sequence
1. **Landing (`/`):** Highlight tagline *"YOUR IDENTITY STAYS YOURS."* and Privacy-First local execution card. Click **Open Workspace** -> **Quick Sanitization**.
2. **Raw Text Paste & Detection (`/app/sanitize`):**
   - Confirm **Preset 1 · Essential PII** is active.
   - Paste `demo_raw_text.txt` -> click **Scan Text**.
   - Show: `8` detections, `7` unique (duplicate email grouped), and `Rejected (2)` (`999.10.1.1` + Luhn-invalid `4111-1111-1111-1112`).
3. **Three Sanitization Modes:**
   - **Full Mask** -> click **Sanitize Text** (`[REDACTED]`).
   - **Partial Mask** -> click **Sanitize Text** (`a**********@e******.test`, `XXXX-XXXX-XXXX-1111`).
   - **Consistent Pseudonymization** -> click **Sanitize Text** (`EMAIL_01` shared across both email occurrences, `IP_01`, `IP_02`, `CARD_01`).
4. **Comparison Diff Viewer:** Toggle **Side-by-Side** and **Inline Diff** cleanly (`1 / 8`, `Next`).
5. **CSV Document Processing:**
   - Switch to **Document Processing (.TXT / .CSV)** tab -> upload `demo/demo_customers.csv`.
   - Click **Scan Document** -> click **Sanitize Document** -> click **Download Sanitized .CSV**.
   - Highlight: `8` modified cells, shared `EMAIL_01` across separate rows/columns, negative scalar `-42.50` preserved, formula risks (`=1+1`, `+1-2`) neutralized on export (`'=1+1`, `'+1-2`).
6. **Privacy Proof & Audit Ledger:**
   - Open DevTools **Network** -> confirm `0` outbound `Fetch/XHR` requests during scanning/sanitizing/export.
   - Open **Application -> Local Storage** -> confirm `0` persisted keys by default.
   - Click **Activity** (`/app/activity`) -> toggle **Show Config Log** -> demonstrate metadata-only JSON/TXT/CSV export with zero raw PII.

---

## 3. Fast Repeatability Reset & Fallback Flows
- **Reset Between Back-to-Back Judge Evaluations:**
  1. Visit `/app/settings` -> click **Clear Session** (or press `Ctrl+Shift+R` hard reload).
  2. Refer to full reset notes in [`demo/DEMO_RESET_INSTRUCTIONS.md`](../../demo/DEMO_RESET_INSTRUCTIONS.md).
- **Backup If Clipboard / File Dialog Fails:**
  - Raw text backup: click in-app **Sample Text** button.
  - File upload backup: click in-app **Sample .CSV** or **Sample .TXT** buttons inside **Document Processing**.
