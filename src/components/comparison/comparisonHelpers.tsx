import {
  ADVANCED_DETECTOR_DESCRIPTORS,
  MANDATORY_DETECTOR_DESCRIPTORS,
} from '../../features/detection/engine/detectorRegistry.ts';
import type {
  CharWordSpan,
  CsvCellComparisonFilter,
  DiffFilterKind,
  EntityCategoryFilter,
  TextDiffSegment,
} from '../../features/comparison/types/comparison.ts';
import type { BadgeTone } from '../ui/Badge.tsx';

export const DIFF_FILTER_VALUES: ReadonlyArray<DiffFilterKind> = [
  'all',
  'replaced',
  'removed',
  'added',
  'unchanged',
  'excluded',
  'skipped',
];

export const CSV_FILTER_VALUES: ReadonlyArray<CsvCellComparisonFilter> = [
  'all',
  'changed',
  'unchanged',
  'sanitized_entities',
  'requires_attention',
  'excluded',
];

export const SUPPORTED_ENTITY_FILTER_OPTIONS: ReadonlyArray<{
  value: EntityCategoryFilter;
  label: string;
}> = [
  { value: 'all', label: 'All Categories' },
  ...MANDATORY_DETECTOR_DESCRIPTORS.map((descriptor) => ({
    value: descriptor.id,
    label: descriptor.label,
  })),
  ...ADVANCED_DETECTOR_DESCRIPTORS.map((descriptor) => ({
    value: descriptor.id,
    label: descriptor.label,
  })),
  { value: 'manual', label: 'Manual Redaction' },
];

export const SUPPORTED_ENTITY_FILTER_VALUES: ReadonlyArray<EntityCategoryFilter> =
  SUPPORTED_ENTITY_FILTER_OPTIONS.map((option) => option.value);

export function renderGranularSpans(
  spans: ReadonlyArray<CharWordSpan>,
  side: 'original' | 'sanitized',
  keyPrefix: string,
) {
  return spans.map((span, idx) => {
    if (span.kind === 'unchanged') {
      return (
        <span key={`${keyPrefix}-${idx}`} className="text-[var(--text-primary)]">
          {span.text}
        </span>
      );
    }
    if (span.kind === 'removed' || (side === 'original' && span.kind === 'replaced')) {
      return (
        <del
          key={`${keyPrefix}-${idx}`}
          className="rounded-[3px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-0.5 text-[var(--status-danger-text)] line-through"
        >
          {span.text}
        </del>
      );
    }
    return (
      <ins
        key={`${keyPrefix}-${idx}`}
        className="rounded-[3px] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-0.5 font-semibold text-[var(--status-success-text)] no-underline"
      >
        {span.text}
      </ins>
    );
  });
}

export function getSegmentBadgeTone(kind: TextDiffSegment['kind']): BadgeTone {
  switch (kind) {
    case 'replaced':
      return 'success';
    case 'removed':
    case 'added':
      return 'accent';
    case 'requires_review':
      return 'warning';
    case 'excluded':
    case 'skipped':
    default:
      return 'neutral';
  }
}
