# NULVYRA — Hackathon Presentation Deck (8-Slide Companion Source)

**Primary Editable Deck:** [`NULVYRA_HACKATHON_PRESENTATION.pptx`](./NULVYRA_HACKATHON_PRESENTATION.pptx)  
**Theme:** Industrial Ember (`#0B0908` Canvas, `#171310` Surface, `#201A16` Elevated, `#382D27` Border, `#B85F3D` / `#D17B55` Copper, `#F2ECE7` / `#B9AAA0` Text, `#5F8266` / `#8CB394` Success)  
**Visual Grounding:** Uses only authentic NULVYRA UI captures and architecture diagrams rendered from real repository modules and synthetic `demo/` fixtures.

---

## Slide 1 — NULVYRA
- **Headline:** `NULVYRA`
- **Tagline:** `YOUR IDENTITY STAYS YOURS.`
- **Subtitle:** Privacy-First, Browser-Side PII Detection & Data Sanitization Platform
- **Key Message:** Identify sensitive identifiers, choose reversible or irreversible sanitization, inspect line-accurate diffs, and export safer text or CSV files without transmitting sensitive content to a backend.
- **Visual:** Real Landing Hero screenshot ([`landing_hero.png`](./assets/landing_hero.png)).

## Slide 2 — The Problem
- **Card 1 — Everyday Exposure:** Support logs, issue reports, datasets, and spreadsheets frequently contain emails, phone numbers, IP addresses, PAN/Aadhaar patterns, and card candidates alongside normal text.
- **Card 2 — Manual Redaction Fails:** Manual blacking-out or ad-hoc find-and-replace misses case variations (`aarav.patel@example.test` vs. `AARAV.PATEL@example.test`), alters punctuation, or overlooks spreadsheet formula cells (`=1+1`, `+1-2`).
- **Card 3 — The Privacy Paradox:** Pasting sensitive notes into external SaaS scrubbers or third-party AI APIs transmits raw personal data outside the user's machine just to clean it.

## Slide 3 — Our Solution
- **Pipeline Banner:** `01. Detect` → `02. Classify` → `03. Sanitize` → `04. Compare` → `05. Export`
- **Supporting Pillars:**
  1. **Deterministic & Transparent:** Displays explicit confidence/validation badges (`CHECKSUM_VALID`, `FORMAT_MATCH`, `CONTEXTUAL_CANDIDATE`, `HEURISTIC_CANDIDATE`) and exact source offsets.
  2. **Human-in-the-Loop Control:** Select/exclude matches per occurrence or category, add manual selections or custom terms, and require explicit review on uncertain heuristic candidates.
  3. **Browser-Local Boundary:** Zero server upload, responsive down to `320px`, keyboard-accessible (`radiogroup`, `aria-pressed`, `focus-visible`), and WCAG 2.2 AA readable contrast.

## Slide 4 — Core Implemented Capabilities
- **Essential PII Preset (6 Mandatory Detectors):** Email, Indian Mobile Phone, IPv4/IPv6, PAN, Aadhaar-format, and Credit Card (validated locally using Luhn mod-10).
- **Advanced India Preset (10 Opt-In Contextual/Heuristic Modules):** UPI ID, IFSC, Bank Account, Indian Passport, Driving Licence, Vehicle Registration, PIN Code, Calendar-Validated Date of Birth, Address, and Person Name.
- **3 Sanitization Modes:**
  - `Full Mask` (`[REDACTED]` or validated custom token)
  - `Partial Mask` (bounded suffix/domain preservation with safety caps)
  - `Consistent Pseudonymization` (`EMAIL_01`, `PHONE_01`, `CARD_01` shared across duplicate occurrences and CSV cells)
- **Document Processing:** UTF-8/UTF-16 decoding, CRLF line-ending preservation on `.txt`, column-level selection on `.csv`, and leading-apostrophe formula-injection neutralization.
- **Visual:** Real Sanitization Workspace screenshot ([`workspace_detection_diff.png`](./assets/workspace_detection_diff.png)).

## Slide 5 — How It Works (Architecture)
- **Boundary Diagram:** [`architecture_diagram.png`](./assets/architecture_diagram.png) (editable SVG: [`nulvyra_architecture.svg`](./assets/nulvyra_architecture.svg)).
- **Pipeline Flow:** `User Input` → `fileValidator / txtProcessor / csvParser` → `detectPii` + validators → `sanitizationEngine` + in-memory `placeholderRegistry` → `textDiffEngine / csvDiffEngine` → explicit Blob download (`triggerBrowserFileDownload`, URL auto-revoked) + metadata-only `auditReportGenerator`.
- **Absent Layers (Confirmed):** No backend API, no external database, no external AI APIs, no telemetry SDKs.

## Slide 6 — Privacy by Design & Verification Evidence
- **Architectural Design:**
  - Ephemeral React memory default (`DashboardUIProvider`); drafts and file buffers clear on `Clear Session` or reload.
  - Operation-scoped pseudonym registry never written to audit exports or browser storage.
  - `auditRetentionStore.ts` refuses persistence unless explicitly opted in and blocks `FORBIDDEN_AUDIT_KEYS` (`rawText`, `matchedValue`, `placeholderMap`, `pseudonymMap`, etc.).
- **Stage 9 Tested Evidence:**
  - Chromium CDP network trace: **`0` external network requests** across Landing, Sanitization, TXT/CSV processing, Diff, and Activity workflows.
  - Default storage state: **`localStorage.length === 0`**; `sessionStorage` stores only React Router scroll state.
  - Security checks: `0` npm vulnerabilities (`npm audit`), `window.__xssFired === 0` under injected XSS payloads, CSV guard blocks `+1-2` and `\u00A0=1+1`, binary magic headers rejected, `63 / 63` automated tests pass, `100k` comparison diff optimized from `2,695.81 ms` to `194.81 ms`.

## Slide 7 — Live Product Demonstration
- **Dual Screenshots:** Side-by-side Diff Viewer ([`workspace_comparison_diff.png`](./assets/workspace_comparison_diff.png)) + CSV Processing ([`document_csv_sanitization.png`](./assets/document_csv_sanitization.png)).
- **Live Walkthrough Sequence:** Paste `demo/demo_raw_text.txt` → inspect `8` detections (`2` noise rejections) → toggle Full / Partial / Pseudonymize & Side-by-Side Diff → upload `demo/demo_customers.csv` → export neutralized `.csv` + metadata-only Activity Ledger → show `0` network calls.

## Slide 8 — Impact, Honest Scope & Closing
- **Practical Impact:** Helps engineers, analysts, and teams scrub drafts, logs, and CSV exports in-browser before sharing externally.
- **Honest Technical Limitations:** Plaintext / `.txt` / `.csv` only (no PDF/DOCX/XLSX/OCR); regex & heuristic rules can still produce false positives/negatives; heuristic detections require user confirmation; browser memory bounds (`2 MB` TXT, `5 MB` / `150k` CSV cells); not certified for statutory compliance regimes without dedicated validation.
- **Future Opportunities:** Background Web Worker parsing for multi-megabyte files, optional local ONNX/WebGPU entity models, and client-side PDF text extraction.
- **Closing:** `NULVYRA — YOUR IDENTITY STAYS YOURS.`
