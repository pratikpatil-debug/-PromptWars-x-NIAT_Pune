import { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  SlidersHorizontal,
} from 'lucide-react';
import { SUPPORTED_CSV_DELIMITERS } from '../../features/documents/csv/csvParser.ts';
import { formatByteSize } from '../../features/documents/validation/fileValidator.ts';
import type {
  CsvDelimiterOption,
  CsvDocumentData,
  DocumentFileMetadata,
  DocumentLifecycleState,
  SupportedTextEncoding,
  TxtDocumentData,
} from '../../features/documents/types/document.ts';
import { Badge, type BadgeTone } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

export interface DocumentMetadataCardProps {
  metadata: DocumentFileMetadata;
  lifecycleState: DocumentLifecycleState;
  txtData: TxtDocumentData | null;
  csvData: CsvDocumentData | null;
  isBusy: boolean;
  onChangeEncoding: (encoding: SupportedTextEncoding) => void;
  onChangeDelimiter: (delimiter: CsvDelimiterOption) => void;
}

const ENCODING_OPTIONS: ReadonlyArray<{ value: SupportedTextEncoding; label: string }> = [
  { value: 'utf-8', label: 'UTF-8' },
  { value: 'utf-8-bom', label: 'UTF-8 (BOM)' },
  { value: 'utf-16le', label: 'UTF-16 LE' },
  { value: 'utf-16be', label: 'UTF-16 BE' },
];

const LIFECYCLE_BADGE: Record<DocumentLifecycleState, { label: string; tone: BadgeTone }> = {
  IDLE: { label: 'Idle', tone: 'neutral' },
  FILE_SELECTED: { label: 'File Selected', tone: 'neutral' },
  VALIDATING: { label: 'Validating...', tone: 'accent' },
  READING: { label: 'Reading Locally...', tone: 'accent' },
  PARSING: { label: 'Parsing...', tone: 'accent' },
  NEEDS_USER_CONFIRMATION: { label: 'NEEDS USER CONFIRMATION', tone: 'warning' },
  READY_TO_SCAN: { label: 'Ready to Scan', tone: 'accent' },
  SCANNING: { label: 'Scanning...', tone: 'accent' },
  REVIEW_REQUIRED: { label: 'Review Required', tone: 'warning' },
  READY_TO_SANITIZE: { label: 'Ready to Sanitize', tone: 'accent' },
  SANITIZING: { label: 'Sanitizing...', tone: 'accent' },
  VERIFYING: { label: 'Verifying Output...', tone: 'accent' },
  READY_TO_EXPORT: { label: 'Ready for Download', tone: 'success' },
  DOWNLOADING: { label: 'Preparing Blob...', tone: 'accent' },
  COMPLETED: { label: 'Export Initiated', tone: 'success' },
  WARNING: { label: 'Partial Warning', tone: 'warning' },
  FAILED: { label: 'Failed', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'warning' },
};

