import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns2,
  Filter,
  GitCompareArrows,
  ListFilter,
} from 'lucide-react';
import {
  ADVANCED_DETECTOR_DESCRIPTORS,
  MANDATORY_DETECTOR_DESCRIPTORS,
} from '../../features/detection/engine/detectorRegistry.ts';
import { computeGranularDiffPair } from '../../features/comparison/engine/textDiffEngine.ts';
import type {
  CharWordSpan,
  ComparisonGranularity,
  ComparisonViewMode,
  CsvCellComparisonFilter,
  CsvCellComparisonRecord,
  CsvComparisonResult,
  DiffFilterKind,
  EntityCategoryFilter,
  TextComparisonResult,
  TextDiffSegment,
} from '../../features/comparison/types/comparison.ts';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts';
import { cn } from '../../utils/cn.ts';
import { Badge, type BadgeTone } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

const SUPPORTED_ENTITY_FILTER_OPTIONS: ReadonlyArray<{
  value: EntityCategoryFilter;
  label: string;
}> = [
  { value: 'all', label: 'All Categories' },
  ...MANDATORY_DETECTOR_DESCRIPTORS.map((d) => ({
    value: d.id as EntityCategoryFilter,
    label: d.label,
  })),
  ...ADVANCED_DETECTOR_DESCRIPTORS.map((d) => ({
    value: d.id as EntityCategoryFilter,
    label: d.label,
  })),
  { value: 'manual', label: 'Manual Redaction' },
];

export interface ComparisonDiffViewerProps {
  mode: 'text' | 'csv';
  isStale: boolean;
  textComparison?: TextComparisonResult | null;
  csvComparison?: CsvComparisonResult | null;
  onInspectEntityById?: (entityId: string) => void;
  onComparisonViewed?: () => void;
}

function renderGranularSpans(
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

function getSegmentBadgeTone(kind: TextDiffSegment['kind']): BadgeTone {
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
      return 'neutral';
    default:
      return 'neutral';
  }
}

