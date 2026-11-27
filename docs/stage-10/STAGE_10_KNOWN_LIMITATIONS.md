# NULVYRA — Known Technical Limitations & Honest Boundaries

All constraints documented below reflect verified implementation facts rather than idealized marketing claims.

---

## 1. Input Format & Media Scope
- **Supported Input Only:** Freeform plaintext, `.txt` documents (`UTF-8`, `UTF-8 BOM`, `UTF-16 LE`, `UTF-16 BE`), and delimited text `.csv` / `.tsv` data.
- **Intentionally Unsupported Today:** `.pdf`, `.docx`, `.xlsx`, `.pptx`, images (OCR), and audio/video files are rejected upfront via MIME and magic-byte header inspection (`%PDF-`, ZIP/OOXML, PNG, JPEG, GIF).

## 2. Detection Accuracy & Linguistic Constraints
- **Pattern & Heuristic Engine:** Detection relies on deterministic rules, structural validators (Luhn mod-10, IPv4/IPv6 bounds, calendar validation), and surrounding context windows—not machine-learning NLP models.
- **False Positives & False Negatives:**
  - Contextual/heuristic categories in **Preset 2 · Advanced India** (especially `Address`, `Person Name`, `Bank Account`, `Passport`, `PIN Code`) can still produce false candidates on similarly structured reference codes or miss unlabelled values in unstructured prose.
  - Uncertain matches are routed to `requires_review` rather than silently redacted automatically.
- **No External Verification APIs:** PAN, Aadhaar, IFSC, Passport, Driving Licence, and Vehicle Registration validators confirm formatting rules only; NULVYRA never queries external government or banking APIs.

## 3. Resource, Browser & Security Constraints
- **Client Memory Ceilings:** File processing enforces browser-safety limits (`2 MB` for `.txt`, `5 MB` and `150,000` cells for `.csv`) and detailed character-level diff computation is bounded at `180,000` characters / `4,500` lines to prevent tab freezes.
- **Spreadsheet Formula Guard Scope:** Safe CSV export neutralizes dangerous formula prefixes (`=`, `@`, arithmetic `+`/`-`, control/Unicode-padded prefixes) with a leading apostrophe (`'`). Viewer behavior across every desktop spreadsheet program cannot be guaranteed uniformly.
- **Endpoint Trust Boundary:** Client-side browser isolation protects against remote transmission (`0` outbound `fetch`/`XHR` calls), but cannot defend against a compromised local OS, malicious browser extensions, or clipboard sniffers.
- **Regulatory Position:** NULVYRA is a practical browser sanitization utility—not a legally certified HIPAA, GDPR, PCI-DSS, or DPDP compliance suite without formal organizational controls.

## 4. Verification Environment Scope
- Live automated browser checks executed in headless Chromium via CDP (`chrome-win64` v1243); Firefox and WebKit Playwright binaries present in local cache were not driven separately (`playwright` npm package is not installed in `package.json`).
- Automated voiceover screen-reader sweeps (NVDA/JAWS) were not run in this CLI environment; ARIA semantics, contrast ratios, and keyboard focus navigation were verified in Chromium and DOM checks.
