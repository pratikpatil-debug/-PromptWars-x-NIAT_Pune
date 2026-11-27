export const DEFAULT_FULL_MASK_TOKEN = '[REDACTED]';

export interface FullMaskValidationResult {
  valid: boolean;
  token: string;
  error?: string;
}

const UNSAFE_TOKEN_CHARS = /[<>&\r\n\t\0]/;

/**
 * Validates custom Full Mask replacement tokens against empty values,
 * unsafe HTML/markup delimiters, and control characters.
 */
export function validateFullMaskToken(rawToken: string): FullMaskValidationResult {
  const trimmed = rawToken.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      token: DEFAULT_FULL_MASK_TOKEN,
      error: 'Full Mask token cannot be empty.',
    };
  }

  if (trimmed.length > 48) {
    return {
      valid: false,
      token: DEFAULT_FULL_MASK_TOKEN,
      error: 'Full Mask token must be 48 characters or fewer.',
    };
  }

  if (UNSAFE_TOKEN_CHARS.test(trimmed)) {
    return {
      valid: false,
      token: DEFAULT_FULL_MASK_TOKEN,
      error: 'Full Mask token cannot contain angle brackets, ampersands, or control characters.',
    };
  }

  return { valid: true, token: trimmed };
}

export function applyFullMask(validatedToken: string): string {
  return validatedToken;
}
