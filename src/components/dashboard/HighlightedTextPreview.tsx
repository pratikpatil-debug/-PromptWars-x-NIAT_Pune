import { useEffect, useRef, type ReactNode } from 'react';
import type { DetectedEntity } from '../../features/detection/types/detection.ts';
import type { SelectionBuckets } from '../../features/sanitization/selection/entitySelectionManager.ts';
import type { ManualRedactionSelection } from '../../features/sanitization/types/redaction.ts';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts';
import { cn } from '../../utils/cn.ts';

export interface HighlightedTextPreviewProps {
  sourceText: string;
  entities: ReadonlyArray<DetectedEntity>;
  selectionBuckets: SelectionBuckets;
  manualSelections?: ReadonlyArray<ManualRedactionSelection>;
  activeEntityId: string | null;
  isStale: boolean;
  onSelectEntity: (entity: DetectedEntity) => void;
}

function getHighlightToneClasses(
  entity: DetectedEntity,
  buckets: SelectionBuckets,
  isActive: boolean,
): string {
  if (isActive) {
    return 'border-[var(--copper-bright)] bg-[var(--copper-bright)] text-[var(--text-inverse)] ring-2 ring-[var(--focus-ring-color)]/60';
  }

  if (buckets.excludedEntityIds.includes(entity.id)) {
    return 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)] line-through opacity-70';
  }

  if (buckets.requiresReviewEntityIds.includes(entity.id)) {
    return 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] hover:border-[var(--copper-bright)]';
  }

  if (entity.validationStatus === 'CHECKSUM_VALID') {
    return 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)] hover:border-[var(--copper-bright)]';
  }

  return 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--copper-bright)] hover:bg-[rgba(184,95,61,0.22)]';
}

/**
 * Safely renders source text with interactive React segment highlights.
 * Never uses dangerouslySetInnerHTML on user input.
 */
export function HighlightedTextPreview({
  sourceText,
  entities,
  selectionBuckets,
  manualSelections = [],
  activeEntityId,
  isStale,
  onSelectEntity,
}: HighlightedTextPreviewProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const activeElementRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeEntityId && activeElementRef.current) {
      activeElementRef.current.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [activeEntityId, prefersReducedMotion]);

  if (sourceText.length === 0) {
    return (
      <p className="nv-text-meta font-mono">
        No source text available to highlight.
      </p>
    );
  }

  type RenderSpan =
    | { kind: 'detected'; startIndex: number; endIndex: number; entity: DetectedEntity }
    | { kind: 'manual'; startIndex: number; endIndex: number; manual: ManualRedactionSelection };

  const spans: RenderSpan[] = entities.map((entity) => ({
    kind: 'detected',
    startIndex: entity.startIndex,
    endIndex: entity.endIndex,
    entity,
  }));

  for (const manual of manualSelections) {
    const overlapsDetected = spans.some(
      (s) => manual.startIndex < s.endIndex && s.startIndex < manual.endIndex,
    );
    if (!overlapsDetected) {
      spans.push({
        kind: 'manual',
        startIndex: manual.startIndex,
        endIndex: manual.endIndex,
        manual,
      });
    }
  }

  spans.sort((a, b) => a.startIndex - b.startIndex || a.endIndex - b.endIndex);

  const segments: ReactNode[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.startIndex < cursor || span.endIndex > sourceText.length) {
      continue;
    }

    if (span.startIndex > cursor) {
      segments.push(
        <span key={`txt-${cursor}-${span.startIndex}`}>
          {sourceText.slice(cursor, span.startIndex)}
        </span>,
      );
    }

    const matchText = sourceText.slice(span.startIndex, span.endIndex);

    if (span.kind === 'detected') {
      const { entity } = span;
      const isActive = entity.id === activeEntityId;
      const isExcluded = selectionBuckets.excludedEntityIds.includes(entity.id);
      const isReview = selectionBuckets.requiresReviewEntityIds.includes(entity.id);
      const statusSuffix = isExcluded ? ' · Excluded' : isReview ? ' · Review' : '';

      segments.push(
        <button
          key={entity.id}
          ref={isActive ? activeElementRef : undefined}
          type="button"
          onClick={() => onSelectEntity(entity)}
          aria-label={`${entity.entityLabel}: ${entity.safeDisplayValue}${statusSuffix}. Click to inspect entity metadata.`}
          title={`${entity.entityLabel} · ${entity.validationStatus}${statusSuffix}`}
          className={cn(
            'inline cursor-pointer rounded-[4px] border px-1 py-0.5 font-mono text-[0.82rem] font-medium nv-transition-interactive hover:-translate-y-[1px]',
            getHighlightToneClasses(entity, selectionBuckets, isActive),
          )}
        >
          {matchText}
          <span className="ml-1 rounded bg-black/25 px-1 py-0 text-[0.625rem] uppercase tracking-wider opacity-85">
            {entity.entityLabel}
            {isExcluded ? ' (Skip)' : isReview ? ' (Review)' : ''}
          </span>
        </button>,
      );
    } else {
      segments.push(
        <mark
          key={span.manual.id}
          title={span.manual.label}
          className="inline rounded-[4px] border border-[var(--border-strong)] bg-[rgba(209,123,85,0.2)] px-1 py-0.5 font-mono text-[0.82rem] font-medium text-[var(--text-primary)]"
        >
          {matchText}
          <span className="ml-1 rounded bg-black/25 px-1 py-0 text-[0.625rem] uppercase tracking-wider opacity-85">
            Manual
          </span>
        </mark>,
      );
    }

    cursor = span.endIndex;
  }

  if (cursor < sourceText.length) {
    segments.push(
      <span key={`txt-tail-${cursor}`}>{sourceText.slice(cursor)}</span>,
    );
  }

  return (
    <div
      className={cn(
        'nv-swap-enter min-h-[250px] max-h-[420px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-[0.84rem] leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)]',
        isStale && 'opacity-70',
      )}
    >
      {segments}
    </div>
  );
}
