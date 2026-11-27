import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Lock,
  Scissors,
  ShieldAlert,
  Square,
} from 'lucide-react';
import type {
  DetectedEntity,
  DetectionEngineResult,
  DetectionValidationStatus,
} from '../../features/detection/types/detection.ts';
import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  DocumentSanitizedCsvResult,
  DocumentSanitizedTxtResult,
  TxtDocumentData,
} from '../../features/documents/types/document.ts';
import type { SelectionBuckets } from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  EntitySelectionState,
  ManualRedactionSelection,
  SanitizationMode,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { BrandMark } from '../common/BrandLogo.tsx';
import { HighlightedTextPreview } from '../dashboard/HighlightedTextPreview.tsx';
import { ResizablePanelHandle } from '../dashboard/ResizablePanelHandle.tsx';
import { SanitizationOutputPreview } from '../dashboard/SanitizationOutputPreview.tsx';
import { Badge, type BadgeTone } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

const CSV_ROWS_PER_PAGE = 50;
const TXT_HIGHLIGHT_RENDER_CHAR_CAP = 120_000;

const MODE_DISPLAY: Record<SanitizationMode, string> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
};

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

function getCsvSelectionBadge(state: EntitySelectionState): { label: string; tone: BadgeTone } {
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

export interface DocumentSplitPreviewProps {
  docKind: 'txt' | 'csv';
  selectedMode: SanitizationMode;
  isScanning: boolean;
  // TXT props
  txtData: TxtDocumentData | null;
  txtScanResult: DetectionEngineResult | null;
  txtSelectionBuckets: SelectionBuckets;
  txtManualSelections: ReadonlyArray<ManualRedactionSelection>;
  txtSanitized: DocumentSanitizedTxtResult | null;
  activeTxtEntityId: string | null;
  onSelectTxtEntity: (entity: DetectedEntity) => void;
  onAddTxtManualRange: (start: number, end: number) => string | null;
  onRemoveTxtManualSelection: (id: string) => void;
  // CSV props
  csvData: CsvDocumentData | null;
  csvMatches: ReadonlyArray<CsvCellEntityMatch>;
  csvSanitized: DocumentSanitizedCsvResult | null;
  activeCsvEntityId: string | null;
  onToggleCsvMatch: (matchId: string) => void;
  onApproveAllCsvReview: () => void;
  onSelectAllCsvMatches: () => void;
  onExcludeAllCsvMatches: () => void;
  onInspectCsvEntity: (entity: DetectedEntity) => void;
}

export function DocumentSplitPreview(props: DocumentSplitPreviewProps) {
  const {
    docKind,
    selectedMode,
    isScanning,
    txtData,
    txtScanResult,
    txtSelectionBuckets,
    txtManualSelections,
    txtSanitized,
    activeTxtEntityId,
    onSelectTxtEntity,
    onAddTxtManualRange,
    onRemoveTxtManualSelection,
    csvData,
    csvMatches,
    csvSanitized,
    activeCsvEntityId,
    onToggleCsvMatch,
    onApproveAllCsvReview,
    onSelectAllCsvMatches,
    onExcludeAllCsvMatches,
    onInspectCsvEntity,
  } = props;

  // Shared Split Resizing State for TXT
  const containerRef = useRef<HTMLDivElement | null>(null);
  const splitPercentRef = useRef<number>(50);
  const rafRef = useRef<number | null>(null);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);

  const [txtOriginalView, setTxtOriginalView] = useState<'plain' | 'highlight'>('highlight');
  const [txtHighlightOut, setTxtHighlightOut] = useState(true);
  const [txtRange, setTxtRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [txtManualNotice, setTxtManualNotice] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  // CSV Table View & Pagination State
  const [csvViewTab, setCsvViewTab] = useState<'sanitized' | 'original' | 'detections'>('sanitized');
  const [csvPage, setCsvPage] = useState(0);

  const applySplitVar = useCallback((percent: number) => {
    const clamped = Math.min(70, Math.max(30, percent));
    splitPercentRef.current = clamped;
    if (containerRef.current) {
      containerRef.current.style.setProperty('--split-left', `${clamped}%`);
    }
  }, []);

  const handleAdjustPercent = useCallback(
    (nextPercent: number) => {
      const clamped = Math.min(70, Math.max(30, nextPercent));
      applySplitVar(clamped);
      setSplitPercent(clamped);
    },
    [applySplitVar],
  );

  const handlePointerDragStart = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (!containerRef.current) {
        return;
      }
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width <= 0) {
        return;
      }
      const nextPercent = ((event.clientX - rect.left) / rect.width) * 100;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      rafRef.current = window.requestAnimationFrame(() => {
        applySplitVar(nextPercent);
      });
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      setSplitPercent(splitPercentRef.current);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [applySplitVar, isDragging]);

  if (docKind === 'txt' && txtData) {
    const canHighlight =
      txtScanResult !== null && txtData.decodedText.length <= TXT_HIGHLIGHT_RENDER_CHAR_CAP;
    const isHighlightMode = txtOriginalView === 'highlight' && canHighlight;
    const hasTxtSelection = txtRange.end > txtRange.start;

    const handleCopyTxt = async () => {
      if (!txtSanitized?.sanitizedText || typeof navigator === 'undefined' || !navigator.clipboard) {
        setCopyStatus('error');
        return;
      }
      try {
        await navigator.clipboard.writeText(txtSanitized.sanitizedText);
        setCopyStatus('copied');
        window.setTimeout(() => setCopyStatus('idle'), 2000);
      } catch {
        setCopyStatus('error');
      }
    };

    return (
      <div className="space-y-3">
        <div
          ref={containerRef}
          style={{ '--split-left': `${splitPercent}%` } as CSSProperties}
          className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-0"
        >
          {/* Left Pane — ORIGINAL DOCUMENT */}
          <section
            aria-label="Original document panel"
            className={cn(
              'nv-surface flex min-h-[380px] flex-col overflow-hidden md:basis-[var(--split-left)] md:grow-0 md:shrink-0',
              !isDragging && 'md:transition-[flex-basis] md:duration-150',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
                <span className="nv-text-label font-semibold">ORIGINAL DOCUMENT</span>
                <Badge tone="neutral">Read-Only Source</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!isHighlightMode && hasTxtSelection ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const err = onAddTxtManualRange(txtRange.start, txtRange.end);
                      setTxtManualNotice(
                        err ?? `Manual redaction added [${txtRange.start}..${txtRange.end}].`,
                      );
                      setTxtRange({ start: 0, end: 0 });
                    }}
                    className="min-h-8 border-[var(--copper-bright)] px-2.5 py-1 text-[var(--text-meta-size)] text-[var(--copper-bright)]"
                  >
                    <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Redact Selected</span>
                  </Button>
                ) : null}

                {txtScanResult && canHighlight ? (
                  <div className="flex rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTxtOriginalView('highlight')}
                      className={cn(
                        'cursor-pointer rounded-[4px] px-2.5 py-1 font-mono text-[0.75rem]',
                        isHighlightMode
                          ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                          : 'text-[var(--text-secondary)]',
                      )}
                    >
                      Highlights
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxtOriginalView('plain')}
                      className={cn(
                        'cursor-pointer rounded-[4px] px-2.5 py-1 font-mono text-[0.75rem]',
                        !isHighlightMode
                          ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                          : 'text-[var(--text-secondary)]',
                      )}
                    >
                      Select Text
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
              {txtData.decodedText.length > TXT_HIGHLIGHT_RENDER_CHAR_CAP ? (
                <div className="rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 font-mono text-xs text-[var(--status-warning-text)]">
                  Previewing plain source text cleanly ({txtData.charCount.toLocaleString()} chars). Full
                  document is scanned and transformed without truncation.
                </div>
              ) : null}

              {txtManualNotice ? (
                <p className="font-mono text-xs text-[var(--copper-bright)]">{txtManualNotice}</p>
              ) : null}

              {isHighlightMode && txtScanResult ? (
                <HighlightedTextPreview
                  sourceText={txtData.decodedText}
                  entities={txtScanResult.entities}
                  selectionBuckets={txtSelectionBuckets}
                  manualSelections={txtManualSelections}
                  activeEntityId={activeTxtEntityId}
                  isStale={false}
                  onSelectEntity={onSelectTxtEntity}
                />
              ) : (
                <textarea
                  readOnly
                  value={txtData.decodedText}
                  aria-label="Original decoded TXT document content (read-only)"
                  onSelect={(event) => {
                    const target = event.currentTarget;
                    setTxtRange({
                      start: target.selectionStart ?? 0,
                      end: target.selectionEnd ?? 0,
                    });
                  }}
                  className="min-h-[260px] w-full flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-[0.84rem] leading-relaxed text-[var(--text-primary)]"
                />
              )}

              {txtManualSelections.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--divider-subtle)] pt-2">
                  <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                    Manual Selections:
                  </span>
                  {txtManualSelections.map((sel) => (
                    <span
                      key={sel.id}
                      className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--accent-surface)] px-2 py-0.5 font-mono text-[0.75rem] text-[var(--copper-bright)]"
                    >
                      <span>
                        [{sel.startIndex}..{sel.endIndex}]
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveTxtManualSelection(sel.id)}
                        aria-label={`Remove manual redaction at ${sel.startIndex}..${sel.endIndex}`}
                        className="cursor-pointer hover:text-[var(--text-primary)]"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
              <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
                {txtData.charCount.toLocaleString()} chars · {txtData.lineCount.toLocaleString()} lines
              </span>
              <Badge tone="neutral">{txtData.lineEndingStyle}</Badge>
            </div>
          </section>

          <ResizablePanelHandle
            valuePercent={splitPercent}
            minPercent={30}
            maxPercent={70}
            isDragging={isDragging}
            onPointerDragStart={handlePointerDragStart}
            onAdjustPercent={handleAdjustPercent}
            onResetPercent={() => handleAdjustPercent(50)}
          />

          {/* Right Pane — SANITIZED DOCUMENT */}
          <section
            aria-label="Sanitized document panel"
            className="nv-surface flex min-h-[380px] flex-1 flex-col overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
                <span className="nv-text-label font-semibold">SANITIZED DOCUMENT</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {txtSanitized && txtSanitized.sanitizedText.length <= TXT_HIGHLIGHT_RENDER_CHAR_CAP ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTxtHighlightOut((prev) => !prev)}
                    className="min-h-8 px-2.5 py-1 text-[var(--text-meta-size)]"
                  >
                    {txtHighlightOut ? (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Highlighted</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Plain</span>
                      </>
                    )}
                  </Button>
                ) : null}

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!txtSanitized?.sanitizedText}
                  onClick={() => void handleCopyTxt()}
                  className="min-h-8 px-2.5 py-1 text-[var(--text-meta-size)]"
                >
                  {copyStatus === 'copied' ? (
                    <span className="nv-swap-enter inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-[var(--status-success-text)]" aria-hidden="true" />
                      <span>Copied</span>
                    </span>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Output</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-3 p-4">
              {isScanning ? (
                <div className="flex flex-1 items-center justify-center p-4">
                  <div className="nv-swap-enter w-full max-w-md space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                    <div className="flex justify-center">
                      <BrandMark size={28} animate />
                    </div>
                    <Badge tone="accent">Scanning Locally…</Badge>
                    <div className="nv-scan-beam h-1 w-full rounded-full" />
                    <p className="nv-text-secondary">
                      Running local PII detection across uploaded TXT document…
                    </p>
                  </div>
                </div>
              ) : txtSanitized?.sanitizationResult.error ? (
                <div className="flex flex-1 items-center justify-center p-4">
                  <div
                    role="alert"
                    className="max-w-md space-y-2 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-center"
                  >
                    <Badge tone="danger">Sanitization Error</Badge>
                    <p className="nv-text-secondary">{txtSanitized.sanitizationResult.error}</p>
                  </div>
                </div>
              ) : txtSanitized ? (
                <div className="nv-output-reveal space-y-3">
                  {txtSanitized.sanitizationResult.summary.status === 'NO_CHANGES' ? (
                    <div
                      role="status"
                      className="rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-secondary)]"
                    >
                      {txtSanitized.sanitizationResult.warnings[0] ??
                        'No sensitive information selected — document content preserved unchanged.'}
                    </div>
                  ) : null}
                  <SanitizationOutputPreview
                    sanitizedText={txtSanitized.sanitizedText}
                    operations={
                      txtSanitized.sanitizedText.length <= TXT_HIGHLIGHT_RENDER_CHAR_CAP
                        ? txtSanitized.sanitizationResult.operations
                        : []
                    }
                    highlightReplacements={
                      txtHighlightOut &&
                      txtSanitized.sanitizedText.length <= TXT_HIGHLIGHT_RENDER_CHAR_CAP
                    }
                  />
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center p-4">
                  <div className="max-w-md space-y-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                    <div className="flex justify-center">
                      <BrandMark size={28} />
                    </div>
                    <Badge tone="neutral">
                      {txtScanResult ? 'Ready to Sanitize' : 'Awaiting Scan'}
                    </Badge>
                    <p className="nv-text-secondary">
                      {txtScanResult
                        ? `Click Sanitize Document to apply ${MODE_DISPLAY[selectedMode]} locally.`
                        : 'Click Scan Document to detect PII inside the uploaded TXT file.'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
              <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
                Mode: {MODE_DISPLAY[selectedMode]}
              </span>
              <Badge tone={txtSanitized ? 'success' : 'neutral'}>
                {txtSanitized
                  ? `${txtSanitized.sanitizationResult.summary.totalSanitizedOccurrences} replaced`
                  : 'Original Preserved'}
              </Badge>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // CSV Preview Interface
  if (docKind === 'csv' && csvData) {
    const activeTab =
      csvViewTab === 'sanitized' && !csvSanitized ? 'original' : csvViewTab;

    const totalPages = Math.max(1, Math.ceil(csvData.rows.length / CSV_ROWS_PER_PAGE));
    const safePage = Math.min(csvPage, totalPages - 1);
    const startRow = safePage * CSV_ROWS_PER_PAGE;
    const endRow = Math.min(csvData.rows.length, startRow + CSV_ROWS_PER_PAGE);
    const malformedSet = new Set(csvData.malformedRowIndices);

    const activeRowsSource =
      activeTab === 'sanitized' && csvSanitized
        ? csvSanitized.sanitizedRows
        : csvData.rows;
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
                      const selBadge = getCsvSelectionBadge(match.selectionState);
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
                                    ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)] font-medium'
                                    : 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] font-medium'
                                  : isEmpty
                                    ? 'text-[var(--text-secondary)] italic'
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

  return null;
}
