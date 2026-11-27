import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import {
  Copy,
  Check,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Scissors,
  Sparkles,
} from 'lucide-react';
import type {
  DetectedEntity,
  DetectionEngineResult,
} from '../../features/detection/types/detection.ts';
import {
  buildTxtExportBundle,
  triggerBrowserFileDownload,
} from '../../features/documents/export/documentExporter.ts';
import type { SelectionBuckets } from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  ManualRedactionSelection,
  SanitizationMode,
  SanitizationResult,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { BrandMark } from '../common/BrandLogo.tsx';
import { AnimatedOutput } from '../motion/MotionPrimitives.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { HighlightedTextPreview } from './HighlightedTextPreview.tsx';
import { ResizablePanelHandle } from './ResizablePanelHandle.tsx';
import { SanitizationOutputPreview } from './SanitizationOutputPreview.tsx';

const MIN_SPLIT = 30;
const MAX_SPLIT = 70;

const MODE_DISPLAY_NAMES: Record<SanitizationMode, string> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
};

type MobilePaneMode = 'original' | 'sanitized' | 'stacked';

export interface SplitEditorProps {
  value: string;
  onChange: (value: string) => void;
  selectedMode: SanitizationMode;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onRequestClear: () => void;
  scanResult: DetectionEngineResult | null;
  scannedSourceText: string;
  isResultsStale: boolean;
  isScanning: boolean;
  autoScanEnabled?: boolean;
  isUpdatingPreview?: boolean;
  onChangeComposing?: (composing: boolean) => void;
  onApproveReviewItems?: () => void;
  scanError?: string | null;
  onRetryScan?: () => void;
  selectionBuckets: SelectionBuckets;
  manualSelections: ReadonlyArray<ManualRedactionSelection>;
  onAddManualRange: (start: number, end: number) => string | null;
  sanitizationResult: SanitizationResult | null;
  activeEntityId: string | null;
  editorView: 'edit' | 'highlight';
  onChangeEditorView: (view: 'edit' | 'highlight') => void;
  onSelectEntity: (entity: DetectedEntity) => void;
}

