import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ScanSearch,
  ShieldAlert,
  CheckSquare,
  Square,
  X,
} from 'lucide-react';
import {
  ADVANCED_DETECTOR_DESCRIPTORS,
  MANDATORY_DETECTOR_DESCRIPTORS,
} from '../../features/detection/engine/detectorRegistry.ts';
import type {
  DetectedEntity,
  DetectionEntityType,
  DetectionEngineResult,
  DetectionValidationStatus,
} from '../../features/detection/types/detection.ts';
import {
  getEntitySelectionState,
  type SelectionBuckets,
} from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  EntitySelectionState,
  ManualRedactionSelection,
  SanitizationResult,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { Badge, type BadgeTone } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import {
  EntityCategoryTabs,
  type CategoryFilterValue,
  type CategoryTabOption,
} from './EntityCategoryTabs.tsx';

export interface EntityResultsTableProps {
  scanResult: DetectionEngineResult | null;
  isResultsStale: boolean;
  activeEntityId: string | null;
  selectionBuckets: SelectionBuckets;
  sanitizationResult: SanitizationResult | null;
  manualSelections: ReadonlyArray<ManualRedactionSelection>;
  onToggleEntity: (entity: DetectedEntity) => void;
  onSelectAll: () => void;
  onExcludeAll: () => void;
  onApproveReviewItems: () => void;
  onToggleCategorySelection: (category: DetectionEntityType, shouldSelect: boolean) => void;
  onRemoveManualSelection: (id: string) => void;
  onInspectEntity: (entity: DetectedEntity) => void;
}

