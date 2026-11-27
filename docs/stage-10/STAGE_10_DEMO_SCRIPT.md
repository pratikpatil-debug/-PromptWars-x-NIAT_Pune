# NULVYRA — Live Hackathon Demo Script (Target: ~4 Minutes 10 Seconds)

**Demo Assets Used:**
- [`demo/demo_raw_text.txt`](../../demo/demo_raw_text.txt) (loaded in clipboard or copied via editor)
- [`demo/demo_customers.csv`](../../demo/demo_customers.csv)
- Fallback in-app controls: **Sample Text**, **Sample .CSV**
- **Browser Setup:** Open Chromium at `http://localhost:4173/` (after running `npm run build && npm run preview -- --port 4173`), with DevTools (`F12`) pre-opened on the **Network** tab (`Fetch/XHR` filter checked) or docked neatly at bottom/second window. Ensure clean slate per [`demo/DEMO_RESET_INSTRUCTIONS.md`](../../demo/DEMO_RESET_INSTRUCTIONS.md).

---

## Segment 1 — Introduction & The Problem (`30 seconds`)
- **On Screen:** Landing Page (`/`) showing headline *"YOUR IDENTITY STAYS YOURS."* and settled illustrative preview.
- **Presenter Action:** Gestures briefly to hero; keep DevTools closed or minimized for 25s, click **Open Workspace** (`/app`) -> **Quick Sanitization** (`/app/sanitize`) at the end of the segment.
- **Spoken Script:**
  > "Every day, engineers and analysts copy support logs, customer notes, or CSV spreadsheets to share with teammates or external tools. Those snippets often carry emails, phone numbers, IP addresses, PAN or Aadhaar numbers, and card digits. Manual redaction is slow and misses duplicates—and uploading sensitive files to an external SaaS scrubber creates a brand-new privacy risk."
- **Judges Understand:** Why sanitizing *before* content leaves the user's machine matters.

## Segment 2 — NULVYRA Introduction (`25 seconds`)
- **On Screen:** Sanitization Workspace (`/app/sanitize`) showing **Detection Preset** (`Preset 1 · Essential PII`), empty **SplitEditor**, and **Browser-Local Design** status badge.
- **Presenter Action:** Keep `Essential PII` selected. Copy/paste contents of `demo/demo_raw_text.txt` into the **ORIGINAL CONTENT** editor (or click **Sample Text** as fallback).
- **Spoken Script:**
  > "That is why we built NULVYRA — *Your Identity Stays Yours.* NULVYRA is a client-side PII detection and sanitization platform built in React and TypeScript with zero backend server and zero external AI calls. Here is a fictional support escalation note containing mixed emails, Indian phone numbers, IPv4 and IPv6 addresses, PAN, Aadhaar, and a test credit card."
- **Expected UI Response:** Editor reflects `526 chars · 13 lines`.

## Segment 3 — Detection & Validation Demonstration (`45 seconds`)
- **On Screen:** Raw Text input panel + **Entity Category Summary** + **Detection & Selective Sanitization** table.
- **Presenter Action:** Click **Scan Text**. Point briefly at the `Rejected (2)` dropdown/pill and highlight chips (`EMAIL`, `PHONE`, `IP`, `PAN`, `AADHAAR`, `CREDIT CARD`).
- **Spoken Script:**
  > "Clicking **Scan Text** runs local pattern and structural validators inside browser memory in just a few milliseconds. Notice two engineering details right away: first, NULVYRA detected **8 occurrences** but grouped the lowercase and uppercase copies of `aarav.patel@example.test` as **1 unique identity**. Second, look at the **Rejected (2)** noise filter—`999.10.1.1` was rejected because `999` fails IPv4 octet validation, and `4111-1111-1111-1112` failed our local Luhn mod-10 card checksum."
- **Judges Understand:** NULVYRA uses deterministic validation (IPv4/IPv6/Luhn) and duplicate grouping rather than naive regex string swaps.
- **Recovery Instruction:** If paste failed or buffer is empty, click **Sample Text** button directly in toolbar and press **Scan Text**.

