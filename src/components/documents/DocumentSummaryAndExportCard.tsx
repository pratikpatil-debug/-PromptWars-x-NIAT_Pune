import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { FORMULA_INJECTION_DISCLAIMER } from '../../features/documents/export/formulaInjectionGuard.ts';
import { formatByteSize } from '../../features/documents/validation/fileValidator.ts';
import type {
  CsvFormulaPolicy,
  CsvRowIssue,
  DocumentExportBundle,
  DocumentFileMetadata,
  DocumentIntegrityReport,
  DocumentSanitizedCsvResult,
  DocumentSanitizedTxtResult,
  TxtDocumentData,
} from '../../features/documents/types/document.ts';
import type { DetectionEngineResult } from '../../features/detection/types/detection.ts';
import type { SanitizationMode } from '../../features/sanitization/types/redaction.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

const MODE_LABEL: Record<SanitizationMode, string> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
};

export interface DocumentSummaryAndExportCardProps {
  docKind: 'txt' | 'csv';
  metadata: DocumentFileMetadata;
  selectedMode: SanitizationMode;
  txtData: TxtDocumentData | null;
  txtScanResult: DetectionEngineResult | null;
  txtSanitized: DocumentSanitizedTxtResult | null;
  csvSanitized: DocumentSanitizedCsvResult | null;
  rowIssues: ReadonlyArray<CsvRowIssue>;
  integrityReport: DocumentIntegrityReport | null;
  exportBundle: DocumentExportBundle | null;
  formulaPolicy: CsvFormulaPolicy;
  partialExportConfirmed: boolean;
  downloadSuccessMessage: string | null;
  downloadErrorMessage: string | null;
  onChangeFormulaPolicy: (policy: CsvFormulaPolicy) => void;
  onTogglePartialExportConfirm: (confirmed: boolean) => void;
  onDownload: () => void;
}

