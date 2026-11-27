/**
 * High-resolution monotonic timestamp helper with safe fallback across Node and browser runtimes.
 */
export function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}
