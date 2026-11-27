# NULVYRA

**Your Identity Stays Yours.**

NULVYRA is a privacy-first, client-side web platform designed to detect, classify, mask, and pseudonymize Personally Identifiable Information (PII) in freeform text, `.txt` documents, and `.csv` tables directly inside the user's browser—with zero backend uploads.

![NULVYRA Landing Hero](./docs/stage-10/assets/landing_hero.png)

---

## Problem Statement

Sensitive personal identifiers—emails, phone numbers, IP addresses, PAN and Aadhaar numbers, or payment card candidates—routinely appear inside customer support notes, bug logs, documentation drafts, and spreadsheet exports. Scrubbing this data manually is slow, error-prone, and often misses duplicates or dangerous CSV spreadsheet formulas. Conversely, pasting raw text into remote online scrubbers or third-party AI APIs forces users to transmit confidential information outside their device before it is sanitized.

## Solution

NULVYRA keeps detection, validation, transformation, comparison, and file export inside the local browser tab:
1. **Detect & Validate Locally:** Runs deterministic rules plus local structural checks (Luhn mod-10 for credit cards, IPv4 octet/IPv6 syntax bounds, calendar date validation, and duplicate identity grouping).
2. **Choose Transparent Sanitization:** Supports **Full Mask**, **Partial Mask**, and **Consistent Pseudonymization**, alongside per-match selection, manual range redaction, literal custom terms, and undo/redo.
3. **Compare Side-by-Side Before Export:** Highlights exact original vs. sanitized replacements at entity, word, grapheme-safe character, line, and CSV cell level before copy or download.
4. **Stay Privacy-Preserving:** Operates without external APIs or databases and isolates operational metadata from user payloads.

---

## Core Feature Overview

- **Mandatory Detection Preset (`Essential PII`):**
  - Email addresses (case-normalized duplicate grouping)
  - Indian mobile phone formats (`+91`, `0` prefix, spaces, hyphens)
  - IPv4 (`0–255` strict bounds) and IPv6 (full, compressed, IPv4-mapped)
  - Indian PAN format (`5A-4N-1A`)
  - 12-digit Aadhaar-format numbers (`2–9` leading digit enforcement)
  - Credit card candidates verified locally with Luhn mod-10 checksum & overlap prioritization
- **Opt-In Contextual & Heuristic Preset (`Advanced India`):**
  - UPI ID, IFSC, Bank Account, Indian Passport, Driving Licence, Vehicle Registration, PIN Code, Calendar-Validated Date of Birth, Address, and Person Name (uncertain heuristic candidates route to `requires_review` for explicit user approval)
- **Sanitization Modes:**
  - `Full Mask` (`[REDACTED]` or validated custom token)
  - `Partial Mask` (bounded suffix/domain policies with exposure guardrails)
  - `Consistent Pseudonymization` (deterministic session-scoped labels such as `EMAIL_01`, shared across raw duplicates and CSV rows/columns)
- **Document & CSV Safeguards:**
  - UTF-8, UTF-8 BOM, UTF-16 LE, and UTF-16 BE decoding, magic-byte binary rejection (`%PDF-`, ZIP/OOXML, PNG/JPEG/GIF), and null-byte stream guard
  - CRLF/LF line-ending preservation for `.txt` downloads
  - PapaParse CSV parsing, delimiter auto-detection (`,`, `;`, `\t`, `|`), column toggling, optional header scan, malformed-row preservation, and leading-apostrophe (`'`) CSV formula-injection neutralization
- **Audit & Operations Ledger (`/app/activity`):**
  - Consolidated session table and deterministic processing configuration log (`Not an AI Log`)
  - Exportable JSON, TXT, and CSV processing summaries containing counts and settings metadata only

---

## Actual Technology Stack

| Layer | Verified Technology |
| :--- | :--- |
| **UI & Routing** | React `19.3.1`, React DOM `19.3.1`, React Router `8.5.3` (lazy route code-splitting) |
| **Language** | TypeScript `^6.0.3` (strict `tsc -b`) |
| **Build & Styling** | Vite `^8.4.0`, Tailwind CSS `^4.3.5` + Industrial Ember CSS custom properties |
| **CSV & Icons** | PapaParse `^5.7.1`, Lucide React `^1.81.0` |
| **Testing & Linting** | Node.js built-in test runner (`node --test`), ESLint `^10.15.0`, `typescript-eslint` `^8.74.0` |
| **Backend / Cloud** | **None** (100% static client-side SPA) |

---

## Architecture & Privacy Model

NULVYRA has **no backend server, no database, and no external AI or analytics integrations**.

![NULVYRA Architecture Diagram](./docs/stage-10/assets/architecture_diagram.png)

- **Browser-Local Processing:** Detection, sanitization, diff generation, and TXT/CSV export run inside isolated client modules under [`src/features/`](./src/features).
- **Ephemeral Memory Default:** Raw input, uploaded document content, entity offsets, and pseudonym maps stay strictly in React memory (`DashboardUIProvider`) and wipe cleanly on **Clear Session** or reload.
- **No Raw Persistence:** `localStorage` remains empty (`0` keys) unless a user explicitly opts in to metadata-only audit history retention in `/app/activity`. Even when enabled, `containsForbiddenAuditFields()` blocks `rawText`, `matchedValue`, `placeholderMap`, `pseudonymMap`, `reverseMapping`, `fileName`, and related fields. (`sessionStorage` stores only React Router scroll restoration position.)
- **Safe Downloads & Recommended Production CSP:** Exported TXT/CSV files download via temporary in-memory `Blob` object URLs revoked automatically after initiation. For static web deployment, configure strict CSP headers such as:
  ```text
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
  ```