function getValidationBadgeTone(status: DetectionValidationStatus): BadgeTone {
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

function getSelectionStatusBadge(
  state: EntitySelectionState,
  wasSanitized: boolean,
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

export function EntityResultsTable({
  scanResult,
  isResultsStale,
  activeEntityId,
  selectionBuckets,
  sanitizationResult,
  manualSelections,
  onToggleEntity,
  onSelectAll,
  onExcludeAll,
  onApproveReviewItems,
  onToggleCategorySelection,
  onRemoveManualSelection,
  onInspectEntity,
}: EntityResultsTableProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterValue>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [validationFilter, setValidationFilter] = useState<'all' | DetectionValidationStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'mandatory' | 'advanced'>('all');
  const [showRejected, setShowRejected] = useState(false);

  const entities = useMemo(() => scanResult?.entities ?? [], [scanResult]);
  const rejected = scanResult?.rejectedCandidates ?? [];
  const hasSanitized =
    !isResultsStale && sanitizationResult !== null && sanitizationResult.summary.status === 'SANITIZED';

  const replacementMap = useMemo(() => {
    const map = new Map<string, string>();
    if (hasSanitized && sanitizationResult) {
      for (const op of sanitizationResult.operations) {
        if (op.sourceKind === 'detected') {
          map.set(op.sourceId, op.replacementText);
        }
      }
    }
    return map;
  }, [hasSanitized, sanitizationResult]);

  const categoryTabs = useMemo<CategoryTabOption[]>(() => {
    const counts = new Map<string, number>();
    for (const entity of entities) {
      counts.set(entity.entityType, (counts.get(entity.entityType) ?? 0) + 1);
    }

    const baseTabs: CategoryTabOption[] = [
      { id: 'all', label: 'All', count: entities.length },
      ...MANDATORY_DETECTOR_DESCRIPTORS.map((desc) => ({
        id: desc.id as CategoryFilterValue,
        label: desc.label,
        count: counts.get(desc.id) ?? 0,
      })),
    ];

    for (const adv of ADVANCED_DETECTOR_DESCRIPTORS) {
      const advCount = counts.get(adv.id) ?? 0;
      if (advCount > 0 || selectedCategory === adv.id) {
        baseTabs.push({
          id: adv.id,
          label: adv.label,
          count: advCount,
        });
      }
    }

    return baseTabs;
  }, [entities, selectedCategory]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return entities.filter((row) => {
      if (selectedCategory !== 'all' && row.entityType !== selectedCategory) {
        return false;
      }
      if (validationFilter !== 'all' && row.validationStatus !== validationFilter) {
        return false;
      }
      if (sourceFilter !== 'all' && row.detectorSource !== sourceFilter) {
        return false;
      }
      if (query.length > 0) {
        const haystack = [
          row.entityLabel,
          row.id,
          row.safeDisplayValue,
          row.validationStatus,
          row.contextInformation ?? '',
          `line ${row.lineNumber}`,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [entities, searchQuery, selectedCategory, sourceFilter, validationFilter]);

  const activeCategoryEntityType =
    selectedCategory !== 'all' ? selectedCategory : null;

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ScanSearch className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <h3 className="nv-text-section">Detection &amp; Selective Sanitization</h3>
            {scanResult ? (
              <>
                <Badge tone={isResultsStale ? 'warning' : 'accent'}>
                  {selectionBuckets.selectedEntityIds.length} Selected / {entities.length} Total
                </Badge>
                {selectionBuckets.requiresReviewEntityIds.length > 0 ? (
                  <Badge tone="warning">
                    {selectionBuckets.requiresReviewEntityIds.length} Needs Review
                  </Badge>
                ) : null}
              </>
            ) : (
              <Badge tone="neutral">Not Scanned Yet</Badge>
            )}
          </div>
          <p className="nv-text-meta">
            Choose individual matches or whole categories to include or exclude. Uncertain
            contextual/heuristic matches require explicit review before sanitization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entities.length > 0 ? (
            <>
              <Button variant="outline" size="sm" onClick={onSelectAll}>
                Select All
              </Button>
              <Button variant="ghost" size="sm" onClick={onExcludeAll}>
                Exclude All
              </Button>
              {selectionBuckets.requiresReviewEntityIds.length > 0 ? (
                <Button variant="secondary" size="sm" onClick={onApproveReviewItems}>
                  Approve Review ({selectionBuckets.requiresReviewEntityIds.length})
                </Button>
              ) : null}
            </>
          ) : null}

          {rejected.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              aria-expanded={showRejected}
              onClick={() => setShowRejected((prev) => !prev)}
            >
              <ShieldAlert
                className="h-3.5 w-3.5 text-[var(--status-warning-text)]"
                aria-hidden="true"
              />
              <span>Rejected ({rejected.length})</span>
              {showRejected ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Category-level bulk selection controls when a specific category tab is focused */}
      {activeCategoryEntityType && entities.some((e) => e.entityType === activeCategoryEntityType) ? (
        <div className="nv-surface-subtle flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            Category Action ({activeCategoryEntityType}):
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleCategorySelection(activeCategoryEntityType, true)}
            >
              Include All in Category
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onToggleCategorySelection(activeCategoryEntityType, false)}
            >
              Exclude Category
            </Button>
          </div>
        </div>
      ) : null}

      {/* Active Manual Selections & Custom Term Matches */}
      {manualSelections.length > 0 ? (
        <div className="nv-surface-subtle space-y-2 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="nv-text-label">
              Manual Redactions &amp; Custom Terms ({manualSelections.length})
            </span>
            <Badge tone="accent">Included in Sanitization</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {manualSelections.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
              >
                <span>
                  {item.label} [{item.startIndex}..{item.endIndex}]
                </span>
                {item.source === 'selection' ? (
                  <button
                    type="button"
                    aria-label={`Remove manual redaction [${item.startIndex}..${item.endIndex}]`}
                    onClick={() => onRemoveManualSelection(item.id)}
                    className="cursor-pointer rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--status-danger-text)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ) : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <EntityCategoryTabs
        tabs={categoryTabs}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        validationFilter={validationFilter}
        onValidationFilterChange={setValidationFilter}
        sourceFilter={sourceFilter}
        onSourceFilterChange={setSourceFilter}
      />

      {scanResult === null ? (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-8 text-center">
          <p className="nv-text-label">Waiting for Input</p>
          <p className="nv-text-secondary mx-auto mt-1.5 max-w-lg">
            Type or paste text in Original Content above to automatically detect and classify
            entities in real time.
          </p>
        </div>
      ) : filteredRows.length > 0 ? (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)]">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
                <th className="px-3 py-3 font-medium">Include</th>
                <th className="px-4 py-3 font-medium">Entity Type</th>
                <th className="px-4 py-3 font-medium">Safe Preview</th>
                <th className="px-4 py-3 font-medium">Position &amp; Occ.</th>
                <th className="px-4 py-3 font-medium">Validation</th>
                <th className="px-4 py-3 font-medium">Selection State</th>
                <th className="px-4 py-3 font-medium">Replacement</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider-subtle)]">
              {filteredRows.map((row, rowIdx) => {
                const isSelectedRow = row.id === activeEntityId;
                const selState = getEntitySelectionState(row, selectionBuckets);
                const isChecked = selState === 'selected';
                const replacementPreview = replacementMap.get(row.id);
                const stateBadge = getSelectionStatusBadge(selState, replacementPreview !== undefined);

                return (
                  <tr
                    key={row.id}
                    onClick={() => onInspectEntity(row)}
                    style={{ animationDelay: `${Math.min(rowIdx * 24, 240)}ms` }}
                    className={cn(
                      'nv-swap-enter cursor-pointer transition-colors duration-[var(--duration-fast)]',
                      isSelectedRow
                        ? 'bg-[var(--accent-surface)]'
                        : selState === 'excluded'
                          ? 'opacity-70 hover:bg-[var(--bg-surface-elevated)]'
                          : 'hover:bg-[var(--bg-surface-elevated)]',
                    )}
                  >
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isChecked}
                        aria-label={`${isChecked ? 'Exclude' : 'Select'} ${row.entityLabel} at line ${row.lineNumber}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleEntity(row);
                        }}
                        className="flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded text-[var(--copper-bright)] hover:bg-white/5"
                      >
                        {isChecked ? (
                          <CheckSquare className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Square className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="nv-text-label">{row.entityLabel}</span>
                        <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                          {row.id}
                          {row.subCategoryDetail ? ` · ${row.subCategoryDetail}` : ''}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-primary)]">
                      {row.safeDisplayValue}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                      L{row.lineNumber}:C{row.columnStart} ({row.occurrenceIndex}/{row.occurrenceTotal})
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={getValidationBadgeTone(row.validationStatus)}>
                        {row.validationStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={stateBadge.tone}>{stateBadge.label}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {replacementPreview ? (
                        <span className="text-[var(--status-success-text)]">
                          {replacementPreview}
                        </span>
                      ) : (
                        <span className="text-[var(--text-secondary)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(event) => {
                          event.stopPropagation();
                          onInspectEntity(row);
                        }}
                      >
                        Inspect
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-6 text-center">
          <p className="nv-text-label">No Matching Entities</p>
          <p className="nv-text-meta mt-1">
            {entities.length === 0
              ? 'No sensitive identifiers matched under the active detection configuration.'
              : 'Adjust the category tabs, search query, or status filters to view detected matches.'}
          </p>
        </div>
      )}

      {/* Rejected Candidates Diagnostic Panel */}
      {showRejected && rejected.length > 0 ? (
        <div className="nv-swap-enter space-y-3 border-t border-[var(--divider-subtle)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="nv-text-label text-[var(--status-warning-text)]">
              Rejected Candidates (False-Positive &amp; Checksum Safeguards)
            </p>
            <Badge tone="warning">{rejected.length} Rejected</Badge>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {rejected.map((item) => (
              <div
                key={item.id}
                className="nv-surface-subtle flex flex-col justify-between gap-1.5 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="nv-text-label">
                    {item.entityLabel} ·{' '}
                    <code className="font-mono text-xs text-[var(--text-secondary)]">
                      {item.safeDisplayValue}
                    </code>
                  </span>
                  <Badge tone="danger">{item.validationStatus}</Badge>
                </div>
                <p className="nv-text-meta">
                  Offset [{item.startIndex}..{item.endIndex}] — {item.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