export function DocumentMetadataCard({
  metadata,
  lifecycleState,
  txtData,
  csvData,
  isBusy,
  onChangeEncoding,
  onChangeDelimiter,
}: DocumentMetadataCardProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const badge = LIFECYCLE_BADGE[lifecycleState];
  const needsDelimiterConfirmation =
    csvData !== null && csvData.delimiterConfidence === 'ambiguous';
  const showAdvanced =
    advancedOpen || metadata.hasEncodingError || needsDelimiterConfirmation;

  const delimiterLabel =
    SUPPORTED_CSV_DELIMITERS.find((d) => d.value === csvData?.delimiter)?.label ?? 'Comma (,)';
  const selectedColumnCount =
    csvData?.columns.filter((col) => col.selectedForScan).length ?? 0;

  return (
    <Card className="nv-swap-enter space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <FileCheck2 className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <h3 className="nv-text-section">Document Inspection &amp; Metadata</h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={metadata.validationStatus === 'VALID' ? 'success' : metadata.validationStatus === 'NEEDS_CONFIRMATION' ? 'warning' : 'danger'}>
            {metadata.validationStatus === 'VALID'
              ? 'File Valid'
              : metadata.validationStatus === 'NEEDS_CONFIRMATION'
                ? 'NEEDS USER CONFIRMATION'
                : 'Validation Error'}
          </Badge>
          <Badge tone={badge.tone}>{badge.label}</Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setAdvancedOpen((prev) => !prev)}
            aria-expanded={showAdvanced}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Encoding / Delimiter</span>
            {showAdvanced ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {/* Metadata Summary Grid */}
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="nv-surface-subtle p-3">
          <dt className="nv-text-meta">Filename &amp; Type</dt>
          <dd className="mt-0.5 truncate font-mono text-xs text-[var(--text-primary)]" title={metadata.fileName}>
            {metadata.fileName} (.{metadata.extension || 'unknown'})
          </dd>
        </div>

        <div className="nv-surface-subtle p-3">
          <dt className="nv-text-meta">Size &amp; MIME</dt>
          <dd className="mt-0.5 truncate font-mono text-xs text-[var(--text-primary)]">
            {formatByteSize(metadata.fileSizeBytes)} · {metadata.mimeType}
          </dd>
        </div>

        <div className="nv-surface-subtle p-3">
          <dt className="nv-text-meta">Encoding</dt>
          <dd className="mt-0.5 font-mono text-xs text-[var(--text-primary)]">
            {metadata.selectedEncoding.toUpperCase()}
            {metadata.bomDetected !== 'none' ? ` (BOM detected)` : ''}
          </dd>
        </div>

        {txtData ? (
          <div className="nv-surface-subtle p-3">
            <dt className="nv-text-meta">TXT Structure</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--text-primary)]">
              {txtData.charCount.toLocaleString()} chars · {txtData.lineCount.toLocaleString()} lines (
              {txtData.lineEndingStyle})
            </dd>
          </div>
        ) : csvData ? (
          <div className="nv-surface-subtle p-3">
            <dt className="nv-text-meta">CSV Dimensions &amp; Delimiter</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--text-primary)]">
              {csvData.totalRows.toLocaleString()} rows × {csvData.totalColumns} cols ({selectedColumnCount} selected) · {delimiterLabel}
            </dd>
          </div>
        ) : (
          <div className="nv-surface-subtle p-3">
            <dt className="nv-text-meta">Structure Status</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--status-warning-text)]">
              Awaiting valid decode
            </dd>
          </div>
        )}
      </dl>

      {/* Ambiguous Delimiter Notice */}
      {needsDelimiterConfirmation ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--status-warning-text)]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Delimiter detection is ambiguous. Confirm the active delimiter below so columns split
              accurately and the document re-parses cleanly.
            </span>
          </div>
          <Badge tone="warning">NEEDS USER CONFIRMATION</Badge>
        </div>
      ) : null}

      {/* Encoding Error Notice */}
      {metadata.hasEncodingError && metadata.encodingErrorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--status-danger-text)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{metadata.encodingErrorMessage}</span>
        </div>
      ) : null}

      {/* CSV Parser Warnings */}
      {csvData && csvData.parsingWarnings.length > 0 ? (
        <div className="space-y-1.5">
          {csvData.parsingWarnings.map((warning) => (
            <div
              key={warning}
              className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2 font-mono text-xs text-[var(--status-warning-text)]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Collapsible Encoding & CSV Delimiter Controls */}
      {showAdvanced ? (
        <div className="nv-swap-enter grid gap-4 border-t border-[var(--divider-subtle)] pt-4 md:grid-cols-2">
          <div className="space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]">
              Text Encoding Selection
            </span>
            <p className="nv-text-meta">
              Re-decodes original file bytes without lossy fallback substitution.
            </p>
            <div className="flex flex-wrap gap-2">
              {ENCODING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={isBusy}
                  aria-pressed={metadata.selectedEncoding === opt.value}
                  onClick={() => onChangeEncoding(opt.value)}
                  className={
                    metadata.selectedEncoding === opt.value
                      ? 'cursor-pointer rounded-[var(--radius-sm)] border border-[var(--copper-bright)] bg-[var(--accent-surface)] px-3 py-1.5 font-mono text-xs text-[var(--copper-bright)]'
                      : 'cursor-pointer rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {metadata.normalizedExtension === 'csv' && csvData ? (
            <div className="space-y-2">
              <span className="font-mono text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                CSV Delimiter Override
              </span>
              <p className="nv-text-meta">
                Changing delimiter immediately re-parses rows, columns, and resets prior CSV scan
                results.
              </p>
              <div className="flex flex-wrap gap-2">
                {SUPPORTED_CSV_DELIMITERS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={isBusy}
                    aria-pressed={csvData.delimiter === opt.value && csvData.delimiterConfirmedByUser}
                    onClick={() => onChangeDelimiter(opt.value)}
                    className={
                      csvData.delimiter === opt.value
                        ? 'cursor-pointer rounded-[var(--radius-sm)] border border-[var(--copper-bright)] bg-[var(--accent-surface)] px-3 py-1.5 font-mono text-xs text-[var(--copper-bright)]'
                        : 'cursor-pointer rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 font-mono text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
