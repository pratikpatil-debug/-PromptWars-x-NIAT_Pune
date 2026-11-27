import { useMemo, useState } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ListFilter,
} from 'lucide-react';
import { computeGranularDiffPair } from '../../features/comparison/engine/textDiffEngine.ts';
import type {
  CsvCellComparisonFilter,
  CsvCellComparisonRecord,
  CsvComparisonResult,
  EntityCategoryFilter,
} from '../../features/comparison/types/comparison.ts';
import { parseUnionOption } from '../../lib/sanitizationLabels.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import {
  CSV_FILTER_VALUES,
  renderGranularSpans,
  SUPPORTED_ENTITY_FILTER_OPTIONS,
  SUPPORTED_ENTITY_FILTER_VALUES,
} from './comparisonHelpers.tsx';

export interface CsvComparisonPanelProps {
  csvComparison: CsvComparisonResult;
  entityFilter: EntityCategoryFilter;
  onChangeEntityFilter: (next: EntityCategoryFilter) => void;
  onInspectEntityById?: (entityId: string) => void;
}

export function CsvComparisonPanel({
  csvComparison,
  entityFilter,
  onChangeEntityFilter,
  onInspectEntityById,
}: CsvComparisonPanelProps) {
  const [csvViewTab, setCsvViewTab] = useState<'side_by_side' | 'changed_only' | 'summary'>(
    'side_by_side',
  );
  const [csvFilter, setCsvFilter] = useState<CsvCellComparisonFilter>('changed');
  const [selectedCsvCellKey, setSelectedCsvCellKey] = useState<string | null>(null);

  const filteredCsvCells = useMemo(() => {
    return csvComparison.cells.filter((cell) => {
      if (entityFilter === 'manual') {
        return false;
      }
      if (entityFilter !== 'all' && !cell.entityTypesPresent.includes(entityFilter)) {
        return false;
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

  const activeCellDiff = activeCsvCell
    ? computeGranularDiffPair(
        activeCsvCell.cellKey,
        activeCsvCell.originalValue,
        activeCsvCell.sanitizedValue,
      )
    : null;

  const primaryMatchEntityId = activeCsvCell?.primaryMatch?.entity.id;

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
                    ? 'bg-[var(--accent-surface)] font-semibold text-[var(--copper-bright)]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <ListFilter className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <select
            aria-label="CSV cell comparison filter"
            value={csvFilter}
            onChange={(e) => {
              setCsvFilter(parseUnionOption(e.target.value, CSV_FILTER_VALUES, 'changed'));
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
              onChangeEntityFilter(
                parseUnionOption(e.target.value, SUPPORTED_ENTITY_FILTER_VALUES, 'all'),
              );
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
                disabled={
                  !activeCsvCell ||
                  filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) <= 0
                }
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
                disabled={
                  !activeCsvCell ||
                  filteredCsvCells.findIndex((c) => c.cellKey === activeCsvCell.cellKey) <= 0
                }
                onClick={() => {
                  const cur = filteredCsvCells.findIndex(
                    (c) => c.cellKey === activeCsvCell?.cellKey,
                  );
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
                  const cur = filteredCsvCells.findIndex(
                    (c) => c.cellKey === activeCsvCell?.cellKey,
                  );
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
              onChangeEntityFilter('all');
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
                          <Badge
                            tone={
                              cell.kind === 'changed'
                                ? 'success'
                                : cell.kind === 'requires_attention'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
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
                    {renderGranularSpans(
                      activeCellDiff.charOriginal,
                      'original',
                      `${activeCsvCell.cellKey}-co`,
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[0.7rem] uppercase text-[var(--text-secondary)]">
                    Sanitized Cell (Character Diff)
                  </span>
                  <div className="rounded border border-[var(--status-success-border)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs whitespace-pre-wrap break-words">
                    {renderGranularSpans(
                      activeCellDiff.charSanitized,
                      'sanitized',
                      `${activeCsvCell.cellKey}-cs`,
                    )}
                  </div>
                </div>

                {primaryMatchEntityId && onInspectEntityById ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onInspectEntityById(primaryMatchEntityId)}
                  >
                    Open Entity Details
                  </Button>
                ) : null}
              </>
            ) : (
              <p className="nv-text-meta">
                Select a CSV cell row on the left to inspect char/word changes.
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
