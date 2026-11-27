import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Lock,
  Settings2,
  Trash2,
} from 'lucide-react';
import {
  computeAuditAggregates,
  filterAuditOperations,
  generateConsolidatedAuditReport,
} from '../../features/audit/export/auditReportGenerator.ts';
import type {
  AuditReportFormat,
  AuditSourceType,
  UnifiedAuditOperation,
} from '../../features/audit/types/audit.ts';
import { triggerBrowserFileDownload } from '../../features/documents/export/documentExporter.ts';
import { useDashboardUI } from '../../features/dashboard/useDashboardUI.ts';
import { parseUnionOption } from '../../lib/sanitizationLabels.ts';
import { cn } from '../../utils/cn.ts';
import { Badge, type BadgeTone } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

function getStatusBadgeTone(status: UnifiedAuditOperation['status']): BadgeTone {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'PARTIAL':
      return 'warning';
    case 'FAILED':
      return 'danger';
    case 'CANCELLED':
      return 'neutral';
  }
}

export function ConsolidatedAuditPanel() {
  const {
    unifiedOperations,
    auditPersistenceOptIn,
    auditRetentionNotice,
    setAuditPersistenceOptIn,
    deleteAuditOperation,
    clearAllAuditHistory,
    recordUnifiedAuditEvent,
  } = useDashboardUI();

  const [sourceFilter, setSourceFilter] = useState<'all' | AuditSourceType>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [showConfigLog, setShowConfigLog] = useState(false);
  const [reportNotice, setReportNotice] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);

  const filteredOperations = useMemo(
    () =>
      filterAuditOperations(unifiedOperations, {
        sourceFilter,
        startDate,
        endDate,
      }),
    [endDate, sourceFilter, startDate, unifiedOperations],
  );

  const aggregates = useMemo(
    () => computeAuditAggregates(filteredOperations),
    [filteredOperations],
  );

  const inspectedOperation = useMemo(() => {
    if (filteredOperations.length === 0) {
      return null;
    }
    if (selectedOperationId) {
      const found = filteredOperations.find((op) => op.operationId === selectedOperationId);
      if (found) {
        return found;
      }
    }
    return filteredOperations[0] ?? null;
  }, [filteredOperations, selectedOperationId]);

  const handleExportReport = (
    format: AuditReportFormat,
    singleOperationId?: string,
  ) => {
    setReportError(null);
    setReportNotice(null);

    const generated = generateConsolidatedAuditReport({
      operations: unifiedOperations,
      filters: {
        sourceFilter,
        startDate,
        endDate,
        operationId: singleOperationId,
      },
      format,
    });

    if ('error' in generated) {
      setReportError(generated.error);
      return;
    }

    try {
      triggerBrowserFileDownload({
        blob: generated.blob,
        fileName: generated.fileName,
        mimeType: generated.mimeType,
        byteLength: generated.blob.size,
        serializedContent: generated.serializedContent,
        formulaFindings: [],
        formulaPolicyApplied: 'safe_prefix_neutralize',
        isPartialExport: false,
      });

      setReportNotice(
        `Export initiated: ${generated.fileName} (${generated.operationCount} operation record${generated.operationCount === 1 ? '' : 's'}, privacy-safe metadata only).`,
      );

      recordUnifiedAuditEvent({
        kind: 'report_generated',
        title: `${format.toUpperCase()} Audit Report Generated`,
        description: `Exported ${generated.operationCount} non-sensitive operation record(s) as ${format.toUpperCase()}.`,
        sourceType: 'system',
        status: 'success',
        operationId: singleOperationId,
      });
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Failed to initiate report download in browser.',
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Unified Metrics Breakdown */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider-subtle)] pb-4">
          <div className="flex items-center gap-2.5">
            <ClipboardList className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <div>
              <h3 className="nv-text-section">Consolidated Processing &amp; Audit Summary</h3>
              <p className="nv-text-meta">
                Combines verified raw-text, TXT, and CSV operations using privacy-safe aggregate
                metadata only.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={aggregates.totalOperations > 0 ? 'accent' : 'neutral'}>
              {aggregates.totalOperations} Operation{aggregates.totalOperations === 1 ? '' : 's'}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConfigLog((p) => !p)}
              aria-expanded={showConfigLog}
            >
              <Settings2 className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>{showConfigLog ? 'Hide Config Log' : 'Processing Config Log'}</span>
            </Button>
          </div>
        </div>

        {/* Metrics Grid keeping Unique vs Occurrences vs Documents vs Operations distinct */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Total Operations</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.totalOperations}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Raw Text Ops</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.rawTextOperations}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">TXT File Ops</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.txtOperations}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">CSV File Ops</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.csvOperations}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Detected Matches</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.totalDetectedOccurrences}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Unique Entities (Sum)</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--copper-bright)] tabular-nums">
              {aggregates.summedUniqueEntitiesPerOperation}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Sanitized Occurrences</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--status-success-text)] tabular-nums">
              {aggregates.totalSanitizedOccurrences}
            </span>
          </div>
          <div className="nv-surface-subtle p-3">
            <span className="nv-text-meta block">Exported Docs</span>
            <span className="font-[var(--font-heading)] text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {aggregates.exportedDocumentsCount}
            </span>
          </div>
        </div>

        {/* Filters, Report Export Buttons & Privacy Retention Controls */}
        <div className="grid gap-4 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-4 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-3 lg:col-span-6">
            <div className="space-y-1">
              <label htmlFor="audit-source-filter" className="nv-text-meta font-mono uppercase">
                Source Scope
              </label>
              <select
                id="audit-source-filter"
                value={sourceFilter}
                onChange={(e) =>
                  setSourceFilter(
                    parseUnionOption(
                      e.target.value,
                      ['all', 'raw_text', 'txt', 'csv'] as const,
                      'all',
                    ),
                  )
                }
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
              >
                <option value="all">All Sources (Text + TXT + CSV)</option>
                <option value="raw_text">Raw Text Only</option>
                <option value="txt">TXT Documents Only</option>
                <option value="csv">CSV Documents Only</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="audit-start-date" className="nv-text-meta font-mono uppercase">
                Start Date
              </label>
              <input
                id="audit-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="audit-end-date" className="nv-text-meta font-mono uppercase">
                End Date
              </label>
              <input
                id="audit-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-2 lg:col-span-6 lg:justify-end">
            <Button
              variant="secondary"
              size="sm"
              disabled={filteredOperations.length === 0}
              onClick={() => handleExportReport('json')}
            >
              <FileJson className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Export JSON Report</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={filteredOperations.length === 0}
              onClick={() => handleExportReport('txt')}
            >
              <FileText className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Export TXT Summary</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              disabled={filteredOperations.length === 0}
              onClick={() => handleExportReport('csv')}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Export CSV Analytics</span>
            </Button>

            {unifiedOperations.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={clearAllAuditHistory}>
                <Trash2 className="h-3.5 w-3.5 text-[var(--status-danger-text)]" aria-hidden="true" />
                <span>Clear All</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Opt-In Retention Control */}
        <div className="flex flex-col gap-3 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-text)]" aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="nv-text-label">
                Metadata-Only Local History Retention:{' '}
                <span className="font-mono text-[var(--copper-bright)]">
                  {auditPersistenceOptIn ? 'Opted-In (Browser localStorage)' : 'Session Memory Only (Default)'}
                </span>
              </p>
              <p className="nv-text-meta">
                Optional local retention stores non-sensitive counts, modes, and timestamps only.
                Original text, uploaded file contents, filenames, custom terms, and pseudonym
                mappings are never stored.
              </p>
            </div>
          </div>

          <Button
            variant={auditPersistenceOptIn ? 'primary' : 'outline'}
            size="sm"
            aria-pressed={auditPersistenceOptIn}
            onClick={() => setAuditPersistenceOptIn(!auditPersistenceOptIn)}
            className="shrink-0"
          >
            {auditPersistenceOptIn ? 'Disable Persistence' : 'Opt-In Local Retention'}
          </Button>
        </div>

        {auditRetentionNotice ? (
          <p role="status" className="font-mono text-xs text-[var(--status-warning-text)]">
            {auditRetentionNotice}
          </p>
        ) : null}

        {reportNotice ? (
          <p
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 font-mono text-xs text-[var(--status-success-text)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{reportNotice}</span>
          </p>
        ) : null}

        {reportError ? (
          <p
            role="alert"
            className="flex items-center gap-2 font-mono text-xs text-[var(--status-danger-text)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{reportError}</span>
          </p>
        ) : null}

        {/* Operations List + Selected Detail Card */}
        {filteredOperations.length > 0 ? (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="max-h-[360px] overflow-auto rounded-[var(--radius-md)] border border-[var(--border-secondary)] lg:col-span-7">
              <table className="w-full min-w-[600px] border-collapse text-left font-mono text-xs">
                <thead className="sticky top-0 z-10 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)]">
                  <tr>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Operation ID</th>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Time</th>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Source</th>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Mode</th>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Entities</th>
                    <th className="px-3 py-2.5 text-[var(--text-secondary)]">Status</th>
                    <th className="px-3 py-2.5 text-right text-[var(--text-secondary)]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--divider-subtle)]">
                  {filteredOperations.map((op, opIdx) => {
                    const isSelected = inspectedOperation?.operationId === op.operationId;
                    return (
                      <tr
                        key={op.operationId}
                        style={{ animationDelay: `${Math.min(opIdx * 24, 220)}ms` }}
                        onClick={() => setSelectedOperationId(op.operationId)}
                        className={cn(
                          'nv-swap-enter cursor-pointer transition-colors duration-[var(--duration-fast)]',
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
                              setSelectedOperationId(op.operationId);
                            }}
                            className="cursor-pointer rounded text-left font-medium text-[var(--copper-bright)] underline-offset-2 hover:underline"
                          >
                            {op.operationId}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">
                          {op.localDateKey} {op.localTimeLabel}
                        </td>
                        <td className="px-3 py-2 text-[var(--text-primary)]">{op.documentFormat}</td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">
                          {op.configLog.sanitizationMode ?? 'scan_only'}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {op.totalOccurrencesSanitized}/{op.totalOccurrencesDetected} (
                          {op.uniqueEntitiesDetected}u)
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={getStatusBadgeTone(op.status)}>{op.status}</Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Download JSON audit report for ${op.operationId}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleExportReport('json', op.operationId);
                              }}
                              className="min-h-7 px-2"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete operation record ${op.operationId}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteAuditOperation(op.operationId);
                              }}
                              className="min-h-7 px-2 text-[var(--status-danger-text)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Privacy-Safe Selected Operation Details */}
            <div
              key={inspectedOperation?.operationId ?? 'empty-op'}
              className="nv-swap-enter space-y-3 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4 lg:col-span-5"
            >
              {inspectedOperation ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--copper-bright)]">
                      {inspectedOperation.operationId}
                    </span>
                    <Badge tone={getStatusBadgeTone(inspectedOperation.status)}>
                      {inspectedOperation.status}
                    </Badge>
                  </div>

                  <dl className="grid grid-cols-2 gap-2 font-mono text-xs">
                    <div>
                      <dt className="text-[var(--text-secondary)]">Format</dt>
                      <dd className="text-[var(--text-primary)]">{inspectedOperation.documentFormat}</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">Integrity</dt>
                      <dd className="text-[var(--text-primary)]">{inspectedOperation.integrityStatus}</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">Detected / Unique</dt>
                      <dd className="text-[var(--text-primary)]">
                        {inspectedOperation.totalOccurrencesDetected} /{' '}
                        {inspectedOperation.uniqueEntitiesDetected}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">Sanitized / Excluded</dt>
                      <dd className="text-[var(--text-primary)]">
                        {inspectedOperation.totalOccurrencesSanitized} /{' '}
                        {inspectedOperation.excludedOccurrences}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">Duration</dt>
                      <dd className="text-[var(--text-primary)]">{inspectedOperation.durationMs} ms</dd>
                    </div>
                    <div>
                      <dt className="text-[var(--text-secondary)]">Export Initiated</dt>
                      <dd className="text-[var(--text-primary)]">
                        {inspectedOperation.exportInitiated
                          ? `Yes (${inspectedOperation.exportFormat})`
                          : 'No'}
                      </dd>
                    </div>
                  </dl>

                  {inspectedOperation.categoryBreakdown.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 border-t border-[var(--divider-subtle)] pt-2">
                      {inspectedOperation.categoryBreakdown.map((cat) => (
                        <Badge key={cat.category} tone="neutral">
                          {cat.label}: {cat.sanitizedOccurrences}/{cat.detectedOccurrences}
                        </Badge>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2 border-t border-[var(--divider-subtle)] pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportReport('json', inspectedOperation.operationId)}
                    >
                      Single JSON
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleExportReport('txt', inspectedOperation.operationId)}
                    >
                      Single TXT
                    </Button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-6 text-center">
            <p className="nv-text-label">No Audit Operations Recorded in Active Scope</p>
            <p className="nv-text-meta mt-1">
              Run raw-text sanitization or TXT/CSV file processing to inspect unified operations and
              generate downloadable privacy-safe audit reports.
            </p>
          </div>
        )}
      </Card>

      {/* Processing Configuration Log (Explicitly NOT an AI chat log) */}
      {showConfigLog ? (
        <Card className="nv-swap-enter space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-3">
            <div>
              <h4 className="nv-text-subsection">
                Processing Configuration Log (Deterministic Settings Metadata — Not an AI Log)
              </h4>
              <p className="nv-text-meta">
                Records deterministic detector presets, active categories, sanitization modes, CSV
                column indexes, and formula safeguards without raw input text.
              </p>
            </div>
            <Badge tone="neutral">{filteredOperations.length} Entries</Badge>
          </div>

          {filteredOperations.length === 0 ? (
            <p className="nv-text-meta">No configuration entries available yet.</p>
          ) : (
            <ul className="space-y-2">
              {filteredOperations.slice(0, 20).map((op) => (
                <li
                  key={`cfg-${op.operationId}`}
                  className="nv-surface-subtle space-y-1 p-3 font-mono text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--copper-bright)]">
                      {op.operationId} · {op.documentFormat}
                    </span>
                    <span className="text-[var(--text-secondary)]">{op.timestampIso}</span>
                  </div>
                  <p className="text-[var(--text-primary)]">
                    Preset={op.configLog.detectionPreset} · Mode=
                    {op.configLog.sanitizationMode ?? 'scan_only'} · Categories=
                    {op.configLog.enabledCategories.join(', ') || 'mandatory'}
                  </p>
                  {op.sourceType === 'csv' ? (
                    <p className="text-[var(--text-secondary)]">
                      CSV Config: delimiter=&quot;
                      {op.configLog.delimiterUsed === '\t' ? '\\t' : op.configLog.delimiterUsed}
                      &quot; · headerScan={String(Boolean(op.configLog.scanHeadersEnabled))} ·
                      cols=[{op.configLog.selectedColumnIndices?.join(',') ?? ''}] · formulaPolicy=
                      {op.configLog.formulaPolicy}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
