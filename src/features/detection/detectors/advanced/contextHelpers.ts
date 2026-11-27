export const INDIAN_STATE_CODES = new Set([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN',
  'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LA', 'LD',
  'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY',
  'RJ', 'SK', 'TN', 'TR', 'TS', 'UK', 'UP', 'WB',
]);

/**
 * Checks whether a contextual keyword pattern matches in the preceding or immediate
 * surrounding character window without copying large slices.
 */
export function hasPrecedingContext(
  text: string,
  startIndex: number,
  pattern: RegExp,
  windowChars = 48,
): boolean {
  const from = Math.max(0, startIndex - windowChars);
  const windowSlice = text.slice(from, startIndex);
  return pattern.test(windowSlice);
}

export function hasSurroundingContext(
  text: string,
  startIndex: number,
  endIndex: number,
  pattern: RegExp,
  beforeChars = 40,
  afterChars = 28,
): boolean {
  const from = Math.max(0, startIndex - beforeChars);
  const to = Math.min(text.length, endIndex + afterChars);
  const before = text.slice(from, startIndex);
  const after = text.slice(endIndex, to);
  return pattern.test(`${before} ${after}`);
}
