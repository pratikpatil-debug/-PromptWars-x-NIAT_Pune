import { useState } from 'react';
import { ChevronDown, ChevronUp, Columns3 } from 'lucide-react';
import type { CsvDocumentData } from '../../features/documents/types/document.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

export interface CsvColumnSelectorProps {
  csvData: CsvDocumentData;
  isBusy: boolean;
  onToggleColumn: (columnIndex: number) => void;
  onSelectAllColumns: () => void;
  onDeselectAllColumns: () => void;
  onToggleScanHeaders: () => void;
  onToggleHasHeaderRow: () => void;
}

export function CsvColumnSelector({
  csvData,
  isBusy,
  onToggleColumn,
  onSelectAllColumns,
  onDeselectAllColumns,
  onToggleScanHeaders,
  onToggleHasHeaderRow,
}: CsvColumnSelectorProps) {
  const [expanded, setExpanded] = useState(false);

  const selectedCount = csvData.columns.filter((c) => c.selectedForScan).length;

  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Columns3 className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <h3 className="nv-text-section">CSV Column &amp; Header Policy</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={selectedCount > 0 ? 'accent' : 'warning'}>
            {selectedCount} of {csvData.columns.length} Columns Selected
          </Badge>
          <Badge tone={csvData.scanHeadersEnabled ? 'warning' : 'neutral'}>
            {csvData.scanHeadersEnabled ? 'Scanning Header + Data' : 'Scan Data Cells Only'}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span>{expanded ? 'Collapse Columns' : 'Select Columns & Headers'}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {!expanded ? (
        <p className="nv-text-meta">
          Default scans all data columns while preserving headers untouched. Expand to exclude
          non-PII columns or opt into header scanning.
        </p>
      ) : (
        <div className="nv-swap-enter space-y-4 border-t border-[var(--divider-subtle)] pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={csvData.hasHeaderRow}
                  onChange={onToggleHasHeaderRow}
                  className="h-4 w-4 accent-[var(--copper-bright)]"
                />
                <span>First row contains column headers</span>
              </label>

              <label
                className={cn(
                  'flex items-center gap-2 text-xs',
                  csvData.hasHeaderRow
                    ? 'cursor-pointer text-[var(--text-primary)]'
                    : 'cursor-not-allowed text-[var(--text-muted)]',
                )}
              >
                <input
                  type="checkbox"
                  disabled={isBusy || !csvData.hasHeaderRow}
                  checked={csvData.scanHeadersEnabled}
                  onChange={onToggleScanHeaders}
                  className="h-4 w-4 accent-[var(--copper-bright)]"
                />
                <span>Scan column headers for PII (off by default)</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" disabled={isBusy} onClick={onSelectAllColumns}>
                Select All
              </Button>
              <Button variant="ghost" size="sm" disabled={isBusy} onClick={onDeselectAllColumns}>
                Deselect All
              </Button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {csvData.columns.map((col) => (
              <label
                key={col.columnIndex}
                className={cn(
                  'nv-transition-interactive flex cursor-pointer items-start justify-between gap-2 rounded-[var(--radius-sm)] border p-3',
                  col.selectedForScan
                    ? 'border-[var(--border-strong)] bg-[var(--accent-surface)]'
                    : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] opacity-75',
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[0.6875rem] text-[var(--copper-bright)]">
                      #{col.columnIndex + 1}
                    </span>
                    <span className="nv-text-label truncate" title={col.displayName}>
                      {col.displayName}
                    </span>
                    {col.isDuplicateHeader ? (
                      <Badge tone="warning">Duplicate Header</Badge>
                    ) : null}
                  </div>
                  <p className="nv-text-meta font-mono">
                    {col.nonEmptyRowCount} non-empty row{col.nonEmptyRowCount === 1 ? '' : 's'} ·{' '}
                    {col.selectedForScan ? 'Scheduled' : 'Excluded'}
                  </p>
                </div>

                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={col.selectedForScan}
                  onChange={() => onToggleColumn(col.columnIndex)}
                  aria-label={`Include column ${col.displayName} (index ${col.columnIndex + 1})`}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--copper-bright)]"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