export function DocumentSummaryAndExportCard({
  docKind,
  metadata,
  selectedMode,
  txtData,
  txtScanResult,
  txtSanitized,
  csvSanitized,
  rowIssues,
  integrityReport,
  exportBundle,
  formulaPolicy,
  partialExportConfirmed,
  downloadSuccessMessage,
  downloadErrorMessage,
  onChangeFormulaPolicy,
  onTogglePartialExportConfirm,
  onDownload,
}: DocumentSummaryAndExportCardProps) {
  const [showFormulaDetails, setShowFormulaDetails] = useState(false);

  const hasSanitizedData =
    (docKind === 'txt' && txtSanitized !== null && !txtSanitized.sanitizationResult.error) ||
    (docKind === 'csv' && csvSanitized !== null);

  if (!hasSanitizedData || !integrityReport || !exportBundle) {
    return null;
  }

  const canDownload =
    integrityReport.passed || (integrityReport.hasPartialIssues && partialExportConfirmed && docKind === 'csv');

  const formulaCount = exportBundle.formulaFindings.length;

  return (
    <div className="nv-swap-enter space-y-5">
      {/* Processing Summary */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--status-success-text)]" aria-hidden="true" />
            <h3 className="nv-text-section">
              {docKind === 'txt' ? 'TXT Processing Summary' : 'CSV Processing Summary'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{MODE_LABEL[selectedMode]}</Badge>
            <Badge tone={integrityReport.passed ? 'success' : 'warning'}>
              {integrityReport.passed ? 'Integrity Verified' : 'Review Issues Before Export'}
            </Badge>
          </div>
        </div>

        {docKind === 'txt' && txtData && txtSanitized ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Original Chars</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {txtData.charCount.toLocaleString()}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Detected Occurrences</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {txtScanResult?.totalOccurrences ?? 0}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Unique Entities</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--copper-bright)] tabular-nums">
                {txtSanitized.sanitizationResult.summary.uniqueEntitiesSanitized}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Sanitized Occurrences</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-success-text)] tabular-nums">
                {txtSanitized.sanitizationResult.summary.totalSanitizedOccurrences}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Excluded / Review</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-secondary)] tabular-nums">
                {txtSanitized.excludedOccurrences} / {txtSanitized.requiresReviewOccurrences}
              </span>
            </div>
          </div>
        ) : csvSanitized ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Rows (Processed / Total)</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {csvSanitized.processedRowsCount} /{' '}
                {csvSanitized.processedRowsCount + csvSanitized.skippedRowsCount}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Inspected Cells</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {csvSanitized.totalInspectedCells.toLocaleString()}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Detected Occurrences</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {csvSanitized.totalDetectedOccurrences}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Unique Entities</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--copper-bright)] tabular-nums">
                {csvSanitized.uniqueEntities}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Sanitized Cells</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-success-text)] tabular-nums">
                {csvSanitized.sanitizedCellCount}
              </span>
            </div>
            <div className="nv-surface-subtle p-3.5">
              <span className="nv-text-meta block">Malformed / Skipped Rows</span>
              <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-warning-text)] tabular-nums">
                {csvSanitized.failedRowsCount}
              </span>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Row-Level Issues Reporting (when applicable) */}
      {docKind === 'csv' && rowIssues.length > 0 ? (
        <Card className="space-y-3 border-[var(--status-warning-border)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileWarning className="h-4 w-4 text-[var(--status-warning-text)]" aria-hidden="true" />
              <h4 className="nv-text-subsection">CSV Row-Level Parsing &amp; Integrity Issues</h4>
            </div>
            <Badge tone="warning">{rowIssues.length} Row Notice(s)</Badge>
          </div>

          <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {rowIssues.slice(0, 20).map((issue) => (
              <li
                key={issue.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs"
              >
                <span className="text-[var(--text-primary)]">
                  Row {issue.rowNumber} ({issue.issueType}): {issue.message}
                </span>
                <Badge tone={issue.processingStatus === 'FAILED' ? 'danger' : 'warning'}>
                  {issue.processingStatus}
                </Badge>
              </li>
            ))}
          </ul>

          {integrityReport.hasPartialIssues ? (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning-text)]">
              <input
                type="checkbox"
                checked={partialExportConfirmed}
                onChange={(e) => onTogglePartialExportConfirm(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--copper-bright)]"
              />
              <span>
                Allow explicit <strong>Partial Export</strong> omitting{' '}
                {csvSanitized?.failedRowsCount ?? 0} malformed row(s). The exported file will be
                explicitly named with <code>_partial_sanitized.csv</code> rather than presenting a
                partial output as fully processed.
              </span>
            </label>
          ) : null}
        </Card>
      ) : null}

      {/* Integrity Verification + Formula Safety + Explicit Download */}
      <Card className="space-y-5 border-[var(--border-strong)]">
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Integrity Checks */}
          <div className="space-y-3">
            <h4 className="nv-text-subsection">Output Integrity Verification</h4>
            <ul className="space-y-2">
              {integrityReport.checks.map((check) => (
                <li
                  key={check.id}
                  className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-2.5 text-xs"
                >
                  {check.passed ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-danger-text)]"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-medium text-[var(--text-primary)]">{check.label}</p>
                    <p className="nv-text-meta font-mono">{check.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Export Readiness & Formula Protection */}
          <div className="flex flex-col justify-between gap-4">
            {docKind === 'csv' ? (
              <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
                    <h4 className="nv-text-label font-semibold">CSV Formula-Injection Protection</h4>
                  </div>
                  <Badge tone={formulaCount > 0 ? 'warning' : 'success'}>
                    {formulaCount} Suspicious Cell{formulaCount === 1 ? '' : 's'}
                  </Badge>
                </div>

                <div className="flex flex-col gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
                    <input
                      type="radio"
                      name="csvFormulaPolicy"
                      checked={formulaPolicy === 'safe_prefix_neutralize'}
                      onChange={() => onChangeFormulaPolicy('safe_prefix_neutralize')}
                      className="accent-[var(--copper-bright)]"
                    />
                    <span>Safe Export Mode (Default) — prefix suspicious formulas with &apos;</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--status-warning-text)]">
                    <input
                      type="radio"
                      name="csvFormulaPolicy"
                      checked={formulaPolicy === 'preserve_raw_with_warning'}
                      onChange={() => onChangeFormulaPolicy('preserve_raw_with_warning')}
                      className="accent-[var(--copper-bright)]"
                    />
                    <span>Preserve raw cell prefixes (spreadsheets may execute formulas)</span>
                  </label>
                </div>

                <p className="nv-text-meta">{FORMULA_INJECTION_DISCLAIMER}</p>

                {formulaCount > 0 ? (
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowFormulaDetails((p) => !p)}
                      className="min-h-7 px-2 py-0.5 text-xs"
                    >
                      {showFormulaDetails ? 'Hide' : 'Inspect'} {formulaCount} Flagged Cell(s)
                    </Button>
                    {showFormulaDetails ? (
                      <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto font-mono text-[0.75rem]">
                        {exportBundle.formulaFindings.slice(0, 15).map((finding) => (
                          <li
                            key={finding.id}
                            className="rounded border border-[var(--border-secondary)] px-2 py-1 text-[var(--text-secondary)]"
                          >
                            {finding.cellReference} (prefix {finding.prefixChar})
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4">
                <h4 className="nv-text-label font-semibold">TXT Export Preservation</h4>
                <p className="nv-text-meta">
                  Re-encodes sanitized output strictly in-browser preserving{' '}
                  {metadata.selectedEncoding.toUpperCase()} and original line endings without
                  overwriting your original uploaded file.
                </p>
              </div>
            )}

            {/* Explicit Download Action Box */}
            <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="nv-text-label font-semibold">Ready Export Target</p>
                  <p className="font-mono text-xs text-[var(--copper-bright)]">
                    {exportBundle.fileName} · {exportBundle.mimeType} ·{' '}
                    {formatByteSize(exportBundle.byteLength)}
                  </p>
                </div>

                <Button variant="primary" size="md" disabled={!canDownload} onClick={onDownload}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {exportBundle.isPartialExport
                      ? `Download Partial .${docKind.toUpperCase()}`
                      : `Download Sanitized .${docKind.toUpperCase()}`}
                  </span>
                </Button>
              </div>

              {!canDownload ? (
                <p className="flex items-center gap-1.5 font-mono text-xs text-[var(--status-warning-text)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Confirm partial export checkbox or fix failing integrity checks before
                    downloading.
                  </span>
                </p>
              ) : null}

              {downloadSuccessMessage ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="nv-swap-enter font-mono text-xs text-[var(--status-success-text)]"
                >
                  {downloadSuccessMessage}
                </p>
              ) : null}

              {downloadErrorMessage ? (
                <p role="alert" className="font-mono text-xs text-[var(--status-danger-text)]">
                  {downloadErrorMessage}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
