import { useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ShieldAlert,
  Square,
} from 'lucide-react';
import type { DetectedEntity } from '../../features/detection/types/detection.ts';
import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  DocumentSanitizedCsvResult,
} from '../../features/documents/types/document.ts';
import type { SanitizationMode } from '../../features/sanitization/types/redaction.ts';
import {
  getSelectionStatusBadge,
  getValidationBadgeTone,
} from '../../lib/sanitizationLabels.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

const CSV_ROWS_PER_PAGE = 50;

export interface CsvDocumentSplitPreviewProps {
  selectedMode: SanitizationMode;
  csvData: CsvDocumentData;
  csvMatches: ReadonlyArray<CsvCellEntityMatch>;
  csvSanitized: DocumentSanitizedCsvResult | null;
  activeCsvEntityId: string | null;
  onToggleCsvMatch: (matchId: string) => void;
  onApproveAllCsvReview: () => void;
  onSelectAllCsvMatches: () => void;
  onExcludeAllCsvMatches: () => void;
  onInspectCsvEntity: (entity: DetectedEntity) => void;
}

export function CsvDocumentSplitPreview({
  selectedMode,
  csvData,
  csvMatches,
  csvSanitized,
  activeCsvEntityId,
  onToggleCsvMatch,
  onApproveAllCsvReview,
  onSelectAllCsvMatches,
  onExcludeAllCsvMatches,
  onInspectCsvEntity,
}: CsvDocumentSplitPreviewProps) {
  const [csvViewTab, setCsvViewTab] = useState<'sanitized' | 'original' | 'detections'>('sanitized');
  const [csvPage, setCsvPage] = useState(0);

  const activeTab = csvViewTab === 'sanitized' && !csvSanitized ? 'original' : csvViewTab;

  const totalPages = Math.max(1, Math.ceil(csvData.rows.length / CSV_ROWS_PER_PAGE));
  const safePage = Math.min(csvPage, totalPages - 1);
  const startRow = safePage * CSV_ROWS_PER_PAGE;
  const endRow = Math.min(csvData.rows.length, startRow + CSV_ROWS_PER_PAGE);
  const malformedSet = new Set(csvData.malformedRowIndices);

  const activeRowsSource =
    activeTab === 'sanitized' && csvSanitized ? csvSanitized.sanitizedRows : csvData.rows;
  const activeHeaders =
    activeTab === 'sanitized' && csvSanitized
      ? csvSanitized.sanitizedHeaderCells
      : csvData.headerCells;

  const pageRows = activeRowsSource.slice(startRow, endRow);
  const reviewMatchesCount = csvMatches.filter((m) => m.selectionState === 'requires_review').length;

  return (
    <Card className="nv-swap-enter space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider-subtle)] pb-4">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <h3 className="nv-text-section">CSV Document &amp; Cell Preview</h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="CSV preview mode">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sanitized'}
            disabled={!csvSanitized}
            onClick={() => setCsvViewTab('sanitized')}
            className={cn(
              'cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 font-mono text-xs disabled:cursor-not-allowed disabled:opacity-50',
              activeTab === 'sanitized'
                ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
            )}
          >
            Sanitized CSV
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'original'}
            onClick={() => setCsvViewTab('original')}
            className={cn(
              'cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 font-mono text-xs',
              activeTab === 'original'
                ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
            )}
          >
            Original CSV
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'detections'}
            onClick={() => setCsvViewTab('detections')}
            className={cn(
              'cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 font-mono text-xs',
              activeTab === 'detections'
                ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
            )}
          >
            Cell Detections ({csvMatches.length})
          </button>
        </div>
      </div>

      {activeTab === 'detections' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="nv-text-meta">
              Cell-local detection coordinates keep row/column locations distinct from cell-local
              character offsets.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {reviewMatchesCount > 0 ? (
                <Button variant="secondary" size="sm" onClick={onApproveAllCsvReview}>
                  Approve {reviewMatchesCount} Review Item(s)
                </Button>
              ) : null}
              <Button variant="secondary" size="sm" onClick={onSelectAllCsvMatches}>
                Select All
              </Button>
              <Button variant="ghost" size="sm" onClick={onExcludeAllCsvMatches}>
                Exclude All
              </Button>
            </div>
          </div>

          {csvMatches.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-6 text-center">
              <p className="nv-text-secondary">
                No PII cell detections recorded yet. Click Scan Document to inspect selected CSV
                columns.
              </p>
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)]">
              <table className="w-full min-w-[780px] border-collapse text-left">
                <thead className="sticky top-0 z-10 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)]">
                  <tr>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Include
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Cell Location
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Entity Type
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Cell Offsets
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Validation
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Status
                    </th>
                    <th className="px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--divider-subtle)]">
                  {csvMatches.slice(0, 200).map((match) => {
                    const selBadge = getSelectionStatusBadge(match.selectionState);
                    const checked = match.selectionState === 'selected';
                    const isActive = match.entity.id === activeCsvEntityId;
                    return (
                      <tr
                        key={match.id}
                        className={cn(
                          'nv-transition-interactive',
                          isActive
                            ? 'bg-[var(--accent-surface)]'
                            : 'hover:bg-[var(--bg-surface-subtle)]',
                        )}
                      >
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            disabled={match.selectionState === 'invalid'}
                            onClick={() => onToggleCsvMatch(match.id)}
                            aria-label={`Toggle ${match.entity.entityLabel} at ${match.cellReference}`}
                            className="cursor-pointer text-[var(--copper-bright)] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {checked ? (
                              <CheckSquare className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Square className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[var(--text-primary)]">
                          {match.cellReference}
                        </td>
                        <td className="px-3 py-2 text-xs text-[var(--text-primary)]">
                          {match.entity.entityLabel}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[var(--text-secondary)]">
                          [{match.entity.startIndex}..{match.entity.endIndex}]
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={getValidationBadgeTone(match.entity.validationStatus)}>
                            {match.entity.validationStatus}
                          </Badge>
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={selBadge.tone}>{selBadge.label}</Badge>
                        </td>
                        <td className="px-3 py-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onInspectCsvEntity(match.entity)}
                            className="min-h-7 px-2 py-0.5 text-xs"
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
          )}
          {csvMatches.length > 200 ? (
            <p className="nv-text-meta font-mono">
              Showing first 200 cell detections in list; all {csvMatches.length} detections apply
              when sanitizing and exporting.
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[var(--text-secondary)]">
              Previewing rows {csvData.rows.length === 0 ? 0 : startRow + 1}–{endRow} of{' '}
              {csvData.totalRows.toLocaleString()} total row(s) · Download serializes the full
              validated dataset
            </span>
            {totalPages > 1 ? (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage === 0}
                  onClick={() => setCsvPage((p) => Math.max(0, p - 1))}
                  className="min-h-8 px-2"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </Button>
                <span className="font-mono text-xs text-[var(--text-secondary)]">
                  Page {safePage + 1}/{totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setCsvPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="min-h-8 px-2"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>

          <div className="max-h-[460px] overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)]">
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)]">
                <tr>
                  <th className="border-r border-[var(--divider-subtle)] px-3 py-2.5 font-mono text-[0.75rem] uppercase text-[var(--text-secondary)]">
                    Row
                  </th>
                  {csvData.columns.map((col) => {
                    const headerCellKey = `H:${col.columnIndex}`;
                    const headerWasModified =
                      activeTab === 'sanitized' &&
                      Boolean(csvSanitized?.replacedByCellKey[headerCellKey]);
                    const headerText = csvData.hasHeaderRow
                      ? (activeHeaders[col.columnIndex] ?? col.displayName)
                      : col.displayName;
                    return (
                      <th
                        key={col.columnIndex}
                        className={cn(
                          'border-r border-[var(--divider-subtle)] px-3 py-2.5 font-mono text-[0.75rem] last:border-r-0',
                          headerWasModified
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)]'
                            : col.selectedForScan
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]',
                        )}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[var(--copper-bright)]">#{col.columnIndex + 1}</span>
                          <span>{headerText || col.displayName}</span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider-subtle)]">
                {pageRows.map((row, localIdx) => {
                  const rowIdx = startRow + localIdx;
                  const displayRowNum = csvData.hasHeaderRow ? rowIdx + 2 : rowIdx + 1;
                  const isMalformedRow = malformedSet.has(rowIdx);

                  return (
                    <tr
                      key={rowIdx}
                      className={cn(
                        isMalformedRow
                          ? 'bg-[var(--status-danger-bg)]/40'
                          : 'hover:bg-[var(--bg-surface-subtle)]/70',
                      )}
                    >
                      <td className="border-r border-[var(--divider-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1">
                          <span>{displayRowNum}</span>
                          {isMalformedRow ? (
                            <span title="Malformed quoting row skipped during cell transform">
                              <ShieldAlert
                                className="h-3.5 w-3.5 text-[var(--status-danger-text)]"
                                aria-hidden="true"
                              />
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {csvData.columns.map((col) => {
                        const cellVal = row[col.columnIndex] ?? '';
                        const cellKey = `R:${rowIdx}:${col.columnIndex}`;
                        const wasModified =
                          activeTab === 'sanitized' &&
                          Boolean(csvSanitized?.replacedByCellKey[cellKey]);
                        const isEmpty = cellVal.length === 0;

                        return (
                          <td
                            key={col.columnIndex}
                            className={cn(
                              'max-w-[260px] border-r border-[var(--divider-subtle)] px-3 py-2 align-top font-mono text-xs whitespace-pre-wrap break-words last:border-r-0',
                              wasModified
                                ? selectedMode === 'pseudonymize'
                                  ? 'bg-[var(--accent-surface)] font-medium text-[var(--copper-bright)]'
                                  : 'bg-[var(--status-success-bg)] font-medium text-[var(--status-success-text)]'
                                : isEmpty
                                  ? 'italic text-[var(--text-secondary)]'
                                  : 'text-[var(--text-primary)]',
                            )}
                          >
                            {isEmpty ? '∅ empty' : cellVal}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {csvData.malformedRowIndices.length > 0 ? (
            <div className="flex items-center gap-2 font-mono text-xs text-[var(--status-warning-text)]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {csvData.malformedRowIndices.length} malformed row(s) flagged above — see Row
                Error Reporting below before export.
              </span>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  );
}
