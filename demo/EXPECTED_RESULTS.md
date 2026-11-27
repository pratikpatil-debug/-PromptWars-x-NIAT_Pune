# NULVYRA — Expected Demo Results (Verified Directly Against Engine)

> **100% Synthetic Guarantee:** Every value in `demo/` is fictional (`example.test`, RFC 5737 `192.0.2.x`, RFC 3849 `2001:db8::`, synthetic PAN/Aadhaar patterns, and standard Luhn test numbers). Zero real personal data is included.

---

## 1. Raw Text Demo (`demo/demo_raw_text.txt` — Preset 1: Essential PII)

### Detection Summary
- **Total Occurrences Detected:** `8`
- **Unique Entities Identified:** `7` (`aarav.patel@example.test` and `AARAV.PATEL@example.test` grouped as `1` unique normalized identity `1/2` & `2/2`)
- **Rejected False-Positive Candidates (`2`):**
  1. `999.10.1.1` — Rejected (`Invalid IPv4 octet range or leading zero`)
  2. `4111-1111-1111-1112` — Rejected (`Candidate failed Luhn mod-10 checksum validation`)
- **Detected Entities (`8`):**
  - `Email` (`FORMAT_MATCH`): `aarav.patel@example.test` (`1/2`), `AARAV.PATEL@example.test` (`2/2`)
  - `Phone` (`FORMAT_MATCH`): `+91 98765 43210` (`1/1`)
  - `IP` (`FORMAT_MATCH`): `192.0.2.14` (`1/1`), `2001:db8:85a3::8a2e:370:7334` (`1/1`)
  - `PAN` (`FORMAT_MATCH`): `ABCDE1234F` (`1/1`)
  - `Aadhaar` (`FORMAT_MATCH`): `2345 6789 0123` (`1/1`)
  - `Credit Card` (`CHECKSUM_VALID`): `4111-1111-1111-1111` (`1/1`)

### Verified Sanitized Outputs (`demo/demo_raw_text.txt`)

- **Mode 1 — Full Mask (`[REDACTED]`):**
  - Emails, Phone, IPv4, IPv6, PAN, Aadhaar, and Luhn-valid Card all become `[REDACTED]`.
  - Luhn-invalid `4111-1111-1111-1112`, invalid IP `999.10.1.1`, and `TICKET-DEMO-2026` stay untouched.
- **Mode 2 — Partial Mask:**
  - `aarav.patel@example.test` → `a**********@e******.test`
  - `AARAV.PATEL@example.test` → `A**********@e******.test`
  - `+91 98765 43210` → `+XX XXXXX X3210`
  - `192.0.2.14` → `192.XXX.XXX.XXX`
  - `2001:db8:85a3::8a2e:370:7334` → `2001:XXXX:XXXX:XXXX`
  - `ABCDE1234F` → `AB***XXXXF`
  - `2345 6789 0123` → `XXXX XXXX 0123`
  - `4111-1111-1111-1111` → `XXXX-XXXX-XXXX-1111`
- **Mode 3 — Consistent Pseudonymization:**
  - `aarav.patel@example.test` & `AARAV.PATEL@example.test` → both become `EMAIL_01`
  - `+91 98765 43210` → `PHONE_01`
  - `192.0.2.14` → `IP_01`, `2001:db8:85a3::8a2e:370:7334` → `IP_02`
  - `ABCDE1234F` → `PAN_01`
  - `2345 6789 0123` → `AADHAAR_01`
  - `4111-1111-1111-1111` → `CARD_01`

*(Note: Switching to Preset 2 · Advanced India additionally flags `Reporter: Aarav Patel` as a heuristic `Person Name` candidate in `requires_review` status for explicit user confirmation.)*

---

## 2. TXT Document Demo (`demo/demo_incident_note.txt`)
- **Format & Encoding:** `.txt`, `UTF-8`, preserved **`CRLF` (`\r\n`)** line endings across all `10` lines
- **Detections (`Essential PII`):** `6` total occurrences (`5` unique identities: duplicate email `EMAIL_01`, mobile `PHONE_01`, PAN `PAN_01`, IPv4 `IP_01`, Aadhaar `AADHAAR_01`)
- **Multilingual & Emoji Preservation:** `ग्राहक सुरक्षा 🛡️ आधार-प्रारूप` preserved verbatim alongside sanitized `AADHAAR_01`
- **Download Filename:** `demo_incident_note_sanitized.txt`

---

## 3. CSV Document Demo (`demo/demo_customers.csv`)
- **Structure:** `2` data rows, `8` columns (`scanHeadersEnabled: false`)
- **Detections (`Essential PII`):** `8` cell matches across `8` modified cells
- **Cross-Row & Cross-Column Shared Pseudonymization (`Pseudonymize` mode):**
  - `aarav.patel@example.test` / `AARAV.PATEL@example.test` across Row 1 `PrimaryEmail` and Row 2 `PrimaryEmail` & `EscalationEmail` → `EMAIL_01`
  - `secops.lead@example.test` → `EMAIL_02`
  - `+91 98765 43210` & `9876543210` → normalized to `PHONE_01`
  - `192.0.2.14` → `IP_01`; `4111-1111-1111-1111` → `CARD_01`
- **CSV Structure & Stage 9 Formula-Injection Protection:**
  - Quoted comma `"Patel, Aarav"` stays preserved verbatim (`"Patel, Aarav"`).
  - Ordinary negative scalar `-42.50` remains untouched (`-42.50`).
  - Dangerous spreadsheet formula prefixes are neutralized on export: `=1+1` → `'=1+1` and arithmetic `+1-2` → `'+1-2`.
- **Download Filename:** `demo_customers_sanitized.csv`