## Segment 4 — Three Sanitization Modes (`50 seconds`)
- **On Screen:** Mode selector (**Full Mask**, **Partial Mask**, **Consistent Pseudonymization**) + **SANITIZED OUTPUT** panel.
- **Presenter Action:**
  1. Click **Sanitize Text** (default **Full Mask** -> `[REDACTED]`).
  2. Click **Partial Mask** -> click **Sanitize Text** (`a**********@e******.test`, `XXXX-XXXX-XXXX-1111`).
  3. Click **Consistent Pseudonymization** -> click **Sanitize Text** (`EMAIL_01`, `PHONE_01`, `IP_01`, `IP_02`, `CARD_01`).
- **Spoken Script:**
  > "Users can choose how much structure to keep. **Full Mask** replaces every selected entity cleanly with `[REDACTED]` for strict sharing. **Partial Mask** hides sensitive prefixes while retaining bounded suffix hints like the last 4 card digits (`XXXX-XXXX-XXXX-1111`) or email domain structure. And **Consistent Pseudonymization** assigns deterministic in-memory labels—notice both uppercase and lowercase emails map cleanly to `EMAIL_01`, while `IP_01` and `IP_02` remain distinct so debugging relationships survive."
- **Expected UI Response:** Output panel updates instantaneously (`< 5 ms` on demo snippet) showing `8 replaced`.

## Segment 5 — Diff Comparison & CSV Document Processing (`45 seconds`)
- **On Screen:** Scroll smoothly to **Advanced Comparison Diff Viewer**, toggle **Inline Diff**, then scroll up and switch to **Document Processing (.TXT / .CSV)** tab.
- **Presenter Action:**
  1. Show **Side-by-Side** & **Inline Diff** for 10s (`1 / 8`, `Next >`).
  2. Switch to **Document Processing (.TXT / .CSV)** -> select `demo/demo_customers.csv` -> click **Scan Document** -> click **Sanitize Document** -> click **Download Sanitized .CSV**.
- **Spoken Script:**
  > "Before copying anything, the Comparison Diff Viewer anchors every replacement to exact character and line offsets so reviewers verify changes instead of guessing. Switching to Document Processing, let's upload `demo_customers.csv`. NULVYRA parses cells locally with PapaParse, maintains shared pseudonyms like `EMAIL_01` across separate rows and columns, preserves CSV quotes around `"Patel, Aarav"`, leaves negative balance `-42.50` alone, and neutralizes spreadsheet formula cells like `=1+1` and `+1-2` with a leading apostrophe on safe export."
- **Recovery Instruction:** If the OS file dialog is slow, click the built-in **Sample .CSV** button immediately.

## Segment 6 — Privacy Architecture Proof & Activity Audit (`35 seconds`)
- **On Screen:** Navigate via left sidebar to **Activity & Audit History** (`/app/activity`) + display DevTools **Network** & **Application -> Local Storage**.
- **Presenter Action:** Click **Activity** (`/app/activity`), highlight operation `OP-...004` and toggle **Show Config Log**, then glance briefly at DevTools Network (`0` XHR/fetch requests) and `Local Storage` (`0` keys).
- **Spoken Script:**
  > "Finally, how do we verify privacy? In browser DevTools during those scans, sanitization runs, and CSV exports, outbound `Fetch/XHR` activity stays at zero—all processing happened inside tab memory. Under **Activity**, our consolidated audit ledger tracks counts, formats, and configuration metadata so you can export compliance-style JSON, TXT, or CSV summaries containing zero raw PII, zero uploaded filenames, and zero pseudonym lookup tables."
- **Expected UI Response:** Audit panel displays aggregate counts (`CSV`, `pseudonymize`, `Email`, `Phone`, `IP`, `Credit Card`) with `Session Memory Only (Default)`.

## Segment 7 — Conclusion (`20 seconds`)
- **On Screen:** Overview (`/app`) or Sanitization Workspace (`/app/sanitize`) with clean session summary.
- **Presenter Action:** Optional **Settings** -> **Clear Session** glance (or summarize directly).
- **Spoken Script:**
  > "NULVYRA solves accidental data exposure in everyday text and CSV workflows with verifiable browser-local execution, Luhn and format validation, three transparent sanitization modes, and safe formula-guarded exports. Everything stays inside your browser until you decide to download. NULVYRA — *Your Identity Stays Yours.* Thank you."
