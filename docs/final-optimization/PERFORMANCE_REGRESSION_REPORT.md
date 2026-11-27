# Performance Regression Report — NULVYRA

## 1. Production Bundle Comparison (`tsc -b && vite build`)

| Bundle Artifact / Metric | Baseline (`37a6271`) | Post-Optimization | Delta |
| --- | ---: | ---: | --- |
| Vite Build Time | `923ms` | `779ms` | `-144ms` |
| Modules Transformed | `2350` | `2362` | `+12` modular helpers/views |
| `dist/index.html` | `1.20 kB` (`0.56 kB` gzip) | `1.20 kB` (`0.56 kB` gzip) | `0.00 kB` |
| `dist/assets/index-*.css` | `61.00 kB` (`11.29 kB` gzip) | `61.00 kB` (`11.29 kB` gzip) | `0.00 kB` |
| Main Entry JS (`index-*.js`) | `400.25 kB` (`120.09 kB` gzip) | `400.26 kB` (`120.08 kB` gzip) | `-0.01 kB` gzip |
| `SanitizationPage` Lazy Chunk | `233.99 kB` (`52.50 kB` gzip) | `234.22 kB` (`52.60 kB` gzip) | `+0.10 kB` gzip |
| `DashboardPage` Lazy Chunk | `19.00 kB` (`4.66 kB` gzip) | `18.93 kB` (`4.63 kB` gzip) | `-0.03 kB` gzip |
| `ActivityPage` Lazy Chunk | `36.09 kB` (`9.48 kB` gzip) | `36.06 kB` (`9.48 kB` gzip) | `0.00 kB` gzip |
| `SettingsPage` Lazy Chunk | `9.85 kB` (`3.17 kB` gzip) | `9.85 kB` (`3.17 kB` gzip) | `0.00 kB` gzip |

## 2. Runtime & Memory Efficiency Improvements

1. **Stabilized Audit Dispatching (`useAuditSessionState.ts` + `auditSessionReducer.ts`):**
   - Migrating audit state mutations from callback closures reading `unifiedOperations` / `unifiedAuditEvents` to a pure `useReducer` (`dispatch` is referentially constant across renders) eliminates unnecessary `DashboardUIContext` provider value invalidations during background scans and UI updates.
2. **Stabilized Sidebar Toggle Callback (`DashboardUIProvider.tsx`):**
   - Moved `toggleSidebar` out of inline object creation inside `value` `useMemo` into a dedicated `useCallback`.
3. **Preserved Algorithmic Scaling (`textDiffEngine.ts` & `detectPii.ts`):**
   - Preserved bounded Myers LCS (`MAX_LCS_TOKENS = 280`), grapheme-safe slicing, and cooperative large-input chunking (`Stage 9 — Suite 3`: 100k multi-line diff verified under ~330–455 ms in Node test runs).