Further technical details: [Stage 10 Architecture Specification](./docs/stage-10/STAGE_10_ARCHITECTURE.md)

---

## Installation, Development & Build Instructions

> Verified on **Node.js `v26.13.0`** and **npm `11.20.0`**.

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Typecheck, lint, and run all automated test suites
npm run typecheck
npm run lint
npm test

# 4. Build optimized production bundle (dist/)
npm run build

# 5. Preview the production bundle locally (http://localhost:4173)
npm run preview -- --port 4173 --strictPort
```

---

## Supported Input Formats & Usage Guide

| Input Channel | Limits & Encodings | Key Features |
| :--- | :--- | :--- |
| **Raw Text Editor** (`/app/sanitize`) | Up to interactive editor & `180,000`-char detailed diff safeguards | Live highlights, manual redaction spans, literal custom terms, undo/redo, clipboard copy |
| **`.txt` Documents** | Up to `2 MB` · `UTF-8`, `UTF-8 BOM`, `UTF-16 LE`, `UTF-16 BE` | Preserves CRLF/LF line endings, encoding detection, line-aligned chunk scanning, integrity verification |
| **`.csv` / `.tsv` Datasets** | Up to `5 MB` / `150,000` cells · RFC-4180 quoting & delimiters (`,`, `;`, `\t`, `|`) | Column filtering, cross-row/column shared pseudonyms, arithmetic & formula neutralization (`Safe Export`) |

### Quick Usage Flow
1. Open the app (`/`) and click **Open Workspace** (`/app`) -> **Quick Sanitization** (`/app/sanitize`).
2. Paste raw text (or click **Sample Text**) or switch to **Document Processing (.TXT / .CSV)** to upload a supported file.
3. Click **Scan Text** (or **Scan Document**), review detected entities, optionally approve heuristic `requires_review` items, pick **Full Mask**, **Partial Mask**, or **Consistent Pseudonymization**, and run **Sanitize**.
4. Inspect the **Advanced Comparison Diff Viewer** (`Side-by-Side`, `Inline Diff`, `Word`/`Char`/`Line`, or CSV Cell Diff) before copying or exporting.
5. Check **Activity & History** (`/app/activity`) to download metadata-only JSON/TXT/CSV audit reports, or use **Settings** (`/app/settings`) -> **Clear Session** to wipe session memory.

---

## Application Screenshots (100% Synthetic Demo Data)

| Sanitization Workspace & Pseudonymization | Side-by-Side Diff & Entity Summary |
| :---: | :---: |
| ![Workspace Detection](./docs/stage-10/assets/workspace_detection_diff.png) | ![Comparison Diff Viewer](./docs/stage-10/assets/workspace_comparison_diff.png) |

| CSV Document Inspection & Formula Protection | Metadata-Only Consolidated Audit Ledger |
| :---: | :---: |
| ![CSV Processing](./docs/stage-10/assets/document_csv_sanitization.png) | ![Activity Audit Dashboard](./docs/stage-10/assets/activity_audit_dashboard.png) |

---

## Live Hackathon Demo Package

All hackathon presentation and demo materials are included with 100% synthetic data:
- **Synthetic Demo Fixtures:** [`demo/`](./demo) (`demo_raw_text.txt`, `demo_incident_note.txt`, `demo_customers.csv`, `EXPECTED_RESULTS.md`, `DEMO_RESET_INSTRUCTIONS.md`)
- **3–5 Minute Demo Script:** [`docs/stage-10/STAGE_10_DEMO_SCRIPT.md`](./docs/stage-10/STAGE_10_DEMO_SCRIPT.md)
- **Repeatable Demo Runbook:** [`docs/stage-10/STAGE_10_DEMO_RUNBOOK.md`](./docs/stage-10/STAGE_10_DEMO_RUNBOOK.md)
- **Project Pitch & Editable Slide Deck:** [`docs/stage-10/STAGE_10_PROJECT_PITCH.md`](./docs/stage-10/STAGE_10_PROJECT_PITCH.md) & [`docs/stage-10/NULVYRA_HACKATHON_PRESENTATION.pptx`](./docs/stage-10/NULVYRA_HACKATHON_PRESENTATION.pptx)
- **Project Handover & Submission Checklist:** [`docs/stage-10/STAGE_10_FINAL_HANDOVER.md`](./docs/stage-10/STAGE_10_FINAL_HANDOVER.md) & [`docs/stage-10/STAGE_10_SUBMISSION_CHECKLIST.md`](./docs/stage-10/STAGE_10_SUBMISSION_CHECKLIST.md)

---

## Known Limitations

- **Supported Formats:** Handles plaintext, `.txt`, and `.csv` only (no PDF, DOCX, XLSX, or image OCR parsing).
- **Detection Nature:** Pattern- and heuristic-based detection can produce false positives or miss unlabelled values in unstructured text; candidate matches require user confirmation.
- **No External Verification:** Identifier format and Luhn checksum validators confirm structural rules locally and never contact bank, telecom, or government APIs.
- **Environmental Bounds:** Browser tab memory limits (`2 MB` TXT, `5 MB` / `150k` CSV cells) apply, and client-side processing cannot defend against malicious browser extensions or compromised local endpoints. See [`docs/stage-10/STAGE_10_KNOWN_LIMITATIONS.md`](./docs/stage-10/STAGE_10_KNOWN_LIMITATIONS.md) for the complete list.

---

## Acknowledgements

Built with open-source libraries including React, React Router, TypeScript, Vite, Tailwind CSS, PapaParse, and Lucide Icons.
