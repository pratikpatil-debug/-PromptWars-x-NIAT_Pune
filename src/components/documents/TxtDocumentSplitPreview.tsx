import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Scissors,
} from 'lucide-react';
import type {
  DetectedEntity,
  DetectionEngineResult,
} from '../../features/detection/types/detection.ts';
import type {
  DocumentSanitizedTxtResult,
  TxtDocumentData,
} from '../../features/documents/types/document.ts';
import type { SelectionBuckets } from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  ManualRedactionSelection,
  SanitizationMode,
} from '../../features/sanitization/types/redaction.ts';
import {
  getSplitPaneStyle,
  SANITIZATION_MODE_LABELS,
} from '../../lib/sanitizationLabels.ts';
import { cn } from '../../utils/cn.ts';
import { BrandMark } from '../common/BrandLogo.tsx';
import { HighlightedTextPreview } from '../dashboard/HighlightedTextPreview.tsx';
import { ResizablePanelHandle } from '../dashboard/ResizablePanelHandle.tsx';
import { SanitizationOutputPreview } from '../dashboard/SanitizationOutputPreview.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';

const TXT_HIGHLIGHT_RENDER_CHAR_CAP = 120_000;

export interface TxtDocumentSplitPreviewProps {
  selectedMode: SanitizationMode;
  isScanning: boolean;
  txtData: TxtDocumentData;
  txtScanResult: DetectionEngineResult | null;
  txtSelectionBuckets: SelectionBuckets;
  txtManualSelections: ReadonlyArray<ManualRedactionSelection>;
  txtSanitized: DocumentSanitizedTxtResult | null;
  activeTxtEntityId: string | null;
  onSelectTxtEntity: (entity: DetectedEntity) => void;
  onAddTxtManualRange: (start: number, end: number) => string | null;
  onRemoveTxtManualSelection: (id: string) => void;
}

export function TxtDocumentSplitPreview({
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
}: TxtDocumentSplitPreviewProps) {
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
        style={getSplitPaneStyle(splitPercent)}
        className="flex flex-col gap-3 md:flex-row md:items-stretch md:gap-0"
      >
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
                      ? `Click Sanitize Document to apply ${SANITIZATION_MODE_LABELS[selectedMode]} locally.`
                      : 'Click Scan Document to detect PII inside the uploaded TXT file.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
            <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
              Mode: {SANITIZATION_MODE_LABELS[selectedMode]}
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
