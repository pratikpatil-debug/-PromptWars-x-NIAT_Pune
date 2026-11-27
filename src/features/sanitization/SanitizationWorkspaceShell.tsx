import { useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  FileText,
  FileSpreadsheet,
  Sparkles,
  Trash2,
  ShieldCheck,
  AlertCircle,
  ScanSearch,
  Square,
  AlertTriangle,
  Undo2,
  Redo2,
  RotateCcw,
  Type,
  UploadCloud,
} from 'lucide-react';
import {
  MANDATORY_DETECTOR_DESCRIPTORS,
  SYNTHETIC_MULTI_PII_SAMPLE,
} from '../detection/engine/detectorRegistry.ts';
import type {
  DetectedEntity,
  DetectionEntityType,
} from '../detection/types/detection.ts';
import { DocumentSanitizationWorkspace } from '../documents/DocumentSanitizationWorkspace.tsx';
import { buildTextComparison } from '../comparison/engine/textDiffEngine.ts';
import type { SanitizationLifecycleState } from './types/redaction.ts';
import { useDashboardUI } from '../dashboard/useDashboardUI.ts';
import { ComparisonDiffViewer } from '../../components/comparison/ComparisonDiffViewer.tsx';
import { AdvancedMaskingSettings } from '../../components/dashboard/AdvancedMaskingSettings.tsx';
import { DetectionConfigPanel } from '../../components/dashboard/DetectionConfigPanel.tsx';
import { EntityDetailsDrawer } from '../../components/dashboard/EntityDetailsDrawer.tsx';
import { EntityResultsTable } from '../../components/dashboard/EntityResultsTable.tsx';
import { SanitizationSummaryCard } from '../../components/dashboard/SanitizationSummaryCard.tsx';
import { SplitEditor } from '../../components/dashboard/SplitEditor.tsx';
import { WorkspaceModeSelector } from '../../components/dashboard/WorkspaceModeSelector.tsx';
import { PageHeader } from '../../components/layout/PageHeader.tsx';
import { Badge, type BadgeTone } from '../../components/ui/Badge.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';

const LIFECYCLE_BADGE_MAP: Record<
  SanitizationLifecycleState,
  { label: string; tone: BadgeTone }
> = {
  EMPTY: { label: 'Empty Buffer', tone: 'neutral' },
  INPUT_READY: { label: 'Input Ready', tone: 'neutral' },
  DETECTION_PENDING: { label: 'Scanning Locally...', tone: 'accent' },
  DETECTED: { label: 'Detected', tone: 'accent' },
  REVIEW_REQUIRED: { label: 'Review Required', tone: 'warning' },
  READY_TO_SANITIZE: { label: 'Ready to Sanitize', tone: 'accent' },
  SANITIZING: { label: 'Sanitizing...', tone: 'accent' },
  SANITIZED: { label: 'Sanitized Locally', tone: 'success' },
  NO_CHANGES: { label: 'No Changes Needed', tone: 'neutral' },
  STALE_RESULTS: { label: 'Stale — Rescan Needed', tone: 'warning' },
  FAILED: { label: 'Validation Error', tone: 'danger' },
};

type PendingConfirmation = 'clear_input' | 'clear_session' | 'load_sample' | null;

