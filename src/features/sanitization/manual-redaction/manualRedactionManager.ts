import type { CustomTermRule, ManualRedactionSelection } from '../types/redaction.ts';

function escapeLiteralForRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface ManualSelectionResult {
  selection: ManualRedactionSelection | null;
  error?: string;
}

/**
 * Creates a validated manual redaction span from explicit UTF-16 editor selection offsets.
 */
export function createManualSelectionFromRange(
  sourceText: string,
  startIndex: number,
  endIndex: number,
  existingCount: number,
  label: string = 'Manual Selection',
): ManualSelectionResult {
  if (
    !Number.isInteger(startIndex) ||
    !Number.isInteger(endIndex) ||
    startIndex < 0 ||
    endIndex > sourceText.length ||
    startIndex >= endIndex
  ) {
    return {
      selection: null,
      error: 'Select a valid non-empty range inside Original Content before redacting.',
    };
  }

  const matchedValue = sourceText.slice(startIndex, endIndex);
  if (matchedValue.trim().length === 0) {
    return {
      selection: null,
      error: 'Selected text cannot consist only of whitespace.',
    };
  }

  return {
    selection: {
      id: `man-sel-${String(existingCount + 1).padStart(3, '0')}-${startIndex}`,
      startIndex,
      endIndex,
      matchedValue,
      label,
      source: 'selection',
    },
  };
}

/**
 * Resolves literal custom sensitive terms safely without allowing arbitrary
 * user-supplied regular expressions.
 */
export function findCustomTermSelections(
  sourceText: string,
  customTerms: ReadonlyArray<CustomTermRule>,
): ManualRedactionSelection[] {
  if (sourceText.length === 0 || customTerms.length === 0) {
    return [];
  }

  const matches: ManualRedactionSelection[] = [];
  let counter = 1;

  for (const rule of customTerms) {
    const cleanTerm = rule.term.trim();
    if (cleanTerm.length === 0) {
      continue;
    }

    const escaped = escapeLiteralForRegExp(cleanTerm);
    const patternSource = rule.wholeWord ? `(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])` : escaped;
    const flags = rule.caseSensitive ? 'g' : 'gi';
    const regex = new RegExp(patternSource, flags);

    let match: RegExpExecArray | null = regex.exec(sourceText);
    while (match !== null) {
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;
      matches.push({
        id: `man-term-${rule.id}-${String(counter).padStart(3, '0')}`,
        startIndex,
        endIndex,
        matchedValue: match[0],
        label: `Custom Term (${cleanTerm})`,
        source: 'custom_term',
      });
      counter += 1;
      match = regex.exec(sourceText);
    }
  }

  matches.sort((a, b) => a.startIndex - b.startIndex || b.endIndex - a.endIndex);

  // Deduplicate overlapping custom term matches deterministically (keep earlier/longer)
  const resolved: ManualRedactionSelection[] = [];
  for (const candidate of matches) {
    const overlapsExisting = resolved.some(
      (existing) => candidate.startIndex < existing.endIndex && existing.startIndex < candidate.endIndex,
    );
    if (!overlapsExisting) {
      resolved.push(candidate);
    }
  }

  return resolved;
}