export function SplitEditor({
  value,
  onChange,
  selectedMode,
  textareaRef,
  onRequestClear,
  scanResult,
  scannedSourceText,
  isResultsStale,
  isScanning,
  autoScanEnabled = true,
  isUpdatingPreview = false,
  onChangeComposing,
  onApproveReviewItems,
  scanError = null,
  onRetryScan,
  selectionBuckets,
  manualSelections,
  onAddManualRange,
  sanitizationResult,
  activeEntityId,
  editorView,
  onChangeEditorView,
  onSelectEntity,
}: SplitEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const splitPercentRef = useRef<number>(50);
  const rafRef = useRef<number | null>(null);

  const [splitPercent, setSplitPercent] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [mobilePane, setMobilePane] = useState<MobilePaneMode>('stacked');
  const [textRange, setTextRange] = useState<{ start: number; end: number }>({ start: 0, end: 0 });
  const [manualNotice, setManualNotice] = useState<string | null>(null);
  const [highlightOutput, setHighlightOutput] = useState(true);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const charCount = value.length;
  const lineCount = value.length === 0 ? 0 : value.split('\n').length;
  const entities = scanResult?.entities ?? [];
  const hasSanitizedOutput =
    !isResultsStale &&
    !isUpdatingPreview &&
    sanitizationResult !== null &&
    (sanitizationResult.summary.status === 'SANITIZED' ||
      sanitizationResult.summary.status === 'NO_CHANGES') &&
    sanitizationResult.sanitizedText.length > 0;

  const outputRevealKey = sanitizationResult
    ? `${sanitizationResult.summary.status}:${sanitizationResult.summary.mode}:${sanitizationResult.summary.totalSanitizedOccurrences}:${sanitizationResult.sanitizedText.length}:${sanitizationResult.operations
        .slice(0, 3)
        .map((op) => op.replacementText)
        .join(',')}`
    : 'none';

  const activeMatchIndex = activeEntityId
    ? entities.findIndex((entity) => entity.id === activeEntityId)
    : -1;

  const handleStepMatch = (direction: -1 | 1) => {
    if (entities.length === 0) {
      return;
    }
    const nextIdx =
      activeMatchIndex === -1
        ? direction === 1
          ? 0
          : entities.length - 1
        : (activeMatchIndex + direction + entities.length) % entities.length;
    const nextEntity = entities[nextIdx];
    if (nextEntity) {
      onChangeEditorView('highlight');
      onSelectEntity(nextEntity);
    }
  };

  const applySplitVar = useCallback((percent: number) => {
    const clamped = Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, percent));
    splitPercentRef.current = clamped;
    if (containerRef.current) {
      containerRef.current.style.setProperty('--split-left', `${clamped}%`);
    }
  }, []);

  const handleAdjustPercent = useCallback(
    (nextPercent: number) => {
      const clamped = Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, nextPercent));
      applySplitVar(clamped);
      setSplitPercent(clamped);
    },
    [applySplitVar],
  );

  const handlePointerDragStart = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      setIsDragging(true);
    },
    [],
  );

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
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setSplitPercent(Math.round(splitPercentRef.current));
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [applySplitVar, isDragging]);

  useEffect(() => {
    if (copyStatus === 'idle') {
      return;
    }
    const timer = window.setTimeout(() => setCopyStatus('idle'), 2400);
    return () => window.clearTimeout(timer);
  }, [copyStatus]);

  const handleTextareaSelect = () => {
    const el = textareaRef?.current;
    if (!el) {
      return;
    }
    setTextRange({
      start: el.selectionStart ?? 0,
      end: el.selectionEnd ?? 0,
    });
  };

  const handleRedactSelectedText = () => {
    const error = onAddManualRange(textRange.start, textRange.end);
    if (error) {
      setManualNotice(error);
    } else {
      setManualNotice(
        autoScanEnabled
          ? `Added manual selection [${textRange.start}..${textRange.end}]. Live output updated automatically.`
          : `Added manual selection [${textRange.start}..${textRange.end}]. Click Sanitize Text to apply.`,
      );
      setTextRange({ start: 0, end: 0 });
    }
  };

  const handleCopySanitizedOutput = async () => {
    if (!hasSanitizedOutput || !sanitizationResult) {
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyStatus('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(sanitizationResult.sanitizedText);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  };

  const handleExportTxtOutput = () => {
    if (!hasSanitizedOutput || !sanitizationResult) {
      return;
    }
    const bundle = buildTxtExportBundle({
      originalFileName: 'nulvyra_text.txt',
      sanitizedText: sanitizationResult.sanitizedText,
      encoding: 'utf-8',
    });
    triggerBrowserFileDownload(bundle);
  };

  const showOriginalOnMobile = mobilePane === 'original' || mobilePane === 'stacked';
  const showSanitizedOnMobile = mobilePane === 'sanitized' || mobilePane === 'stacked';
  const canShowHighlights = scanResult !== null && scannedSourceText.length > 0 && !isResultsStale;
  const showingHighlights = editorView === 'highlight' && canShowHighlights;
  const hasSelection = textRange.end > textRange.start && value.slice(textRange.start, textRange.end).trim().length > 0;

  return (
    <div className="space-y-3">
      {/* Mobile Pane Switcher + Desktop Ratio Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Mobile editor view mode"
          className="inline-flex rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-1 md:hidden"
        >
          {(
            [
              { id: 'stacked', label: 'Stacked' },
              { id: 'original', label: 'Original' },
              { id: 'sanitized', label: 'Sanitized' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={mobilePane === tab.id}
              onClick={() => setMobilePane(tab.id)}
              className={cn(
                'min-h-9 cursor-pointer rounded-[var(--radius-sm)] px-3 py-1 text-[var(--text-meta-size)] font-medium transition-colors duration-[var(--duration-fast)]',
                mobilePane === tab.id
                  ? 'bg-[var(--copper-bright)] font-semibold text-[var(--text-inverse)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-2 font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)] md:flex">
          <span>Split Ratio:</span>
          <span className="text-[var(--copper-bright)] tabular-nums">
            {splitPercent}% / {100 - splitPercent}%
          </span>
          <span className="text-[var(--text-secondary)]">· Drag divider or use arrow keys</span>
        </div>

        <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
          Active Mode:{' '}
          <strong className="font-medium text-[var(--copper-bright)]">
            {MODE_DISPLAY_NAMES[selectedMode]}
          </strong>
        </span>
      </div>

      {/* Resizable Split-Screen Container */}
      <div
        ref={containerRef}
        style={{ '--split-left': `${splitPercent}%` } as CSSProperties}
        className={cn(
          'flex flex-col gap-4 md:flex-row md:items-stretch md:gap-0',
          isDragging && 'select-none',
        )}
      >
        {/* LEFT PANEL — ORIGINAL CONTENT & HIGHLIGHTS */}
        <section
          aria-label="Original content editor"
          className={cn(
            'nv-surface min-h-[380px] flex-col overflow-hidden p-0 transition-[border-color] duration-[var(--duration-fast)] focus-within:border-[var(--copper-bright)]',
            'md:min-w-[200px] md:w-[calc(var(--split-left,50%)-0.4375rem)] md:shrink-0 lg:min-w-[260px]',
            showOriginalOnMobile ? 'flex' : 'hidden md:flex',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <h3 className="font-mono text-[var(--text-label-size)] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                ORIGINAL CONTENT
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canShowHighlights ? (
                <div
                  role="group"
                  aria-label="Original text view mode"
                  className="inline-flex rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={editorView === 'edit'}
                    onClick={() => onChangeEditorView('edit')}
                    className={cn(
                      'inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[0.7rem] font-medium',
                      editorView === 'edit'
                        ? 'bg-[var(--copper-bright)] text-[var(--text-inverse)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={editorView === 'highlight'}
                    onClick={() => onChangeEditorView('highlight')}
                    className={cn(
                      'inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-[0.7rem] font-medium',
                      editorView === 'highlight'
                        ? 'bg-[var(--copper-bright)] text-[var(--text-inverse)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    <span>Highlights ({entities.length})</span>
                  </button>
                </div>
              ) : null}

              <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)] tabular-nums">
                {charCount} chars · {lineCount} {lineCount === 1 ? 'line' : 'lines'}
              </span>

              {charCount > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="min-h-8 px-2 py-1 text-[var(--text-meta-size)]"
                  onClick={onRequestClear}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </Button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            {!showingHighlights && hasSelection ? (
              <div className="nv-swap-enter flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--accent-surface)] px-3 py-1.5">
                <span className="font-mono text-[0.6875rem] text-[var(--text-primary)]">
                  Selection [{textRange.start}..{textRange.end}] ({textRange.end - textRange.start}{' '}
                  chars)
                </span>
                <Button variant="primary" size="sm" onClick={handleRedactSelectedText}>
                  <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>REDACT SELECTED TEXT</span>
                </Button>
              </div>
            ) : null}

            {manualNotice ? (
              <p className="font-mono text-[0.6875rem] text-[var(--copper-bright)]">
                {manualNotice}
              </p>
            ) : null}

            {showingHighlights ? (
              <>
                {entities.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] px-3 py-1.5">
                    <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                      {activeMatchIndex >= 0
                        ? `Selected Match ${activeMatchIndex + 1} of ${entities.length}`
                        : `Click any highlighted token to inspect (${entities.length} matches)`}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-7 px-2 py-0.5 text-[0.7rem]"
                        aria-label="Previous detected match"
                        onClick={() => handleStepMatch(-1)}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Prev</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-7 px-2 py-0.5 text-[0.7rem]"
                        aria-label="Next detected match"
                        onClick={() => handleStepMatch(1)}
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : null}

                <HighlightedTextPreview
                  sourceText={scannedSourceText}
                  entities={entities}
                  selectionBuckets={selectionBuckets}
                  manualSelections={manualSelections}
                  activeEntityId={activeEntityId}
                  isStale={isResultsStale}
                  onSelectEntity={onSelectEntity}
                />
              </>
            ) : (
              <>
                <label htmlFor="nulvyra-original-input" className="sr-only">
                  Original sensitive text input
                </label>
                <textarea
                  ref={textareaRef}
                  id="nulvyra-original-input"
                  value={value}
                  onSelect={handleTextareaSelect}
                  onKeyUp={handleTextareaSelect}
                  onMouseUp={handleTextareaSelect}
                  onCompositionStart={() => onChangeComposing?.(true)}
                  onCompositionEnd={(event) => {
                    onChangeComposing?.(false);
                    onChange(event.currentTarget.value);
                  }}
                  onChange={(event) => {
                    onChange(event.target.value);
                    setManualNotice(null);
                  }}
                  placeholder={
                    autoScanEnabled
                      ? 'Type or paste text here — sensitive PII is detected and sanitized automatically on the right...'
                      : 'Paste text or click Sample Text, click Scan Text, review selected entities, then click Sanitize Text...'
                  }
                  spellCheck={false}
                  className="min-h-[250px] w-full flex-1 resize-none rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-[0.84rem] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--copper-bright)]"
                />
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[var(--text-meta-size)] text-[var(--status-success-text)]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Original Input Preserved Unmodified</span>
            </span>
            <Badge tone={showingHighlights ? 'accent' : 'neutral'}>
              {showingHighlights ? 'Match Highlight View' : 'Edit / Select Text'}
            </Badge>
          </div>
        </section>

        {/* RESIZE HANDLE */}
        <ResizablePanelHandle
          valuePercent={splitPercent}
          minPercent={MIN_SPLIT}
          maxPercent={MAX_SPLIT}
          isDragging={isDragging}
          onPointerDragStart={handlePointerDragStart}
          onAdjustPercent={handleAdjustPercent}
          onResetPercent={() => handleAdjustPercent(50)}
        />

        {/* RIGHT PANEL — REAL SANITIZED OUTPUT */}
        <section
          aria-label="Sanitized output preview"
          className={cn(
            'nv-surface min-h-[380px] flex-col overflow-hidden p-0',
            'md:min-w-[200px] md:flex-1 lg:min-w-[260px]',
            showSanitizedOnMobile ? 'flex' : 'hidden md:flex',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3">
            <div className="flex items-center gap-2">
              <EyeOff className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <h3 className="font-mono text-[var(--text-label-size)] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                SANITIZED OUTPUT
              </h3>
              {autoScanEnabled && isUpdatingPreview ? (
                <Badge tone="accent">Updating Preview…</Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasSanitizedOutput ? (
                <button
                  type="button"
                  aria-pressed={highlightOutput}
                  onClick={() => setHighlightOutput((prev) => !prev)}
                  className={cn(
                    'inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border px-2.5 text-[0.7rem] font-medium',
                    highlightOutput
                      ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                      : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                  )}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>{highlightOutput ? 'Highlighted' : 'Plain'}</span>
                </button>
              ) : null}

              <Button
                variant={copyStatus === 'copied' ? 'primary' : 'outline'}
                size="sm"
                disabled={!hasSanitizedOutput}
                title={
                  hasSanitizedOutput
                    ? 'Copy sanitized text to clipboard'
                    : 'Copy activates after sanitization completes'
                }
                onClick={() => void handleCopySanitizedOutput()}
                className="min-h-8 px-2.5 py-1 text-[var(--text-meta-size)]"
              >
                {copyStatus === 'copied' ? (
                  <span className="nv-swap-enter inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </span>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Output</span>
                  </>
                )}
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={!hasSanitizedOutput}
                title={
                  hasSanitizedOutput
                    ? 'Download processed output as a local .TXT file'
                    : 'Generate output before exporting'
                }
                onClick={handleExportTxtOutput}
                className="min-h-8 px-2.5 py-1 text-[var(--text-meta-size)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Export .TXT</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            {copyStatus === 'error' ? (
              <p
                role="alert"
                className="font-mono text-xs text-[var(--status-danger-text)]"
              >
                Clipboard permission denied or unavailable — select the output manually to copy.
              </p>
            ) : null}

            {value.trim().length === 0 ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div className="nv-swap-enter mx-auto max-w-md space-y-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                  <div className="flex justify-center">
                    <BrandMark size={30} />
                  </div>
                  <Badge tone="neutral">Waiting for Input</Badge>
                  <h4 className="nv-text-subsection">Waiting for Input</h4>
                  <p className="nv-text-secondary">
                    Enter or paste text on the left — sensitive personal information is detected and
                    sanitized automatically here in real time.
                  </p>
                </div>
              </div>
            ) : isScanning ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div className="nv-swap-enter mx-auto w-full max-w-md space-y-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                  <div className="flex justify-center">
                    <BrandMark size={30} animate />
                  </div>
                  <Badge tone="accent">Detecting…</Badge>
                  <div className="nv-scan-beam h-1 w-full rounded-full" />
                  <h4 className="nv-text-subsection">Detecting Sensitive Information</h4>
                  <p className="nv-text-secondary">
                    Running client-side validators and PII detectors on latest input.
                  </p>
                </div>
              </div>
            ) : autoScanEnabled && isUpdatingPreview ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div className="nv-swap-enter mx-auto w-full max-w-md space-y-3 rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                  <div className="flex justify-center">
                    <BrandMark size={30} animate />
                  </div>
                  <Badge tone="accent">Updating Preview…</Badge>
                  <div className="nv-scan-beam h-1 w-full rounded-full" />
                  <h4 className="nv-text-subsection">Updating Preview</h4>
                  <p className="nv-text-secondary">
                    Recalculating sanitized preview locally — Copy and Export unlock as soon as the
                    latest edit settles.
                  </p>
                </div>
              </div>
            ) : scanError ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div
                  role="alert"
                  className="mx-auto max-w-md space-y-3 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-center"
                >
                  <Badge tone="danger">Processing Error</Badge>
                  <h4 className="nv-text-subsection">Unable to Complete Scan</h4>
                  <p className="nv-text-secondary">{scanError}</p>
                  {onRetryScan ? (
                    <div className="pt-1">
                      <Button variant="outline" size="sm" onClick={onRetryScan}>
                        Retry Scan
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : sanitizationResult?.error ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div
                  role="alert"
                  className="mx-auto max-w-md space-y-3 rounded-[var(--radius-md)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-5 text-center"
                >
                  <Badge tone="danger">Processing Error</Badge>
                  <h4 className="nv-text-subsection">Unable to Generate Output</h4>
                  <p className="nv-text-secondary">{sanitizationResult.error}</p>
                </div>
              </div>
            ) : hasSanitizedOutput && sanitizationResult ? (
              <AnimatedOutput outputKey={outputRevealKey} className="flex flex-1 flex-col gap-3">
                {sanitizationResult.summary.status === 'NO_CHANGES' ? (
                  <div
                    role="status"
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-3.5 py-2.5 font-mono text-xs',
                      sanitizationResult.summary.noChangeReason === 'requires_review_only'
                        ? 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
                    )}
                  >
                    <span>
                      {sanitizationResult.summary.noChangeReason === 'no_pii_detected'
                        ? 'No sensitive information detected — output unchanged.'
                        : (sanitizationResult.warnings[0] ??
                          'No selected entities were transformed — output unchanged.')}
                    </span>
                    {sanitizationResult.summary.noChangeReason === 'requires_review_only' &&
                    onApproveReviewItems ? (
                      <Button variant="secondary" size="sm" onClick={onApproveReviewItems}>
                        Approve Review Items
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                <SanitizationOutputPreview
                  sanitizedText={sanitizationResult.sanitizedText}
                  operations={sanitizationResult.operations}
                  highlightReplacements={highlightOutput}
                />
              </AnimatedOutput>
            ) : isResultsStale ? (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div className="mx-auto max-w-md space-y-3 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-5 text-center">
                  <div className="flex justify-center">
                    <Badge tone="warning">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>Detection Stale</span>
                    </Badge>
                  </div>
                  <h4 className="nv-text-subsection">Source or Detectors Modified</h4>
                  <p className="nv-text-secondary">
                    Previous output has been invalidated. Enable <strong>Live Preview</strong> or
                    click <strong>Scan Text</strong> and <strong>Sanitize Text</strong>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-center p-2">
                <div className="mx-auto max-w-md space-y-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-5 text-center">
                  <Badge tone="neutral">Manual Preview Paused</Badge>
                  <h4 className="nv-text-subsection">Live Preview Off</h4>
                  <p className="nv-text-secondary">
                    Turn on <strong>Live Preview</strong> or use <strong>Scan Text</strong> and{' '}
                    <strong>Sanitize Text</strong> to generate transformed output.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2.5">
            <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
              Mode: {MODE_DISPLAY_NAMES[selectedMode]}
              {hasSanitizedOutput && sanitizationResult
                ? ` · ${sanitizationResult.summary.totalSanitizedOccurrences} replaced`
                : ''}
            </span>
            <Badge
              tone={
                scanError || sanitizationResult?.error
                  ? 'danger'
                  : isScanning || isUpdatingPreview
                    ? 'accent'
                    : hasSanitizedOutput && sanitizationResult?.summary.status === 'SANITIZED'
                      ? 'success'
                      : hasSanitizedOutput &&
                          sanitizationResult?.summary.noChangeReason === 'requires_review_only'
                        ? 'warning'
                        : 'neutral'
              }
            >
              {value.trim().length === 0
                ? 'Waiting for input'
                : isScanning
                  ? 'Detecting'
                  : isUpdatingPreview
                    ? 'Updating preview'
                    : scanError || sanitizationResult?.error
                      ? 'Processing error'
                      : hasSanitizedOutput && sanitizationResult?.summary.status === 'SANITIZED'
                        ? 'Sanitized output ready'
                        : hasSanitizedOutput &&
                            sanitizationResult?.summary.noChangeReason === 'requires_review_only'
                          ? 'Review candidates'
                          : hasSanitizedOutput &&
                              sanitizationResult?.summary.noChangeReason === 'no_pii_detected'
                            ? 'No sensitive information detected'
                            : hasSanitizedOutput
                              ? 'Output unchanged'
                              : 'Local Session Only'}
            </Badge>
          </div>
        </section>
      </div>
    </div>
  );
}