export function SanitizationWorkspaceShell() {
  const {
    editorDraftText,
    setEditorDraftText,
    clearEditorDraft,
    selectedMode,
    setSelectedMode,
    detectionPreset,
    setDetectionPreset,
    enabledAdvancedCategories,
    toggleAdvancedCategory,
    setAllAdvancedCategories,
    autoScanEnabled,
    setAutoScanEnabled,
    scanResult,
    scannedSourceText,
    isResultsStale,
    isScanning,
    isUpdatingPreview,
    setIsComposing,
    scanError,
    runDetectionScan,
    scanAndSanitize,
    cancelDetectionScan,
    lifecycleState,
    sanitizationPreset,
    applySanitizationPreset,
    fullMaskToken,
    setFullMaskToken,
    partialPolicies,
    updatePartialPolicy,
    resetPartialPolicies,
    selectionBuckets,
    toggleEntitySelectionById,
    setCategorySelectionState,
    selectAllDetected,
    excludeAllDetected,
    approveAllReviewItems,
    customTerms,
    resolvedManualSelections,
    addManualSelectionRange,
    removeManualSelection,
    addCustomTerm,
    removeCustomTerm,
    sanitizationResult,
    runSanitization,
    resetSanitizationState,
    clearEntireSession,
    canUndo,
    canRedo,
    undoSanitizationConfig,
    redoSanitizationConfig,
    workspaceInputTab,
    setWorkspaceInputTab,
    setPreferredDocTypeHint,
    documentResetNonce,
    unifiedOperations,
    markOperationComparisonViewed,
  } = useDashboardUI();

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation>(null);
  const [toolbarNotice, setToolbarNotice] = useState<string | null>(null);
  const [editorView, setEditorView] = useState<'edit' | 'highlight'>('edit');
  const [inspectedEntity, setInspectedEntity] = useState<DetectedEntity | null>(null);

  const handlePasteText = async () => {
    setPendingConfirmation(null);

    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      try {
        const clipboardText = await navigator.clipboard.readText();
        if (clipboardText.length > 0) {
          setEditorDraftText(clipboardText);
          setEditorView('edit');
          setToolbarNotice(
            autoScanEnabled
              ? 'Clipboard text pasted locally — updating sanitized preview automatically.'
              : 'Clipboard text pasted locally. Click Scan Text to detect PII.',
          );
          textareaRef.current?.focus();
          return;
        }
      } catch {
        // Fallback when clipboard read is denied by browser permissions.
      }
    }

    setEditorView('edit');
    textareaRef.current?.focus();
    setToolbarNotice('Focus moved to Original Content editor — press Ctrl+V (or Cmd+V) to paste.');
  };

  const applySampleText = () => {
    setPendingConfirmation(null);
    setInspectedEntity(null);
    setEditorDraftText(SYNTHETIC_MULTI_PII_SAMPLE);
    setEditorView('edit');
    setToolbarNotice(
      autoScanEnabled
        ? 'Synthetic multi-category sample loaded — live detection and sanitization running automatically.'
        : 'Synthetic multi-category sample loaded. Click Scan Text, review matches, then click Sanitize Text.',
    );
  };

  const handleSampleClick = () => {
    const hasUnsavedUserText =
      editorDraftText.trim().length > 0 && editorDraftText !== SYNTHETIC_MULTI_PII_SAMPLE;

    if (hasUnsavedUserText) {
      setPendingConfirmation('load_sample');
      return;
    }

    applySampleText();
  };

  const handleScanClick = async () => {
    setPendingConfirmation(null);
    setInspectedEntity(null);
    const result = await runDetectionScan(editorDraftText);
    if (result && result.entities.length > 0 && editorDraftText.trim().length > 0) {
      setEditorView('highlight');
    } else {
      setEditorView('edit');
    }
    setToolbarNotice(null);
  };

  const handleScanAndPreviewClick = async () => {
    setPendingConfirmation(null);
    setInspectedEntity(null);
    await scanAndSanitize(editorDraftText);
    setToolbarNotice(null);
  };

  const handleSanitizeClick = () => {
    setPendingConfirmation(null);
    runSanitization();
    setToolbarNotice(null);
  };

  const handleConfirmClearInput = () => {
    clearEditorDraft();
    setPendingConfirmation(null);
    setInspectedEntity(null);
    setEditorView('edit');
    setToolbarNotice('Original Content buffer and workspace output cleared from tab memory.');
  };

  const handleConfirmClearSession = () => {
    clearEntireSession();
    setPendingConfirmation(null);
    setInspectedEntity(null);
    setEditorView('edit');
    setToolbarNotice('Full in-memory session (text, scans, rules, custom terms, and events) wiped.');
  };

  const canRunSanitization =
    !isScanning &&
    editorDraftText.trim().length > 0 &&
    !isResultsStale &&
    (scanResult !== null || resolvedManualSelections.length > 0);

  const lifecycleBadge = LIFECYCLE_BADGE_MAP[lifecycleState];

  const rawTextComparison = useMemo(() => {
    if (
      isResultsStale ||
      !sanitizationResult ||
      sanitizationResult.summary.status === 'FAILED'
    ) {
      return null;
    }
    return buildTextComparison({
      sourceKind: 'raw_text',
      originalText: editorDraftText,
      sanitizationResult,
      detectedEntities: scanResult?.entities ?? [],
      selectionBuckets,
    });
  }, [editorDraftText, isResultsStale, sanitizationResult, scanResult, selectionBuckets]);

  const summaryItems: ReadonlyArray<{ id: DetectionEntityType; label: string }> = [
    ...MANDATORY_DETECTOR_DESCRIPTORS.map((d) => ({
      id: d.id as DetectionEntityType,
      label: d.label,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sanitization Module · Local Text & Document Engine"
        title="SANITIZATION WORKSPACE."
        description="Process raw text or upload TXT/CSV documents locally with PII detection, Full Mask, Partial Mask, Consistent Pseudonymization, integrity verification, and safe export."
        badgeLabel={
          workspaceInputTab === 'document' ? 'Document Pipeline Active' : lifecycleBadge.label
        }
        badgeTone={workspaceInputTab === 'document' ? 'accent' : lifecycleBadge.tone}
      />

      {/* Input Source Switcher — Raw Text Split Editor vs TXT/CSV Document Processing */}
      <div
        role="tablist"
        aria-label="Sanitization input workflow"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={workspaceInputTab === 'text'}
            onClick={() => setWorkspaceInputTab('text')}
            className={
              workspaceInputTab === 'text'
                ? 'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--copper-bright)] bg-[var(--accent-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--copper-bright)]'
                : 'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-transparent px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }
          >
            <Type className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Raw Text Workspace</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceInputTab === 'document'}
            onClick={() => setWorkspaceInputTab('document')}
            className={
              workspaceInputTab === 'document'
                ? 'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--copper-bright)] bg-[var(--accent-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--copper-bright)]'
                : 'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-transparent px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }
          >
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Document Processing (.TXT / .CSV)</span>
          </button>
        </div>

        <span className="px-2 font-mono text-[0.75rem] text-[var(--text-secondary)]">
          Browser-Local Memory Only
        </span>
      </div>

      {workspaceInputTab === 'document' ? (
        <DocumentSanitizationWorkspace key={documentResetNonce} />
      ) : (
        <>

      {/* Top Action Toolbar — PASTE / SCAN -> REVIEW -> SANITIZE -> SESSION CONTROLS */}
      <Card className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            {autoScanEnabled ? (
              <>
                <span
                  role="status"
                  className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--copper-bright)] bg-[var(--accent-surface)] px-3 py-1.5 font-mono text-xs font-medium text-[var(--copper-bright)]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Live Preview Active</span>
                </span>

                {isScanning ? (
                  <Button variant="secondary" size="sm" onClick={cancelDetectionScan}>
                    <Square
                      className="h-3.5 w-3.5 text-[var(--status-danger-text)]"
                      aria-hidden="true"
                    />
                    <span>Cancel Scan</span>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={editorDraftText.trim().length === 0}
                    onClick={() => void handleScanClick()}
                    title="Re-run PII detection immediately without waiting for debounce"
                  >
                    <ScanSearch className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
                    <span>Rescan Now</span>
                  </Button>
                )}
              </>
            ) : (
              <>
                {isScanning ? (
                  <Button variant="secondary" size="sm" onClick={cancelDetectionScan}>
                    <Square
                      className="h-3.5 w-3.5 text-[var(--status-danger-text)]"
                      aria-hidden="true"
                    />
                    <span>Cancel Scan</span>
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={editorDraftText.trim().length === 0}
                    onClick={() => void handleScanClick()}
                  >
                    <ScanSearch className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
                    <span>{isResultsStale ? 'Rescan Text' : 'Scan Text'}</span>
                  </Button>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isScanning || editorDraftText.trim().length === 0}
                  title="Run PII detection and immediately generate sanitized preview"
                  onClick={() => void handleScanAndPreviewClick()}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
                  <span>Scan &amp; Preview</span>
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={!canRunSanitization}
                  title={
                    canRunSanitization
                      ? 'Apply active masking or pseudonymization mode locally'
                      : 'Paste text and run Scan Text (or add a manual/custom term selection) first'
                  }
                  onClick={handleSanitizeClick}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Sanitize Text</span>
                </Button>
              </>
            )}

            <Button variant="secondary" size="sm" onClick={() => void handlePasteText()}>
              <ClipboardPaste className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Paste Text</span>
            </Button>

            <Button variant="outline" size="sm" onClick={handleSampleClick}>
              <Sparkles className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Sample Text</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPreferredDocTypeHint('txt');
                setWorkspaceInputTab('document');
              }}
              title="Open local TXT file upload, parsing, and sanitized download"
            >
              <FileText className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Upload TXT</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPreferredDocTypeHint('csv');
                setWorkspaceInputTab('document');
              }}
              title="Open local CSV file upload, column selection, and sanitized download"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Upload CSV</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              disabled={!canUndo}
              onClick={undoSanitizationConfig}
              title="Undo previous masking or selection change"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Undo</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              disabled={!canRedo}
              onClick={redoSanitizationConfig}
              title="Redo undone masking or selection change"
            >
              <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Redo</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                resetSanitizationState();
                setToolbarNotice('Sanitization mode, policies, and custom rules reset to defaults.');
              }}
              title="Reset sanitization mode, policies, manual redactions, and selection state"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              disabled={editorDraftText.length === 0}
              onClick={() => setPendingConfirmation('clear_input')}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Input</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPendingConfirmation('clear_session')}
            >
              <span>Clear Session</span>
            </Button>
          </div>
        </div>

        {/* Inline confirmation banner */}
        {pendingConfirmation === 'clear_input' ? (
          <div
            role="alertdialog"
            aria-label="Confirm clearing editor text"
            className="nv-swap-enter flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2"
          >
            <span className="font-mono text-[var(--text-meta-size)] text-[var(--status-danger-text)]">
              Clear editor text and current sanitized preview?
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleConfirmClearInput}>
                Confirm Clear Input
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPendingConfirmation(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {pendingConfirmation === 'clear_session' ? (
          <div
            role="alertdialog"
            aria-label="Confirm clearing entire workspace session"
            className="nv-swap-enter flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2"
          >
            <span className="font-mono text-[var(--text-meta-size)] text-[var(--status-danger-text)]">
              Clear entire in-memory session (text, scan events, custom terms, policies, and undo stack)?
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleConfirmClearSession}>
                Confirm Clear Session
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPendingConfirmation(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {pendingConfirmation === 'load_sample' ? (
          <div
            role="alertdialog"
            aria-label="Confirm loading synthetic sample over existing input"
            className="nv-swap-enter flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5"
          >
            <span className="font-mono text-[var(--text-meta-size)] text-[var(--status-warning-text)]">
              Replace existing editor text with the synthetic sample fixture?
            </span>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={applySampleText}>
                Replace with Sample
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPendingConfirmation(null)}>
                Keep Current Text
              </Button>
            </div>
          </div>
        ) : null}

        {/* Review guidance for uncertain heuristic/contextual detections */}
        {!isResultsStale && selectionBuckets.requiresReviewEntityIds.length > 0 ? (
          <div
            role="status"
            className="nv-swap-enter flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2 font-mono text-[var(--text-meta-size)] text-[var(--status-warning-text)]"
          >
            <span>
              {selectionBuckets.requiresReviewEntityIds.length} heuristic or contextual candidate(s)
              default to Requires Review and stay excluded unless explicitly approved.
            </span>
            <Button variant="secondary" size="sm" onClick={approveAllReviewItems}>
              Approve Review Items
            </Button>
          </div>
        ) : null}

        {/* Active local scan progress beam */}
        {isScanning ? (
          <div role="status" aria-live="polite" className="space-y-1.5">
            <div className="nv-scan-beam h-1 w-full rounded-full" />
            <p className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
              Scanning text locally in browser memory...
            </p>
          </div>
        ) : null}

        {/* Scan Error Recovery Banner */}
        {scanError ? (
          <div
            role="alert"
            className="nv-swap-enter flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 font-mono text-[var(--text-meta-size)] text-[var(--status-danger-text)]"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{scanError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => void handleScanClick()}>
              Retry Scan
            </Button>
          </div>
        ) : null}

        {/* Detection or Sanitization Warnings */}
        {scanResult && scanResult.warnings.length > 0 ? (
          <div
            role="alert"
            className="nv-swap-enter flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 font-mono text-[var(--text-meta-size)] text-[var(--status-warning-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{scanResult.warnings[0]}</span>
          </div>
        ) : null}

        {sanitizationResult &&
        sanitizationResult.warnings.length > 0 &&
        sanitizationResult.summary.status !== 'NO_CHANGES' ? (
          <div
            role="status"
            className="nv-swap-enter flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3.5 py-2.5 font-mono text-[var(--text-meta-size)] text-[var(--status-warning-text)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{sanitizationResult.warnings[0]}</span>
          </div>
        ) : null}

        {toolbarNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="nv-swap-enter flex items-center gap-2 border-t border-[var(--divider-subtle)] pt-2.5 font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--copper-bright)]" aria-hidden="true" />
            <span>{toolbarNotice}</span>
          </div>
        ) : null}
      </Card>

      {/* Preset & Collapsible Advanced Detection Controls */}
      <DetectionConfigPanel
        preset={detectionPreset}
        onSelectPreset={setDetectionPreset}
        enabledAdvancedCategories={enabledAdvancedCategories}
        onToggleAdvancedCategory={toggleAdvancedCategory}
        onSetAllAdvanced={setAllAdvancedCategories}
        autoScanEnabled={autoScanEnabled}
        onToggleAutoScan={setAutoScanEnabled}
      />

      {/* Quick Privacy Presets & Active Sanitization Mode Selector */}
      <WorkspaceModeSelector
        selectedMode={selectedMode}
        onSelectMode={setSelectedMode}
        selectedPreset={sanitizationPreset}
        onSelectPreset={applySanitizationPreset}
      />

      {/* Collapsible Custom Terms, Full Mask Token & Entity Partial Policies */}
      <AdvancedMaskingSettings
        mode={selectedMode}
        fullMaskToken={fullMaskToken}
        onChangeFullMaskToken={setFullMaskToken}
        partialPolicies={partialPolicies}
        onUpdatePartialPolicy={updatePartialPolicy}
        onResetPolicies={resetPartialPolicies}
        customTerms={customTerms}
        onAddCustomTerm={addCustomTerm}
        onRemoveCustomTerm={removeCustomTerm}
      />

      {/* Resizable Side-by-Side Editor & Live Sanitized Output Preview */}
      <SplitEditor
        value={editorDraftText}
        onChange={(nextText) => {
          setEditorDraftText(nextText);
          if (pendingConfirmation !== null) {
            setPendingConfirmation(null);
          }
          if (editorView !== 'edit') {
            setEditorView('edit');
          }
        }}
        selectedMode={selectedMode}
        textareaRef={textareaRef}
        onRequestClear={() => setPendingConfirmation('clear_input')}
        scanResult={scanResult}
        scannedSourceText={scannedSourceText}
        isResultsStale={isResultsStale}
        isScanning={isScanning}
        autoScanEnabled={autoScanEnabled}
        isUpdatingPreview={isUpdatingPreview}
        onChangeComposing={setIsComposing}
        onApproveReviewItems={approveAllReviewItems}
        scanError={scanError}
        onRetryScan={() => void handleScanClick()}
        selectionBuckets={selectionBuckets}
        manualSelections={resolvedManualSelections}
        onAddManualRange={addManualSelectionRange}
        sanitizationResult={sanitizationResult}
        activeEntityId={inspectedEntity?.id ?? null}
        editorView={editorView}
        onChangeEditorView={setEditorView}
        onSelectEntity={(entity) => setInspectedEntity(entity)}
      />

      {/* Real Sanitization Transformation Summary Card */}
      {!isResultsStale &&
      sanitizationResult &&
      (sanitizationResult.summary.status === 'SANITIZED' ||
        sanitizationResult.summary.status === 'NO_CHANGES') ? (
        <SanitizationSummaryCard summary={sanitizationResult.summary} />
      ) : null}

      {/* Stage 8 Advanced Diff Viewer (Raw Text) */}
      <ComparisonDiffViewer
        mode="text"
        isStale={isResultsStale}
        textComparison={rawTextComparison}
        onInspectEntityById={(entityId) => {
          const found = scanResult?.entities.find((e) => e.id === entityId);
          if (found) {
            setInspectedEntity(found);
            if (!isResultsStale) {
              setEditorView('highlight');
            }
          }
        }}
        onComparisonViewed={() => {
          const latest = unifiedOperations[0];
          if (latest && latest.sourceType === 'raw_text') {
            markOperationComparisonViewed(latest.operationId);
          }
        }}
      />

      {/* Real Entity Category Summary Strip */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <h3 className="nv-text-section">Entity Category Summary</h3>
          </div>
          {scanResult ? (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={isResultsStale ? 'warning' : 'success'}>
                {scanResult.totalOccurrences} Detected · {selectionBuckets.selectedEntityIds.length}{' '}
                Selected · {selectionBuckets.excludedEntityIds.length} Excluded
              </Badge>
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                {scanResult.durationMs} ms scan
              </span>
            </div>
          ) : (
            <Badge tone="neutral">Ready to Scan</Badge>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
          {summaryItems.map((category) => {
            const counts = scanResult?.summaryByCategory[category.id];
            return (
              <div
                key={category.id}
                className="nv-surface-subtle flex flex-col justify-between gap-2 p-3.5"
              >
                <span className="nv-text-meta">{category.label}</span>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums">
                    {scanResult ? (counts?.totalCount ?? 0) : '—'}
                  </span>
                  <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)] tabular-nums">
                    {scanResult ? `${counts?.uniqueCount ?? 0} unique` : 'not scanned'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Module 03 — Selective Detection & Sanitization Review Table */}
      <EntityResultsTable
        scanResult={scanResult}
        isResultsStale={isResultsStale}
        activeEntityId={inspectedEntity?.id ?? null}
        selectionBuckets={selectionBuckets}
        sanitizationResult={sanitizationResult}
        manualSelections={resolvedManualSelections}
        onToggleEntity={toggleEntitySelectionById}
        onSelectAll={selectAllDetected}
        onExcludeAll={excludeAllDetected}
        onApproveReviewItems={approveAllReviewItems}
        onToggleCategorySelection={setCategorySelectionState}
        onRemoveManualSelection={removeManualSelection}
        onInspectEntity={(entity) => {
          setInspectedEntity(entity);
          if (!isResultsStale) {
            setEditorView('highlight');
          }
        }}
      />

      {/* Entity Inspection & Mode Preview Drawer */}
      <EntityDetailsDrawer
        entity={inspectedEntity}
        selectedMode={selectedMode}
        fullMaskToken={fullMaskToken}
        partialPolicies={partialPolicies}
        selectionBuckets={selectionBuckets}
        onToggleSelection={toggleEntitySelectionById}
        onClose={() => setInspectedEntity(null)}
      />
        </>
      )}
    </div>
  );
}
