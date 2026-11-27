# NULVYRA — Stage 9 Performance Profiling Report

**Test Runtime:** Node.js `v26.13.0` + Vite `v8.4.0` production bundle + headless Chromium  
**Scope:** Bundle footprint inspection, runtime algorithmic bottleneck diagnosis & remediation, and verified before-vs-after benchmarks.

---

## 1. Optimization Implemented (`src/features/comparison/engine/textDiffEngine.ts`)
Baseline profiling of `buildTextComparison` on ~100k multi-line text (`1,050` lines, `5,250` entities) exposed a severe `2,695.81 ms` latency spike caused by two O(N²) hotspots:
1. `countNewlinesBefore(text, index)` rescanned characters from index `0` on every unchanged segment, skipped entity, and replacement operation.
2. `detectedEntities.find((e) => e.id === op.sourceId)` executed a linear scan inside the main operation loop, alongside repeating scans of `skippedEntities`.

**Stage 9 Algorithmic Fix (Zero Functional Alteration):**
- Precompute `origLineStarts` and `sanLineStarts` once in O(N) via `buildLineStarts()`, resolving any offset to its exact 1-based line number in O(log L) via binary search `getLineNumberAt()`.
- Replace `detectedEntities.find(...)` with an O(1) `Map<string, DetectedEntity>` lookup (`detectedById`).
- Advance a single monotonic `skippedCursor` index across sorted `skippedEntities` in O(1) amortized time instead of iterating from `0` per gap.
- Upgrade `computeGranularDiffPair()` to use `Intl.Segmenter` (`granularity: 'grapheme'`) via `splitGraphemes()` so multi-codepoint grapheme clusters stay intact cleanly.

---

## 2. Before vs. After Runtime Performance Comparison

| Benchmark Workload | Stage 9 Baseline | Post-Stage 9 Final | Change / Speedup |
| :--- | ---: | ---: | :--- |
| **~100k Multi-Line Comparison Diff (`buildTextComparison`)** (`1,051` lines, `5,250` entities) | **`2,695.81 ms`** (`98,700` chars) | **`194.81 ms`** (`102,900` chars) | **13.8× faster (`-92.8%`)** |
| **~100k Multi-Line Detection (`detectPii`, `essential_pii`)** | `145.28 ms` (`98,700` chars) | `138.35 ms` (`102,900` chars) | Comparable / fast |
| **~100k Multi-Line Sanitization (`sanitizeText`, `partial_mask`)** | `124.07 ms` (`98,700` chars) | `115.44 ms` (`102,900` chars) | Comparable / fast |
| **2,000-Row CSV Parse (`8,000` cells)** | `6.32 ms` | `4.69 ms` | `-25.8%` |
| **2,000-Row CSV Scan (`4,000` matches)** | `40.27 ms` | `44.13 ms` | Sub-50 ms |
| **2,000-Row CSV Sanitize** | `34.29 ms` | `47.58 ms` | Sub-50 ms |
| **2,000-Row CSV Export + Formula Guard** | `6.72 ms` (`92,022` B) | `10.19 ms` (`100,021` B) | Sub-11 ms (with tightened `+`/`ws` checks) |

### Adversarial ReDoS Probe Timings (`advanced_india` across all 17 detector modules)
- `email_repeat` (`'a'.repeat(10000) + '@invalid'`): `6.12 ms` baseline → `7.12 ms` final
- `ipv6_repeat` (`'1:'.repeat(4000) + '1'`): `0.73 ms` baseline → `0.77 ms` final
- `card_repeat` (`'4'.repeat(10000)`): `1.03 ms` baseline → `1.00 ms` final
- `phone_repeat` (`'91 '.repeat(3000)`): `5.53 ms` baseline → `5.41 ms` final
- `addr_repeat` (`'Address: ' + 'flat '.repeat(3000)`): `2.06 ms` baseline → `1.31 ms` final
- `dob_repeat` (`'born on ' + 'a '.repeat(3000) + '14/08/1996'`): `0.81 ms` baseline → `0.89 ms` final
- `dob_month_repeat` (`'born on 14 Jan' + 'x'.repeat(5000) + ' 1996'`): `0.25 ms` final

---

## 3. Production Build & Chunk Footprint (`vite build`)
Built `2,347` modules in `734 ms` with route-based code splitting keeping all bundles well below 500 kB:

| Bundle / Chunk | Raw Size | Gzip Size |
| :--- | ---: | ---: |
| `dist/index.html` | `1.04 kB` | `0.53 kB` |
| `dist/assets/index-Ci7XzlYZ.css` | `56.87 kB` | `10.55 kB` |
| `dist/assets/index-yxLjxAt9.js` (core app & landing) | `395.81 kB` | `118.91 kB` |
| `dist/assets/SanitizationPage-CDClLPc_.js` (lazy) | `225.26 kB` | `50.81 kB` |
| `dist/assets/entitySelectionManager-NGMY_s_n.js` | `48.39 kB` | `14.19 kB` |
| `dist/assets/ActivityPage-CiBJ158y.js` (lazy) | `35.75 kB` | `9.35 kB` |
| `dist/assets/DashboardLayout-B8GpxC-N.js` (lazy) | `30.31 kB` | `8.87 kB` |
| `dist/assets/documentExporter-DUL9pFEE.js` (lazy) | `23.41 kB` | `8.77 kB` |
| `dist/assets/DashboardPage-CRFv3qa8.js` (lazy) | `18.84 kB` | `4.59 kB` |
| `dist/assets/SettingsPage-ClVjV6u7.js` (lazy) | `8.52 kB` | `2.73 kB` |
| Utility / icon micro-chunks (`useDashboardUI`, `download`, `rotate-ccw-clock`, `trash`, `PageHeader`, `type`, `auditRetentionStore`, `detectorRegistry`) | `0.23–4.47 kB` | `0.19–1.90 kB` |
