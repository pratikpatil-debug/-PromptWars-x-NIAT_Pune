import type { DetectorRunOutput, RawCandidateMatch } from '../../types/detection.ts';
import { hasPrecedingContext } from './contextHelpers.ts';

/**
 * Matches 9-18 digit Indian bank account number candidates ONLY when preceded by
 * explicit bank/account context to avoid flagging arbitrary numbers.
 */
const ACCOUNT_DIGITS_PATTERN = /(?<![0-9A-Za-z+])([0-9]{9,18})(?![0-9A-Za-z])/g;
const ACCOUNT_CONTEXT_PATTERN =
  /(?:\bbank\s*(?:account|acct|a\/c)\b|\b(?:account|acct)\s*(?:no\.?|number|num|#)?\b|\ba\/c\s*(?:no\.?|#)?\b|\b(?:savings|current)\s*account\b|\bbeneficiary\s*(?:account|no\.?)\b)[\s:=-]*$/i;

export function detectBankAccountCandidates(text: string): DetectorRunOutput {
  const accepted: RawCandidateMatch[] = [];
  const rejected: DetectorRunOutput['rejected'] = [];

  ACCOUNT_DIGITS_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = ACCOUNT_DIGITS_PATTERN.exec(text);

  while (match !== null) {
    const matchedValue = match[1] ?? match[0];
    const startIndex = match.index;
    const endIndex = startIndex + matchedValue.length;

    if (hasPrecedingContext(text, startIndex, ACCOUNT_CONTEXT_PATTERN, 44)) {
      accepted.push({
        entityType: 'bank_account',
        entityLabel: 'Bank Account',
        detectorSource: 'advanced',
        startIndex,
        endIndex,
        matchedValue,
        normalizedIdentityKey: matchedValue,
        validationStatus: 'CONTEXTUAL_CANDIDATE',
        confidenceCategory: 'CONTEXT_DEPENDENT',
        contextInformation: `${matchedValue.length}-digit contextual account candidate — manual review recommended`,
      });
    }

    match = ACCOUNT_DIGITS_PATTERN.exec(text);
  }

  return { accepted, rejected };
}