export function ComparisonDiffViewer({
  mode,
  isStale,
  textComparison,
  csvComparison,
  onInspectEntityById,
  onComparisonViewed,
}: ComparisonDiffViewerProps) {
  const prefersReducedMotion = usePrefersReducedMotion();

  const [viewMode, setViewMode] = useState<ComparisonViewMode>('side_by_side');
  const [granularity, setGranularity] = useState<ComparisonGranularity>('entity_aware');
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  // Text filters & navigation
  const [diffFilter, setDiffFilter] = useState<DiffFilterKind>('all');
  const [entityFilter, setEntityFilter] = useState<EntityCategoryFilter>('all');
  const [activeChangeIdx, setActiveChangeIdx] = useState(0);
  const [syncScroll, setSyncScroll] = useState(true);

  // CSV filters & navigation
  const [csvViewTab, setCsvViewTab] = useState<'side_by_side' | 'changed_only' | 'summary'>('side_by_side');
  const [csvFilter, setCsvFilter] = useState<CsvCellComparisonFilter>('changed');
  const [selectedCsvCellKey, setSelectedCsvCellKey] = useState<string | null>(null);

  const origScrollRef = useRef<HTMLDivElement | null>(null);
  const sanScrollRef = useRef<HTMLDivElement | null>(null);
  const scrollingLeaderRef = useRef<'orig' | 'san' | null>(null);
  const origMarkerRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const sanMarkerRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const notifiedViewedRef = useRef(false);

  useEffect(() => {
    if (
      !notifiedViewedRef.current &&
      !isStale &&
      ((mode === 'text' && textComparison) || (mode === 'csv' && csvComparison))
    ) {
      notifiedViewedRef.current = true;
      onComparisonViewed?.();
    }
  }, [csvComparison, isStale, mode, onComparisonViewed, textComparison]);

  // Filtered navigable text changes
  const filteredChanges = useMemo(() => {
    if (!textComparison) {
      return [];
    }
    return textComparison.navigableChanges.filter((seg) => {
      if (entityFilter !== 'all' && seg.entityType !== entityFilter) {
        return false;
      }
      if (diffFilter === 'all') {
        return true;
      }
      if (diffFilter === 'skipped') {
        return seg.kind === 'requires_review' || seg.kind === 'skipped';
      }
      return seg.kind === diffFilter;
    });
  }, [diffFilter, entityFilter, textComparison]);

  const safeChangeIdx =
    filteredChanges.length === 0 ? -1 : Math.min(activeChangeIdx, filteredChanges.length - 1);
  const activeChange = safeChangeIdx >= 0 ? filteredChanges[safeChangeIdx] ?? null : null;

  // Filtered CSV cell records
  const filteredCsvCells = useMemo(() => {
    if (!csvComparison) {
      return [];
    }
    return csvComparison.cells.filter((cell) => {
      if (entityFilter !== 'all') {
        if (!cell.entityTypesPresent.includes(entityFilter as never)) {
          return false;
        }
      }
      if (csvViewTab === 'changed_only') {
        return cell.kind === 'changed';
      }
      switch (csvFilter) {
        case 'all':
          return true;
        case 'changed':
          return cell.kind === 'changed';
        case 'unchanged':
          return cell.kind === 'unchanged';
        case 'sanitized_entities':
          return cell.sanitizedEntityCount > 0;
        case 'requires_attention':
          return cell.kind === 'requires_attention' || cell.kind === 'malformed_skipped';
        case 'excluded':
          return cell.excludedEntityCount > 0;
      }
    });
  }, [csvComparison, csvFilter, csvViewTab, entityFilter]);

  const activeCsvCell: CsvCellComparisonRecord | null = useMemo(() => {
    if (filteredCsvCells.length === 0) {
      return null;
    }
    if (selectedCsvCellKey) {
      const found = filteredCsvCells.find((c) => c.cellKey === selectedCsvCellKey);
      if (found) {
        return found;
      }
    }
    return filteredCsvCells[0] ?? null;
  }, [filteredCsvCells, selectedCsvCellKey]);

  const scrollPairIntoView = (seg: TextDiffSegment) => {
    const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
    origMarkerRefs.current[seg.id]?.scrollIntoView({ block: 'nearest', behavior });
    sanMarkerRefs.current[seg.id]?.scrollIntoView({ block: 'nearest', behavior });
  };

  const navigateTextChange = (nextIndex: number) => {
    if (filteredChanges.length === 0) {
      return;
    }
    const clamped = Math.max(0, Math.min(filteredChanges.length - 1, nextIndex));
    setActiveChangeIdx(clamped);
    const seg = filteredChanges[clamped];
    if (seg) {
      scrollPairIntoView(seg);
      if (seg.entityId && onInspectEntityById) {
        onInspectEntityById(seg.entityId);
      }
    }
  };

  const handleSyncScroll = (leader: 'orig' | 'san') => {
    if (!syncScroll) {
      return;
    }
    if (scrollingLeaderRef.current && scrollingLeaderRef.current !== leader) {
      return;
    }
    const src = leader === 'orig' ? origScrollRef.current : sanScrollRef.current;
    const dst = leader === 'orig' ? sanScrollRef.current : origScrollRef.current;
    if (!src || !dst) {
      return;
    }
    scrollingLeaderRef.current = leader;
    const maxSrc = Math.max(1, src.scrollHeight - src.clientHeight);
    const ratio = src.scrollTop / maxSrc;
    dst.scrollTop = ratio * Math.max(0, dst.scrollHeight - dst.clientHeight);
    window.requestAnimationFrame(() => {
      scrollingLeaderRef.current = null;
    });
  };

  if (isStale) {
    return (
      <Card className="border-[var(--status-warning-border)]">
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--status-warning-text)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Comparison invalidated because source input or sanitization configuration changed. Re-scan
            and re-sanitize to generate an updated comparison diff.
          </span>
        </div>
      </Card>
    );
  }

  // Raw Text & TXT Comparison UI
  if (mode === 'text') {
    if (!textComparison) {
      return (
        <Card className="border-dashed border-[var(--border-primary)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <GitCompareArrows className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
              <div>
                <h3 className="nv-text-section">Advanced Diff Comparison Viewer</h3>
                <p className="nv-text-meta">
                  Run sanitization first to inspect side-by-side, inline, word, character, line,
                  and entity-aware differences.
                </p>
              </div>
            </div>
            <Badge tone="neutral">Awaiting Output</Badge>
          </div>
        </Card>
      );
    }

    const { summary } = textComparison;

    return (
      <Card className="nv-swap-enter space-y-4">
        {/* Header & Mode Switcher */}
        <div className="flex flex-col gap-3 border-b border-[var(--divider-subtle)] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <GitCompareArrows className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <h3 className="nv-text-section">Advanced Comparison Diff Viewer</h3>
            <Badge tone="accent">
              {filteredChanges.length} Matched Diff{filteredChanges.length === 1 ? '' : 's'}
            </Badge>
            {summary.detailedDiffSkippedDueToSize ? (
              <Badge tone="warning">Bounded Safeguard</Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Tabs */}
            <div
              role="tablist"
              aria-label="Comparison view modes"
              className="flex rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-0.5"
            >
              {(
                [
                  ['side_by_side', 'Side-by-Side'],
                  ['inline', 'Inline Diff'],
                  ['summary', 'Summary View'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === tabKey}
                  onClick={() => setViewMode(tabKey)}
                  className={cn(
                    'cursor-pointer rounded-[4px] px-2.5 py-1 font-mono text-xs',
                    viewMode === tabKey
                      ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {viewMode !== 'summary' ? (
              <div
                role="group"
                aria-label="Comparison granularity"
                className="flex flex-wrap rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-0.5"
              >
                {(
                  [
                    ['entity_aware', 'Entity'],
                    ['word', 'Word'],
                    ['character', 'Char'],
                    ['line', 'Line'],
                  ] as const
                ).map(([granKey, label]) => (
                  <button
                    key={granKey}
                    type="button"
                    aria-pressed={granularity === granKey}
                    onClick={() => setGranularity(granKey)}
                    className={cn(
                      'cursor-pointer rounded-[4px] px-2.5 py-1 font-mono text-xs',
                      granularity === granKey
                        ? 'bg-[var(--copper-bright)] text-[var(--text-inverse)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              aria-expanded={filtersExpanded}
              onClick={() => setFiltersExpanded((p) => !p)}
            >
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filters</span>
              {filtersExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        {summary.sizeWarning ? (
          <div
            role="status"
            className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2 font-mono text-xs text-[var(--status-warning-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{summary.sizeWarning}</span>
          </div>
        ) : null}

        {/* Collapsible Difference & Entity Category Filters */}
        {filtersExpanded ? (
          <div className="nv-swap-enter grid gap-3 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-3.5 md:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="diff-kind-filter" className="nv-text-meta block font-mono uppercase">
                Difference Filter
              </label>
              <select
                id="diff-kind-filter"
                value={diffFilter}
                onChange={(e) => {
                  setDiffFilter(e.target.value as DiffFilterKind);
                  setActiveChangeIdx(0);
                }}
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
              >
                <option value="all">All Changes &amp; Annotations</option>
                <option value="replaced">Replaced Content</option>
                <option value="removed">Removed Content</option>
                <option value="added">Added Content</option>
                <option value="unchanged">Unchanged Segments Only</option>
                <option value="excluded">Excluded Matches</option>
                <option value="skipped">Skipped / Review Required</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="entity-cat-filter" className="nv-text-meta block font-mono uppercase">
                Supported Entity Filter
              </label>
              <select
                id="entity-cat-filter"
                value={entityFilter}
                onChange={(e) => {
                  setEntityFilter(e.target.value as EntityCategoryFilter);
                  setActiveChangeIdx(0);
                }}
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
              >
                {SUPPORTED_ENTITY_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={syncScroll}
                  onChange={(e) => setSyncScroll(e.target.checked)}
                  className="accent-[var(--copper-bright)]"
                />
                <span>Sync side-by-side scroll</span>
              </label>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDiffFilter('all');
                  setEntityFilter('all');
                  setActiveChangeIdx(0);
                }}
              >
                Clear Filter
              </Button>
            </div>
          </div>
        ) : null}

        {/* Diff Change Navigation Strip */}
        {viewMode !== 'summary' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={filteredChanges.length === 0 || safeChangeIdx <= 0}
                onClick={() => navigateTextChange(0)}
                aria-label="First difference"
              >
                <ChevronFirst className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={filteredChanges.length === 0 || safeChangeIdx <= 0}
                onClick={() => navigateTextChange(safeChangeIdx - 1)}
                aria-label="Previous difference"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prev</span>
              </Button>
              <span className="px-2 font-mono text-xs text-[var(--text-primary)] tabular-nums">
                {filteredChanges.length === 0 ? '0 / 0' : `${safeChangeIdx + 1} / ${filteredChanges.length}`}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={filteredChanges.length === 0 || safeChangeIdx >= filteredChanges.length - 1}
                onClick={() => navigateTextChange(safeChangeIdx + 1)}
                aria-label="Next difference"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={filteredChanges.length === 0 || safeChangeIdx >= filteredChanges.length - 1}
                onClick={() => navigateTextChange(filteredChanges.length - 1)}
                aria-label="Last difference"
              >
                <ChevronLast className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            {activeChange ? (
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <Badge tone={getSegmentBadgeTone(activeChange.kind)}>
                  {activeChange.entityLabel ?? activeChange.kind}
                </Badge>
                <span className="text-[var(--text-secondary)]">
                  Line {activeChange.lineNumber} [{activeChange.originalStart}..
                  {activeChange.originalEnd}] →{' '}
                  {activeChange.sanitizedText || activeChange.maskedContextPreview}
                </span>
                {activeChange.validationStatus ? (
                  <Badge tone="neutral">{activeChange.validationStatus}</Badge>
                ) : null}
                {activeChange.entityId && onInspectEntityById ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onInspectEntityById(activeChange.entityId!)}
                    className="min-h-7 px-2 py-0.5 text-xs text-[var(--copper-bright)]"
                  >
                    Jump to Entity
                  </Button>
                ) : null}
              </div>
            ) : (
              <span className="nv-text-meta">No changes match the active filter.</span>
            )}
          </div>
        ) : null}

        {/* MODE 3 — SUMMARY VIEW */}
        {viewMode === 'summary' ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="nv-surface-subtle p-3.5">
                <span className="nv-text-meta block">Detected Occurrences</span>
                <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {summary.totalDetectedOccurrences}
                </span>
              </div>
              <div className="nv-surface-subtle p-3.5">
                <span className="nv-text-meta block">Sanitized / Unique</span>
                <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--copper-bright)] tabular-nums">
                  {summary.totalSanitizedOccurrences} ({summary.uniqueEntities} unique)
                </span>
              </div>
              <div className="nv-surface-subtle p-3.5">
                <span className="nv-text-meta block">Excluded / Requires Review</span>
                <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-warning-text)] tabular-nums">
                  {summary.excludedCount} / {summary.requiresReviewCount}
                </span>
              </div>
              <div className="nv-surface-subtle p-3.5">
                <span className="nv-text-meta block">Lines Changed / Unchanged</span>
                <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {summary.changedLinesCount} / {summary.unchangedLinesCount}
                </span>
              </div>
            </div>

            {summary.categoriesAffected.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3.5">
                <span className="font-mono text-xs uppercase text-[var(--text-secondary)]">
                  Categories Affected ({summary.modeUsed}):
                </span>
                {summary.categoriesAffected.map((cat) => (
                  <Badge key={cat.category} tone="accent">
                    {cat.label}: {cat.occurrences} ({cat.uniqueCount} unique)
                  </Badge>
                ))}
              </div>
            ) : null}
          </div>
        ) : granularity === 'line' ? (
          /* LINE-LEVEL DIFF TABLE */
          <div className="max-h-[440px] overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)]">
            <table className="w-full min-w-[680px] border-collapse text-left font-mono text-xs">
              <thead className="sticky top-0 z-10 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)]">
                <tr>
                  <th className="w-16 px-3 py-2 text-[var(--text-secondary)]">Orig #</th>
                  <th className="px-3 py-2 text-[var(--text-secondary)]">ORIGINAL CONTENT</th>
                  <th className="w-16 px-3 py-2 text-[var(--text-secondary)]">San #</th>
                  <th className="px-3 py-2 text-[var(--text-secondary)]">SANITIZED CONTENT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider-subtle)]">
                {textComparison.lineRows.map((row) => {
                  const matchesLineFilter =
                    diffFilter === 'all' ||
                    (diffFilter === 'unchanged' && row.kind === 'unchanged') ||
                    (diffFilter !== 'unchanged' && row.kind !== 'unchanged');
                  if (!matchesLineFilter) {
                    return null;
                  }
                  const hasActiveOp =
                    activeChange !== null &&
                    row.operationsOnLine.some((op) => `seg-op-${op.operationId}` === activeChange.id);

                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        row.kind === 'unchanged'
                          ? 'bg-transparent'
                          : hasActiveOp
                            ? 'bg-[var(--accent-surface)]'
                            : 'bg-[var(--bg-surface-subtle)]/90',
                      )}
                    >
                      <td className="border-r border-[var(--divider-subtle)] px-3 py-2 text-[var(--text-secondary)] tabular-nums">
                        {row.originalLineNumber ?? '—'}
                      </td>
                      <td className="border-r border-[var(--divider-subtle)] px-3 py-2 whitespace-pre-wrap break-words text-[var(--text-primary)]">
                        {row.kind !== 'unchanged' ? (
                          <span className="border-l-2 border-[var(--status-danger)] pl-2">
                            {row.originalLine || ' '}
                          </span>
                        ) : (
                          row.originalLine || ' '
                        )}
                      </td>
                      <td className="border-r border-[var(--divider-subtle)] px-3 py-2 text-[var(--text-secondary)] tabular-nums">
                        {row.sanitizedLineNumber ?? '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-pre-wrap break-words text-[var(--text-primary)]">
                        {row.kind !== 'unchanged' ? (
                          <span className="border-l-2 border-[var(--status-success)] pl-2 text-[var(--status-success-text)]">
                            {row.sanitizedLine || ' '}
                          </span>
                        ) : (
                          row.sanitizedLine || ' '
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : viewMode === 'inline' ? (
          /* MODE 2 — INLINE DIFF */
          <div className="max-h-[420px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4 font-mono text-[0.84rem] leading-relaxed whitespace-pre-wrap break-words">
            {textComparison.segments.map((seg) => {
              const passesCat = entityFilter === 'all' || seg.entityType === entityFilter;
              const isHighlighted =
                passesCat &&
                (diffFilter === 'all' ||
                  seg.kind === diffFilter ||
                  (diffFilter === 'skipped' && seg.kind === 'requires_review'));

              if (seg.kind === 'unchanged') {
                return (
                  <span
                    key={seg.id}
                    className={cn(
                      diffFilter === 'unchanged'
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]',
                    )}
                  >
                    {seg.originalText}
                  </span>
                );
              }

              if (!isHighlighted) {
                return <span key={seg.id}>{seg.sanitizedText}</span>;
              }

              const isActive = activeChange?.id === seg.id;
              const opId = seg.id.replace(/^seg-op-/, '');
              const granular = textComparison.granularDiffByOpId[opId];

              if (seg.kind === 'excluded' || seg.kind === 'requires_review') {
                return (
                  <span
                    key={seg.id}
                    ref={(el) => {
                      origMarkerRefs.current[seg.id] = el;
                    }}
                    title={seg.maskedContextPreview}
                    className={cn(
                      'inline rounded-[4px] border px-1 py-0.5 text-[0.8rem]',
                      seg.kind === 'requires_review'
                        ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                        : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)] line-through',
                      isActive && 'ring-2 ring-[var(--copper-bright)]',
                    )}
                  >
                    {seg.originalText}
                  </span>
                );
              }

              return (
                <span
                  key={seg.id}
                  ref={(el) => {
                    sanMarkerRefs.current[seg.id] = el;
                  }}
                  className={cn(
                    'inline-flex flex-wrap items-center gap-1 rounded-[4px] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-1.5 py-0.5 align-baseline',
                    isActive && 'ring-2 ring-[var(--copper-bright)]',
                  )}
                >
                  <span className="text-[var(--status-danger-text)] line-through">
                    {granularity === 'character' && granular
                      ? renderGranularSpans(granular.charOriginal, 'original', `${seg.id}-co`)
                      : granularity === 'word' && granular
                        ? renderGranularSpans(granular.wordOriginal, 'original', `${seg.id}-wo`)
                        : seg.originalText}
                  </span>
                  <ArrowRight className="inline h-3 w-3 text-[var(--copper-bright)]" aria-hidden="true" />
                  <span className="font-semibold text-[var(--status-success-text)]">
                    {granularity === 'character' && granular
                      ? renderGranularSpans(granular.charSanitized, 'sanitized', `${seg.id}-cs`)
                      : granularity === 'word' && granular
                        ? renderGranularSpans(granular.wordSanitized, 'sanitized', `${seg.id}-ws`)
                        : seg.sanitizedText}
                  </span>
                </span>
              );
            })}
          </div>
        ) : (
          /* MODE 1 — SIDE-BY-SIDE SYNCHRONIZED COMPARISON */
          <div className="grid gap-3 md:grid-cols-2">
            {/* Left: ORIGINAL CONTENT */}
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)]">
              <div className="flex items-center justify-between border-b border-[var(--divider-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                  ORIGINAL CONTENT (Reference)
                </span>
                <Badge tone="neutral">{summary.modeUsed}</Badge>
              </div>
              <div
                ref={origScrollRef}
                onScroll={() => handleSyncScroll('orig')}
                className="max-h-[400px] overflow-y-auto p-3.5 font-mono text-[0.83rem] leading-relaxed whitespace-pre-wrap break-words"
              >
                {textComparison.segments.map((seg) => {
                  if (seg.kind === 'unchanged') {
                    return <span key={`${seg.id}-orig`}>{seg.originalText}</span>;
                  }
                  const isActive = activeChange?.id === seg.id;
                  const opId = seg.id.replace(/^seg-op-/, '');
                  const granular = textComparison.granularDiffByOpId[opId];

                  if (seg.kind === 'excluded' || seg.kind === 'requires_review') {
                    return (
                      <span
                        key={`${seg.id}-orig`}
                        ref={(el) => {
                          origMarkerRefs.current[seg.id] = el;
                        }}
                        className={cn(
                          'rounded-[4px] border px-1 py-0.5',
                          seg.kind === 'requires_review'
                            ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                            : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)] line-through',
                          isActive && 'ring-2 ring-[var(--copper-bright)]',
                        )}
                      >
                        {seg.originalText}
                      </span>
                    );
                  }

                  return (
                    <span
                      key={`${seg.id}-orig`}
                      ref={(el) => {
                        origMarkerRefs.current[seg.id] = el;
                      }}
                      title={`${seg.entityLabel} [Line ${seg.lineNumber}]`}
                      className={cn(
                        'rounded-[4px] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-1 py-0.5 text-[var(--status-danger-text)]',
                        isActive && 'ring-2 ring-[var(--copper-bright)]',
                      )}
                    >
                      {granularity === 'character' && granular
                        ? renderGranularSpans(granular.charOriginal, 'original', `${seg.id}-so`)
                        : granularity === 'word' && granular
                          ? renderGranularSpans(granular.wordOriginal, 'original', `${seg.id}-swo`)
                          : seg.originalText}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Right: SANITIZED CONTENT */}
            <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]">
              <div className="flex items-center justify-between border-b border-[var(--divider-subtle)] bg-[var(--bg-surface)] px-3.5 py-2">
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                  SANITIZED CONTENT (Transformed)
                </span>
                <Badge tone="success">{summary.totalSanitizedOccurrences} replaced</Badge>
              </div>
              <div
                ref={sanScrollRef}
                onScroll={() => handleSyncScroll('san')}
                className="max-h-[400px] overflow-y-auto p-3.5 font-mono text-[0.83rem] leading-relaxed whitespace-pre-wrap break-words"
              >
                {textComparison.segments.map((seg) => {
                  if (seg.kind === 'unchanged') {
                    return <span key={`${seg.id}-san`}>{seg.sanitizedText}</span>;
                  }
                  const isActive = activeChange?.id === seg.id;
                  const opId = seg.id.replace(/^seg-op-/, '');
                  const granular = textComparison.granularDiffByOpId[opId];

                  if (seg.kind === 'excluded' || seg.kind === 'requires_review') {
                    return (
                      <span
                        key={`${seg.id}-san`}
                        ref={(el) => {
                          sanMarkerRefs.current[seg.id] = el;
                        }}
                        className={cn(
                          'rounded-[4px] border px-1 py-0.5',
                          seg.kind === 'requires_review'
                            ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                            : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)]',
                          isActive && 'ring-2 ring-[var(--copper-bright)]',
                        )}
                      >
                        {seg.sanitizedText}
                      </span>
                    );
                  }

                  return (
                    <span
                      key={`${seg.id}-san`}
                      ref={(el) => {
                        sanMarkerRefs.current[seg.id] = el;
                      }}
                      title={`${seg.entityLabel} (${seg.validationStatus})`}
                      className={cn(
                        'rounded-[4px] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-1 py-0.5 font-semibold text-[var(--status-success-text)]',
                        isActive && 'ring-2 ring-[var(--copper-bright)]',
                      )}
                    >
                      {granularity === 'character' && granular
                        ? renderGranularSpans(granular.charSanitized, 'sanitized', `${seg.id}-ss`)
                        : granularity === 'word' && granular
                          ? renderGranularSpans(granular.wordSanitized, 'sanitized', `${seg.id}-sws`)
                          : seg.sanitizedText}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Card>
    );
  }

  // CSV Comparison UI
  if (!csvComparison) {
    return null;
  }

  const activeCellDiff = activeCsvCell
    ? computeGranularDiffPair(
        activeCsvCell.cellKey,
        activeCsvCell.originalValue,
        activeCsvCell.sanitizedValue,
      )
    : null;

  return (
    <Card className="nv-swap-enter space-y-4">
      <div className="flex flex-col gap-3 border-b border-[var(--divider-subtle)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <Columns2 className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <h3 className="nv-text-section">CSV Structure &amp; Cell Comparison</h3>
          <Badge tone="accent">{csvComparison.changedCellsCount} Changed Cell(s)</Badge>
          <Badge tone="neutral">{filteredCsvCells.length} Matching Filter</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="CSV comparison view"
            className="flex rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-0.5"
          >
            {(
              [
                ['side_by_side', 'Side-by-Side Cells'],
                ['changed_only', 'Changed Cells Only'],
                ['summary', 'Summary View'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={csvViewTab === k}
                onClick={() => setCsvViewTab(k)}
                className={cn(
                  'cursor-pointer rounded-[4px] px-2.5 py-1 font-mono text-xs',
                  csvViewTab === k
                    ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)] font-semibold'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <ListFilter className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <select
            aria-label="CSV cell comparison filter"
            value={csvFilter}
            onChange={(e) => {
              setCsvFilter(e.target.value as CsvCellComparisonFilter);
              setSelectedCsvCellKey(null);
            }}
            className="min-h-8 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
          >
            <option value="changed">Changed Cells ({csvComparison.changedCellsCount})</option>
            <option value="all">All Cells ({csvComparison.cells.length})</option>
            <option value="sanitized_entities">
              Sanitized Entity Cells ({csvComparison.sanitizedEntityCellsCount})
            </option>
            <option value="excluded">
              Excluded Entity Cells ({csvComparison.excludedEntityCellsCount})
            </option>
            <option value="requires_attention">
              Requires Attention ({csvComparison.attentionCellsCount})
            </option>
            <option value="unchanged">Unchanged Cells ({csvComparison.unchangedCellsCount})</option>
          </select>

          <select
            aria-label="CSV entity category filter"
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value as EntityCategoryFilter);
              setSelectedCsvCellKey(null);
            }}
            className="min-h-8 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
          >
            {SUPPORTED_ENTITY_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filteredCsvCells.length > 0 && csvViewTab !== 'summary' ? (
            <div className="flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2 py-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={!activeCsvCell || filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) <= 0}
                onClick={() => {
                  const first = filteredCsvCells[0];
                  if (first) {
                    setSelectedCsvCellKey(first.cellKey);
                  }
                }}
                aria-label="First matching CSV cell"
                className="min-h-7 px-1.5"
              >
                <ChevronFirst className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={!activeCsvCell || filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) <= 0}
                onClick={() => {
                  const cur = filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell?.cellKey);
                  const prev = filteredCsvCells[Math.max(0, cur - 1)];
                  if (prev) {
                    setSelectedCsvCellKey(prev.cellKey);
                  }
                }}
                aria-label="Previous matching CSV cell"
                className="min-h-7 px-1.5"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <span className="px-1 font-mono text-xs text-[var(--text-primary)] tabular-nums">
                {activeCsvCell
                  ? `${filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) + 1} / ${filteredCsvCells.length}`
                  : `0 / ${filteredCsvCells.length}`}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  !activeCsvCell ||
                  filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) >=
                    filteredCsvCells.length - 1
                }
                onClick={() => {
                  const cur = filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell?.cellKey);
                  const next = filteredCsvCells[Math.min(filteredCsvCells.length - 1, cur + 1)];
                  if (next) {
                    setSelectedCsvCellKey(next.cellKey);
                  }
                }}
                aria-label="Next matching CSV cell"
                className="min-h-7 px-1.5"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={
                  !activeCsvCell ||
                  filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) >=
                    filteredCsvCells.length - 1
                }
                onClick={() => {
                  const last = filteredCsvCells[filteredCsvCells.length - 1];
                  if (last) {
                    setSelectedCsvCellKey(last.cellKey);
                  }
                }}
                aria-label="Last matching CSV cell"
                className="min-h-7 px-1.5"
              >
                <ChevronLast className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          ) : null}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCsvFilter('changed');
              setEntityFilter('all');
              setSelectedCsvCellKey(null);
            }}
          >
            Clear Filter
          </Button>
        </div>
      </div>

      {csvViewTab === 'summary' ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Changed / Unchanged Cells</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--copper-bright)] tabular-nums">
                {csvComparison.changedCellsCount} / {csvComparison.unchangedCellsCount}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Sanitized / Unique Entities</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {csvComparison.totalSanitizedOccurrences} ({csvComparison.uniqueEntities} unique)
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Header Cells Changed</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {csvComparison.headerChangedCount}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Malformed Skipped Rows</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-warning-text)] tabular-nums">
                {csvComparison.malformedSkippedRowsCount}
              </span>
            </div>
          </div>

          {csvComparison.structuralNotes.length > 0 ? (
            <ul className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-xs text-[var(--text-secondary)]">
              {csvComparison.structuralNotes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left: Filtered Cell List */}
          <div className="max-h-[380px] overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)] lg:col-span-7">
            {filteredCsvCells.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
                No CSV cells match the selected comparison filter.
              </div>
            ) : (
              <table className="w-full min-w-[540px] border-collapse text-left font-mono text-xs">
                <thead className="sticky top-0 z-10 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)]">
                  <tr>
                    <th className="px-3 py-2 text-[var(--text-secondary)]">Cell</th>
                    <th className="px-3 py-2 text-[var(--text-secondary)]">Original</th>
                    <th className="px-3 py-2 text-[var(--text-secondary)]">Sanitized</th>
                    <th className="px-3 py-2 text-[var(--text-secondary)]">Entities</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--divider-subtle)]">
                  {filteredCsvCells.slice(0, 150).map((cell) => {
                    const isSelected = activeCsvCell?.cellKey === cell.cellKey;
                    return (
                      <tr
                        key={cell.cellKey}
                        onClick={() => setSelectedCsvCellKey(cell.cellKey)}
                        className={cn(
                          'cursor-pointer',
                          isSelected
                            ? 'bg-[var(--accent-surface)]'
                            : 'hover:bg-[var(--bg-surface-subtle)]',
                        )}
                      >
                        <td className="px-3 py-2 text-[var(--copper-bright)]">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCsvCellKey(cell.cellKey);
                            }}
                            className="cursor-pointer rounded text-left font-medium text-[var(--copper-bright)] underline-offset-2 hover:underline"
                          >
                            {cell.cellReference}
                          </button>
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2 text-[var(--status-danger-text)]">
                          {cell.originalValue || '∅'}
                        </td>
                        <td className="max-w-[180px] truncate px-3 py-2 text-[var(--status-success-text)]">
                          {cell.sanitizedValue || '∅'}
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={cell.kind === 'changed' ? 'success' : cell.kind === 'requires_attention' ? 'warning' : 'neutral'}>
                            {cell.sanitizedEntityCount > 0
                              ? `${cell.sanitizedEntityCount} sanitized`
                              : cell.kind}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Right: Original vs Sanitized Cell Detail Inspector */}
          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4 lg:col-span-5">
            {activeCsvCell && activeCellDiff ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="nv-text-label font-semibold text-[var(--copper-bright)]">
                    {activeCsvCell.cellReference}
                  </span>
                  <Badge tone="neutral">{csvComparison.modeUsed}</Badge>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[0.7rem] uppercase text-[var(--text-secondary)]">
                    Original Cell (Character Diff)
                  </span>
                  <div className="rounded border border-[var(--border-secondary)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs whitespace-pre-wrap break-words">
                    {renderGranularSpans(activeCellDiff.charOriginal, 'original', `${activeCsvCell.cellKey}-co`)}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[0.7rem] uppercase text-[var(--text-secondary)]">
                    Sanitized Cell (Character Diff)
                  </span>
                  <div className="rounded border border-[var(--status-success-border)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs whitespace-pre-wrap break-words">
                    {renderGranularSpans(activeCellDiff.charSanitized, 'sanitized', `${activeCsvCell.cellKey}-cs`)}
                  </div>
                </div>

                {activeCsvCell.primaryMatch && onInspectEntityById ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onInspectEntityById(activeCsvCell.primaryMatch!.entity.id)}
                  >
                    Open Entity Details
                  </Button>
                ) : null}
              </>
            ) : (
              <p className="nv-text-meta">Select a CSV cell row on the left to inspect char/word changes.</p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
