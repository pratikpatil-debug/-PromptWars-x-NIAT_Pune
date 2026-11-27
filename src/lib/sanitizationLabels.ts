import type { CSSProperties } from 'react';
import type { BadgeTone } from '../components/ui/Badge.tsx';
import type { DetectionValidationStatus } from '../features/detection/types/detection.ts';
import type {
  EntitySelectionState,
  SanitizationMode,
} from '../features/sanitization/types/redaction.ts';

export const SANITIZATION_MODE_LABELS: Readonly<Record<SanitizationMode, string>> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
};

export const SANITIZATION_MODE_SHORT_LABELS: Readonly<Record<SanitizationMode, string>> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Pseudonymize',
};

export function getValidationBadgeTone(status: DetectionValidationStatus): BadgeTone {
  switch (status) {
    case 'CHECKSUM_VALID':
      return 'success';
    case 'FORMAT_MATCH':
      return 'accent';
    case 'CONTEXTUAL_CANDIDATE':
    case 'HEURISTIC_CANDIDATE':
      return 'warning';
    case 'CHECKSUM_INVALID':
    case 'REJECTED':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function getSelectionStatusBadge(
  state: EntitySelectionState,
  wasSanitized: boolean = false,
): { label: string; tone: BadgeTone } {
  if (wasSanitized && state === 'selected') {
    return { label: 'Sanitized', tone: 'success' };
  }
  switch (state) {
    case 'selected':
      return { label: 'Selected', tone: 'accent' };
    case 'excluded':
      return { label: 'Excluded', tone: 'neutral' };
    case 'requires_review':
      return { label: 'Requires Review', tone: 'warning' };
    case 'invalid':
      return { label: 'Invalid', tone: 'danger' };
  }
}

export function parseUnionOption<T extends string>(
  raw: string,
  allowedValues: ReadonlyArray<T>,
  fallback: T,
): T {
  for (const candidate of allowedValues) {
    if (candidate === raw) {
      return candidate;
    }
  }
  return fallback;
}

export function getSplitPaneStyle(splitPercent: number): CSSProperties {
  const style: CSSProperties & { '--split-left'?: string } = {
    '--split-left': `${splitPercent}%`,
  };
  return style;
}
