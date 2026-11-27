/**
 * Extracts ASCII digit characters from a formatted card candidate string.
 */
export function extractDigits(rawValue: string): string {
  let digits = '';
  for (let i = 0; i < rawValue.length; i += 1) {
    const code = rawValue.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      digits += rawValue[i] ?? '';
    }
  }
  return digits;
}

/**
 * Applies the Luhn mod-10 checksum algorithm on a normalized digit sequence.
 * A valid Luhn checksum verifies structural digit integrity only — never
 * that a payment card is active, issued, or usable.
 */
export function validateLuhn(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    const digit = digits.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) {
      return false;
    }

    let value = digit;
    if (shouldDouble) {
      value *= 2;
      if (value > 9) {
        value -= 9;
      }
    }

    sum += value;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}
