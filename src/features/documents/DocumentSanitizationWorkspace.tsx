import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
  Square,
  Trash2,
} from 'lucide-react';
import { ComparisonDiffViewer } from '../../components/comparison/ComparisonDiffViewer.tsx';
import { AdvancedMaskingSettings } from '../../components/dashboard/AdvancedMaskingSettings.tsx';
import { DetectionConfigPanel } from '../../components/dashboard/DetectionConfigPanel.tsx';
import { EntityDetailsDrawer } from '../../components/dashboard/EntityDetailsDrawer.tsx';
import { EntityResultsTable } from '../../components/dashboard/EntityResultsTable.tsx';
import { WorkspaceModeSelector } from '../../components/dashboard/WorkspaceModeSelector.tsx';
import { CsvColumnSelector } from '../../components/documents/CsvColumnSelector.tsx';
import { DocumentDropzone } from '../../components/documents/DocumentDropzone.tsx';
import { DocumentMetadataCard } from '../../components/documents/DocumentMetadataCard.tsx';
import { DocumentSplitPreview } from '../../components/documents/DocumentSplitPreview.tsx';
import { DocumentSummaryAndExportCard } from '../../components/documents/DocumentSummaryAndExportCard.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Card } from '../../components/ui/Card.tsx';
import { buildCsvComparison } from '../comparison/engine/csvDiffEngine.ts';
import { buildTextComparison } from '../comparison/engine/textDiffEngine.ts';
import type { AuditCategoryBreakdown } from '../audit/types/audit.ts';
import { useDashboardUI } from '../dashboard/useDashboardUI.ts';
import type {
  DetectedEntity,
  DetectionEngineResult,
  DetectionEntityType,
} from '../detection/types/detection.ts';
import {
  createManualSelectionFromRange,
  findCustomTermSelections,
} from '../sanitization/manual-redaction/manualRedactionManager.ts';
import {
  approveReviewEntities,
  excludeAllEntities,
  initializeEntitySelections,
  selectAllEntities,
  setCategorySelection,
  toggleEntitySelection,
  type SelectionBuckets,
} from '../sanitization/selection/entitySelectionManager.ts';
import type {
  CustomTermRule,
  ManualRedactionSelection,
} from '../sanitization/types/redaction.ts';
import {
  parseCsvDocument,
  SYNTHETIC_SAMPLE_CSV,
} from './csv/csvParser.ts';
import {
  approveAllCsvReviewMatches,
  sanitizeCsvDocument,
  scanCsvDocumentAsync,
  setAllCsvMatchesSelection,
  toggleCsvMatchSelection,
} from './csv/csvSanitizer.ts';
import {
  buildCsvExportBundle,
  buildTxtExportBundle,
  triggerBrowserFileDownload,
} from './export/documentExporter.ts';
import {
  verifyCsvDocumentIntegrity,
  verifyTxtDocumentIntegrity,
} from './integrity/integrityVerifier.ts';
import {
  analyzeTxtDocument,
  sanitizeTxtDocument,
  scanTxtDocumentAsync,
  SYNTHETIC_SAMPLE_TXT,
} from './txt/txtProcessor.ts';
import type {
  CsvCellEntityMatch,
  CsvDelimiterOption,
  CsvDocumentData,
  CsvFormulaPolicy,
  DocumentFileMetadata,
  DocumentIntegrityReport,
  DocumentLifecycleState,
  DocumentSanitizedCsvResult,
  DocumentSanitizedTxtResult,
  SupportedTextEncoding,
  TxtDocumentData,
} from './types/document.ts';
import {
  DEFAULT_DOCUMENT_LIMITS,
  validateAndDecodeDocument,
  type RawDocumentInput,
} from './validation/fileValidator.ts';

const EMPTY_BUCKETS: SelectionBuckets = {
  selectedEntityIds: [],
  excludedEntityIds: [],
  requiresReviewEntityIds: [],
};

export function DocumentSanitizationWorkspace() {
  const {
    selectedMode,
    setSelectedMode,
    detectionPreset,
    setDetectionPreset,
    enabledAdvancedCategories,
    toggleAdvancedCategory,
    setAllAdvancedCategories,
    autoScanEnabled,
    setAutoScanEnabled,
    sanitizationPreset,
    applySanitizationPreset,
    fullMaskToken,
    setFullMaskToken,
    partialPolicies,
    updatePartialPolicy,
    resetPartialPolicies,
    preferredDocTypeHint,
    setPreferredDocTypeHint,
    recordDocumentSessionEvent,
    recordUnifiedOperation,
    markOperationExported,
    markOperationComparisonViewed,
  } = useDashboardUI();

  // Immutable uploaded document buffer + decoded state
  const [rawInput, setRawInput] = useState<RawDocumentInput | null>(null);
  const [metadata, setMetadata] = useState<DocumentFileMetadata | null>(null);
  const [txtData, setTxtData] = useState<TxtDocumentData | null>(null);
  const [csvData, setCsvData] = useState<CsvDocumentData | null>(null);

  // Lifecycle & Errors
  const [processingPhase, setProcessingPhase] = useState<DocumentLifecycleState>('IDLE');
  const [docError, setDocError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // TXT Scan & Selection State
  const [txtScanResult, setTxtScanResult] = useState<DetectionEngineResult | null>(null);
  const [txtSelectionBuckets, setTxtSelectionBuckets] = useState<SelectionBuckets>(EMPTY_BUCKETS);
  const [txtManualSelections, setTxtManualSelections] = useState<
    ReadonlyArray<ManualRedactionSelection>
  >([]);
  const [txtCustomTerms, setTxtCustomTerms] = useState<ReadonlyArray<CustomTermRule>>([]);
  const [txtSanitized, setTxtSanitized] = useState<DocumentSanitizedTxtResult | null>(null);

  // CSV Scan & Selection State
  const [csvMatches, setCsvMatches] = useState<ReadonlyArray<CsvCellEntityMatch>>([]);
  const [csvInspectedCells, setCsvInspectedCells] = useState(0);
  const [csvScanRan, setCsvScanRan] = useState(false);
  const [csvSanitized, setCsvSanitized] = useState<DocumentSanitizedCsvResult | null>(null);

  // Shared Inspection, Integrity & Export Options
  const [inspectedEntity, setInspectedEntity] = useState<DetectedEntity | null>(null);
  const [integrityReport, setIntegrityReport] = useState<DocumentIntegrityReport | null>(null);
  const [formulaPolicy, setFormulaPolicy] = useState<CsvFormulaPolicy>('safe_prefix_neutralize');
  const [partialExportConfirmed, setPartialExportConfirmed] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Track exact configuration fingerprints so edits/rule changes invalidate stale scans/outputs cleanly
  const [lastScannedFingerprint, setLastScannedFingerprint] = useState<string>('');
  const [lastSanitizedFingerprint, setLastSanitizedFingerprint] = useState<string>('');
  const [activeDocOperationId, setActiveDocOperationId] = useState<string | null>(null);

  const scanAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      scanAbortRef.current?.abort();
    };
  }, []);

  const currentDetectionFingerprint = useMemo(
    () =>
      JSON.stringify({
        detectionPreset,
        enabledAdvancedCategories,
      }),
    [detectionPreset, enabledAdvancedCategories],
  );

  const resolvedTxtManualSelections = useMemo(() => {
    if (!txtData) {
      return [];
    }
    const termHits = findCustomTermSelections(txtData.decodedText, txtCustomTerms);
    return [...txtManualSelections, ...termHits];
  }, [txtCustomTerms, txtData, txtManualSelections]);

  const currentSanitizationConfigKey = useMemo(
    () =>
      JSON.stringify({
        selectedMode,
        fullMaskToken,
        partialPolicies,
        txtSelectionBuckets,
        resolvedTxtManualSelections,
        csvMatchStates: csvMatches.map((m) => `${m.id}:${m.selectionState}`),
      }),
    [
      csvMatches,
      fullMaskToken,
      partialPolicies,
      resolvedTxtManualSelections,
      selectedMode,
      txtSelectionBuckets,
    ],
  );

  const isScanStale =
    (txtScanResult !== null || csvScanRan) &&
    lastScannedFingerprint !== currentDetectionFingerprint;

  const isOutputStale =
    (txtSanitized !== null || csvSanitized !== null) &&
    (isScanStale || lastSanitizedFingerprint !== currentSanitizationConfigKey);

  const isBusy =
    processingPhase === 'VALIDATING' ||
    processingPhase === 'READING' ||
    processingPhase === 'PARSING' ||
    processingPhase === 'SCANNING' ||
    processingPhase === 'SANITIZING' ||
    processingPhase === 'VERIFYING' ||
    processingPhase === 'DOWNLOADING';

  const resetDownstreamOutputsOnly = () => {
    setTxtSanitized(null);
    setCsvSanitized(null);
    setIntegrityReport(null);
    setPartialExportConfirmed(false);
    setDownloadSuccess(null);
    setDownloadError(null);
    setLastSanitizedFingerprint('');
    setActiveDocOperationId(null);
  };

  const resetScanAndOutputs = () => {
    setTxtScanResult(null);
    setTxtSelectionBuckets(EMPTY_BUCKETS);
    setTxtManualSelections([]);
    setTxtCustomTerms([]);
    setCsvMatches([]);
    setCsvInspectedCells(0);
    setCsvScanRan(false);
    setInspectedEntity(null);
    setLastScannedFingerprint('');
    resetDownstreamOutputsOnly();
  };

  const clearDocumentSession = () => {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setRawInput(null);
    setMetadata(null);
    setTxtData(null);
    setCsvData(null);
    setDocError(null);
    setStatusNotice(null);
    setProcessingPhase('IDLE');
    resetScanAndOutputs();
  };

  const processRawDocumentBytes = (
    input: RawDocumentInput,
    forcedEncoding?: SupportedTextEncoding,
    csvOpts?: {
      delimiter?: CsvDelimiterOption;
      delimiterConfirmedByUser?: boolean;
      hasHeaderRow?: boolean;
      scanHeadersEnabled?: boolean;
    },
  ) => {
    setDocError(null);
    setStatusNotice(null);
    setPreferredDocTypeHint(null);
    resetScanAndOutputs();
    setProcessingPhase('VALIDATING');

    const decoded = validateAndDecodeDocument(input, DEFAULT_DOCUMENT_LIMITS, forcedEncoding);
    setRawInput(input);
    setMetadata(decoded.metadata);
    setTxtData(null);
    setCsvData(null);

    if (!decoded.decodedText || decoded.metadata.validationStatus === 'INVALID') {
      setProcessingPhase(
        decoded.metadata.validationStatus === 'NEEDS_CONFIRMATION'
          ? 'NEEDS_USER_CONFIRMATION'
          : 'FAILED',
      );
      setDocError(
        decoded.metadata.validationMessage ??
          decoded.metadata.encodingErrorMessage ??
          'Unable to validate uploaded document.',
      );
      return;
    }

    setProcessingPhase('PARSING');
    if (decoded.metadata.normalizedExtension === 'txt') {
      const analyzed = analyzeTxtDocument(decoded.decodedText);
      setTxtData(analyzed);
      setProcessingPhase('READY_TO_SCAN');
      setStatusNotice(
        `TXT file validated (${analyzed.charCount.toLocaleString()} chars). Click Scan Document to detect PII.`,
      );
      return;
    }

    const parsedCsv = parseCsvDocument(decoded.decodedText, {
      delimiter: csvOpts?.delimiter,
      delimiterConfirmedByUser: csvOpts?.delimiterConfirmedByUser,
      hasHeaderRow: csvOpts?.hasHeaderRow,
      scanHeadersEnabled: csvOpts?.scanHeadersEnabled,
      maxCellsLimit: DEFAULT_DOCUMENT_LIMITS.maxCsvCells,
    });
    setCsvData(parsedCsv);

    if (parsedCsv.delimiterConfidence === 'ambiguous' && !parsedCsv.delimiterConfirmedByUser) {
      setProcessingPhase('NEEDS_USER_CONFIRMATION');
      setStatusNotice(
        'Delimiter appears ambiguous across columns. Confirm your delimiter in Metadata before scanning.',
      );
      return;
    }

    setProcessingPhase('READY_TO_SCAN');
    setStatusNotice(
      `CSV parsed (${parsedCsv.totalRows.toLocaleString()} rows × ${parsedCsv.totalColumns} columns). Review column selection or click Scan Document.`,
    );
  };

  const handleSelectFile = async (file: File) => {
    scanAbortRef.current?.abort();
    setProcessingPhase('READING');
    setDocError(null);
    setStatusNotice(null);

    const extHint = file.name.toLowerCase().endsWith('.csv')
      ? 'csv'
      : file.name.toLowerCase().endsWith('.txt')
        ? 'txt'
        : null;
    const sizeLimit =
      extHint === 'csv' ? DEFAULT_DOCUMENT_LIMITS.maxCsvBytes : DEFAULT_DOCUMENT_LIMITS.maxTxtBytes;

    // Resource safeguard BEFORE reading entire large File into an ArrayBuffer
    if (file.size === 0 || (extHint !== null && file.size > sizeLimit)) {
      processRawDocumentBytes({
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type,
        bytes: new Uint8Array(0),
      });
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      processRawDocumentBytes({
        fileName: file.name,
        fileSizeBytes: file.size,
        mimeType: file.type,
        bytes: new Uint8Array(buffer),
      });
    } catch {
      setProcessingPhase('FAILED');
      setDocError('Browser failed to read the selected file locally. Check file permissions and try again.');
    }
  };

  const handleLoadSampleTxt = () => {
    const encoded = new TextEncoder().encode(SYNTHETIC_SAMPLE_TXT);
    processRawDocumentBytes({
      fileName: 'synthetic_report_sample.txt',
      fileSizeBytes: encoded.byteLength,
      mimeType: 'text/plain',
      bytes: encoded,
    });
  };

  const handleLoadSampleCsv = () => {
    const encoded = new TextEncoder().encode(SYNTHETIC_SAMPLE_CSV);
    processRawDocumentBytes({
      fileName: 'synthetic_records_sample.csv',
      fileSizeBytes: encoded.byteLength,
      mimeType: 'text/csv',
      bytes: encoded,
    });
  };

  const handleChangeEncoding = (nextEncoding: SupportedTextEncoding) => {
    if (!rawInput || isBusy) {
      return;
    }
    processRawDocumentBytes(rawInput, nextEncoding);
  };

  const reparseCsvWithOptions = (patch: {
    delimiter?: CsvDelimiterOption;
    delimiterConfirmedByUser?: boolean;
    hasHeaderRow?: boolean;
    scanHeadersEnabled?: boolean;
    previousColumnSelection?: ReadonlyArray<boolean>;
  }) => {
    if (!csvData || isBusy) {
      return;
    }
    resetScanAndOutputs();
    const reparsed = parseCsvDocument(csvData.rawDecodedText, {
      delimiter: patch.delimiter ?? csvData.delimiter,
      delimiterConfirmedByUser:
        patch.delimiterConfirmedByUser ?? csvData.delimiterConfirmedByUser,
      hasHeaderRow: patch.hasHeaderRow ?? csvData.hasHeaderRow,
      scanHeadersEnabled: patch.scanHeadersEnabled ?? csvData.scanHeadersEnabled,
      previousColumnSelection:
        patch.previousColumnSelection ?? csvData.columns.map((c) => c.selectedForScan),
      maxCellsLimit: DEFAULT_DOCUMENT_LIMITS.maxCsvCells,
    });
    setCsvData(reparsed);
    setProcessingPhase(
      reparsed.delimiterConfidence === 'ambiguous' && !reparsed.delimiterConfirmedByUser
        ? 'NEEDS_USER_CONFIRMATION'
        : 'READY_TO_SCAN',
    );
    setStatusNotice(
      `CSV re-parsed (${reparsed.totalRows.toLocaleString()} rows × ${reparsed.totalColumns} columns). Run Scan Document.`,
    );
  };

  const handleToggleCsvColumn = (colIdx: number) => {
    if (!csvData || isBusy) {
      return;
    }
    resetScanAndOutputs();
    setCsvData({
      ...csvData,
      columns: csvData.columns.map((col) =>
        col.columnIndex === colIdx
          ? { ...col, selectedForScan: !col.selectedForScan }
          : col,
      ),
    });
    setProcessingPhase('READY_TO_SCAN');
  };

  const handleSetAllCsvColumns = (selected: boolean) => {
    if (!csvData || isBusy) {
      return;
    }
    resetScanAndOutputs();
    setCsvData({
      ...csvData,
      columns: csvData.columns.map((col) => ({ ...col, selectedForScan: selected })),
    });
    setProcessingPhase('READY_TO_SCAN');
  };

  const handleScanDocument = async () => {
    if (!metadata || isBusy) {
      return;
    }

    scanAbortRef.current?.abort();
    const controller = new AbortController();
    scanAbortRef.current = controller;

    setDocError(null);
    setStatusNotice(null);
    resetDownstreamOutputsOnly();
    setProcessingPhase('SCANNING');

    const presetLabel =
      detectionPreset === 'essential_pii' ? 'Essential PII' : 'Advanced India';

    try {
      if (metadata.normalizedExtension === 'txt' && txtData) {
        const result = await scanTxtDocumentAsync(
          txtData.decodedText,
          { preset: detectionPreset, enabledAdvancedCategories },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        const initialBuckets = initializeEntitySelections(result.entities);
        setTxtScanResult(result);
        setTxtSelectionBuckets(initialBuckets);
        setLastScannedFingerprint(currentDetectionFingerprint);

        recordDocumentSessionEvent({
          eventKind: 'document_scan',
          presetLabel,
          totalOccurrences: result.totalOccurrences,
          uniqueEntities: result.uniqueEntities,
          rejectedCount: result.rejectedCandidates.length,
          durationMs: result.durationMs,
          scannedLength: txtData.charCount,
          documentKind: 'txt',
        });

        setProcessingPhase(
          initialBuckets.requiresReviewEntityIds.length > 0 &&
            initialBuckets.selectedEntityIds.length === 0
            ? 'REVIEW_REQUIRED'
            : 'READY_TO_SANITIZE',
        );
        setStatusNotice(
          result.totalOccurrences === 0
            ? 'Scan complete: 0 sensitive entities detected.'
            : `Detected ${result.totalOccurrences} occurrence(s) (${result.uniqueEntities} unique). Review selections and click Sanitize Document.`,
        );
        return;
      }

      if (metadata.normalizedExtension === 'csv' && csvData) {
        const selectedColsCount = csvData.columns.filter((c) => c.selectedForScan).length;
        if (selectedColsCount === 0) {
          setProcessingPhase('WARNING');
          setDocError('Select at least one CSV column before running PII detection.');
          return;
        }

        const totalTargetCells = csvData.rows.length * selectedColsCount;
        if (totalTargetCells > DEFAULT_DOCUMENT_LIMITS.maxCsvCells) {
          setProcessingPhase('FAILED');
          setDocError(
            `Selected scan scope spans ${totalTargetCells.toLocaleString()} cells, exceeding the ${DEFAULT_DOCUMENT_LIMITS.maxCsvCells.toLocaleString()}-cell browser responsiveness safeguard. Deselect non-PII columns or split the CSV.`,
          );
          return;
        }

        const scanRes = await scanCsvDocumentAsync(
          csvData,
          { preset: detectionPreset, enabledAdvancedCategories },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }

        setCsvMatches(scanRes.matches);
        setCsvInspectedCells(scanRes.totalInspectedCells);
        setCsvScanRan(true);
        setLastScannedFingerprint(currentDetectionFingerprint);

        recordDocumentSessionEvent({
          eventKind: 'document_scan',
          presetLabel,
          totalOccurrences: scanRes.totalOccurrences,
          uniqueEntities: scanRes.uniqueEntities,
          rejectedCount: 0,
          durationMs: scanRes.durationMs,
          scannedLength: scanRes.totalInspectedCells,
          documentKind: 'csv',
        });

        const hasSelected = scanRes.matches.some((m) => m.selectionState === 'selected');
        setProcessingPhase(
          scanRes.requiresReviewCount > 0 && !hasSelected
            ? 'REVIEW_REQUIRED'
            : 'READY_TO_SANITIZE',
        );
        setStatusNotice(
          `Inspected ${scanRes.totalInspectedCells.toLocaleString()} CSV cell(s): ${scanRes.totalOccurrences} detection(s) (${scanRes.uniqueEntities} unique).`,
        );
      }
      if (activeDocOperationId && metadata.normalizedExtension) {
        markOperationExported(
          activeDocOperationId,
          metadata.normalizedExtension === 'txt' ? 'TXT' : 'CSV',
        );
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setProcessingPhase('CANCELLED');
        setStatusNotice('Document detection scan cancelled. Original parsed document preserved.');
        if (metadata?.normalizedExtension) {
          recordUnifiedOperation({
            sourceType: metadata.normalizedExtension,
            documentFormat: metadata.normalizedExtension === 'txt' ? 'TXT' : 'CSV',
            status: 'CANCELLED',
            durationMs: 0,
            uniqueEntitiesDetected: 0,
            totalOccurrencesDetected: 0,
            totalOccurrencesSanitized: 0,
            excludedOccurrences: 0,
            requiresReviewOccurrences: 0,
            rejectedFalsePositives: 0,
            manualRedactionsCount: 0,
            categoryBreakdown: [],
            integrityStatus: 'NOT_APPLICABLE',
            exportInitiated: false,
            configLog: {
              detectionPreset,
              enabledAdvancedCategoriesCount:
                detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
              enabledCategories:
                detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
              sanitizationMode: selectedMode,
              sanitizationPresetUsed: sanitizationPreset,
              encodingUsed: metadata.selectedEncoding,
            },
            notes: ['Document scan cancelled safely by user.'],
          });
        }
        return;
      }
      setProcessingPhase('FAILED');
      const errMsg =
        error instanceof Error
          ? error.message
          : 'Document scan failed unexpectedly inside browser processing.';
      setDocError(errMsg);
      if (metadata?.normalizedExtension) {
        recordUnifiedOperation({
          sourceType: metadata.normalizedExtension,
          documentFormat: metadata.normalizedExtension === 'txt' ? 'TXT' : 'CSV',
          status: 'FAILED',
          durationMs: 0,
          uniqueEntitiesDetected: 0,
          totalOccurrencesDetected: 0,
          totalOccurrencesSanitized: 0,
          excludedOccurrences: 0,
          requiresReviewOccurrences: 0,
          rejectedFalsePositives: 0,
          manualRedactionsCount: 0,
          categoryBreakdown: [],
          integrityStatus: 'FAILED',
          exportInitiated: false,
          configLog: {
            detectionPreset,
            enabledAdvancedCategoriesCount:
              detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
            enabledCategories:
              detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
            sanitizationMode: selectedMode,
            sanitizationPresetUsed: sanitizationPreset,
            encodingUsed: metadata.selectedEncoding,
          },
          notes: [errMsg],
        });
      }
    } finally {
      if (scanAbortRef.current === controller) {
        scanAbortRef.current = null;
      }
    }
  };

  const handleCancelScan = () => {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setProcessingPhase('CANCELLED');
    setStatusNotice('Processing cancelled safely — original document remains untouched.');
  };

  const handleSanitizeDocument = () => {
    if (!metadata || isBusy) {
      return;
    }

    setDocError(null);
    setStatusNotice(null);
    setDownloadSuccess(null);
    setDownloadError(null);
    setPartialExportConfirmed(false);
    setProcessingPhase('SANITIZING');

    try {
      if (metadata.normalizedExtension === 'txt' && txtData && txtScanResult) {
        const result = sanitizeTxtDocument({
          sourceText: txtData.decodedText,
          detectedEntities: txtScanResult.entities,
          selectionBuckets: txtSelectionBuckets,
          manualSelections: resolvedTxtManualSelections,
          mode: selectedMode,
          fullMaskToken,
          partialPolicies,
        });

        if (result.sanitizationResult.summary.status === 'FAILED' || result.sanitizationResult.error) {
          setTxtSanitized(result);
          setIntegrityReport(null);
          setProcessingPhase('FAILED');
          const errMsg = result.sanitizationResult.error ?? 'TXT sanitization failed.';
          setDocError(errMsg);
          recordUnifiedOperation({
            sourceType: 'txt',
            documentFormat: 'TXT',
            status: 'FAILED',
            durationMs: result.sanitizationResult.summary.durationMs,
            uniqueEntitiesDetected: txtScanResult.uniqueEntities,
            totalOccurrencesDetected: txtScanResult.totalOccurrences,
            totalOccurrencesSanitized: 0,
            excludedOccurrences: result.excludedOccurrences,
            requiresReviewOccurrences: result.requiresReviewOccurrences,
            rejectedFalsePositives: txtScanResult.rejectedCandidates.length,
            manualRedactionsCount: resolvedTxtManualSelections.length,
            categoryBreakdown: [],
            integrityStatus: 'FAILED',
            exportInitiated: false,
            documentMetrics: {
              charCount: txtData.charCount,
              lineCount: txtData.lineCount,
            },
            configLog: {
              detectionPreset,
              enabledAdvancedCategoriesCount:
                detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
              enabledCategories:
                detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
              sanitizationMode: selectedMode,
              sanitizationPresetUsed: sanitizationPreset,
              encodingUsed: metadata.selectedEncoding,
            },
            notes: [errMsg],
          });
          return;
        }

        setProcessingPhase('VERIFYING');
        const report = verifyTxtDocumentIntegrity({
          originalText: txtData.decodedText,
          sanitizationResult: result.sanitizationResult,
          detectedEntities: txtScanResult.entities,
          selectionBuckets: txtSelectionBuckets,
        });

        setTxtSanitized(result);
        setIntegrityReport(report);
        setLastSanitizedFingerprint(currentSanitizationConfigKey);

        recordDocumentSessionEvent(
          {
            eventKind: 'document_sanitization',
            presetLabel: 'TXT Document',
            totalOccurrences: result.sanitizationResult.summary.totalSanitizedOccurrences,
            uniqueEntities: result.sanitizationResult.summary.uniqueEntitiesSanitized,
            rejectedCount: result.excludedOccurrences,
            durationMs: result.sanitizationResult.summary.durationMs,
            scannedLength: txtData.charCount,
            modeUsed: selectedMode,
            documentKind: 'txt',
          },
          true,
        );

        const txtCatBreakdown: AuditCategoryBreakdown[] =
          result.sanitizationResult.summary.categoriesProcessed.map((cat) => ({
            category: cat.category,
            label: cat.label,
            detectedOccurrences: cat.occurrences,
            uniqueEntities: cat.uniqueCount,
            sanitizedOccurrences: cat.occurrences,
          }));

        const txtOpId = recordUnifiedOperation({
          sourceType: 'txt',
          documentFormat: 'TXT',
          status: report.passed ? 'COMPLETED' : 'PARTIAL',
          durationMs: result.sanitizationResult.summary.durationMs,
          uniqueEntitiesDetected: txtScanResult.uniqueEntities,
          totalOccurrencesDetected:
            txtScanResult.totalOccurrences + result.sanitizationResult.summary.manualRedactionsCount,
          totalOccurrencesSanitized: result.sanitizationResult.summary.totalSanitizedOccurrences,
          excludedOccurrences: result.excludedOccurrences,
          requiresReviewOccurrences: result.requiresReviewOccurrences,
          rejectedFalsePositives: txtScanResult.rejectedCandidates.length,
          manualRedactionsCount: result.sanitizationResult.summary.manualRedactionsCount,
          categoryBreakdown: txtCatBreakdown,
          integrityStatus: report.passed ? 'VERIFIED' : 'WARNING',
          exportInitiated: false,
          documentMetrics: {
            charCount: txtData.charCount,
            lineCount: txtData.lineCount,
          },
          configLog: {
            detectionPreset,
            enabledAdvancedCategoriesCount:
              detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
            enabledCategories:
              detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
            sanitizationMode: selectedMode,
            sanitizationPresetUsed: sanitizationPreset,
            encodingUsed: metadata.selectedEncoding,
          },
          notes: report.warnings,
        });
        setActiveDocOperationId(txtOpId);

        setProcessingPhase(report.passed ? 'READY_TO_EXPORT' : 'WARNING');
        setStatusNotice(
          report.passed
            ? 'TXT document sanitized and verified locally. Ready for safe download.'
            : 'TXT sanitization completed with verification warnings.',
        );
        return;
      }

      if (metadata.normalizedExtension === 'csv' && csvData && csvScanRan) {
        const result = sanitizeCsvDocument({
          csvData,
          matches: csvMatches,
          totalInspectedCells: csvInspectedCells,
          mode: selectedMode,
          fullMaskToken,
          partialPolicies,
        });

        setProcessingPhase('VERIFYING');
        const report = verifyCsvDocumentIntegrity({
          originalCsv: csvData,
          sanitizedResult: result,
        });

        setCsvSanitized(result);
        setIntegrityReport(report);
        setLastSanitizedFingerprint(currentSanitizationConfigKey);

        recordDocumentSessionEvent(
          {
            eventKind: 'document_sanitization',
            presetLabel: 'CSV Document',
            totalOccurrences: result.sanitizedOccurrences,
            uniqueEntities: result.uniqueEntities,
            rejectedCount: result.excludedOccurrences,
            durationMs: result.durationMs,
            scannedLength: result.totalInspectedCells,
            modeUsed: selectedMode,
            documentKind: 'csv',
          },
          true,
        );

        const csvCatMap = new Map<string, AuditCategoryBreakdown>();
        for (const m of csvMatches) {
          const existing = csvCatMap.get(m.entity.entityType);
          const isSanitized = m.selectionState === 'selected' ? 1 : 0;
          if (existing) {
            existing.detectedOccurrences += 1;
            existing.sanitizedOccurrences += isSanitized;
          } else {
            csvCatMap.set(m.entity.entityType, {
              category: m.entity.entityType,
              label: m.entity.entityLabel,
              detectedOccurrences: 1,
              uniqueEntities: 1,
              sanitizedOccurrences: isSanitized,
            });
          }
        }

        const csvOpId = recordUnifiedOperation({
          sourceType: 'csv',
          documentFormat: 'CSV',
          status: report.hasPartialIssues || !report.passed ? 'PARTIAL' : 'COMPLETED',
          durationMs: result.durationMs,
          uniqueEntitiesDetected: result.uniqueEntities,
          totalOccurrencesDetected: result.totalDetectedOccurrences,
          totalOccurrencesSanitized: result.sanitizedOccurrences,
          excludedOccurrences: result.excludedOccurrences,
          requiresReviewOccurrences: result.requiresReviewOccurrences,
          rejectedFalsePositives: 0,
          manualRedactionsCount: 0,
          categoryBreakdown: Array.from(csvCatMap.values()),
          integrityStatus: report.passed ? 'VERIFIED' : 'WARNING',
          exportInitiated: false,
          documentMetrics: {
            rowCount: csvData.totalRows,
            columnCount: csvData.totalColumns,
            inspectedCellCount: result.totalInspectedCells,
            sanitizedCellCount: result.sanitizedCellCount,
            skippedRowCount: result.skippedRowsCount,
            parserWarningsCount: csvData.parsingWarnings.length,
          },
          configLog: {
            detectionPreset,
            enabledAdvancedCategoriesCount:
              detectionPreset === 'advanced_india' ? enabledAdvancedCategories.length : 0,
            enabledCategories:
              detectionPreset === 'advanced_india' ? [...enabledAdvancedCategories] : [],
            sanitizationMode: selectedMode,
            sanitizationPresetUsed: sanitizationPreset,
            delimiterUsed: csvData.delimiter,
            encodingUsed: metadata.selectedEncoding,
            hasHeaderRow: csvData.hasHeaderRow,
            scanHeadersEnabled: csvData.scanHeadersEnabled,
            selectedColumnIndices: csvData.columns
              .filter((c) => c.selectedForScan)
              .map((c) => c.columnIndex),
            formulaPolicy,
          },
          notes: [...csvData.parsingWarnings, ...report.warnings],
        });
        setActiveDocOperationId(csvOpId);

        setProcessingPhase(report.passed ? 'READY_TO_EXPORT' : 'WARNING');
        setStatusNotice(
          report.passed
            ? `CSV sanitized (${result.sanitizedCellCount} cell(s) updated) and verified. Ready for download.`
            : 'CSV sanitized with row or integrity warnings. Review details before export.',
        );
      }
      if (activeDocOperationId && metadata.normalizedExtension) {
        markOperationExported(
          activeDocOperationId,
          metadata.normalizedExtension === 'txt' ? 'TXT' : 'CSV',
        );
      }
    } catch (error) {
      setProcessingPhase('FAILED');
      setIntegrityReport(null);
      setDocError(
        error instanceof Error
          ? error.message
          : 'Document sanitization failed cleanly without mutating the source file.',
      );
    }
  };

  // Derive live export bundle safely for current policy / partial confirmation state
  const activeExportBundle = useMemo(() => {
    if (!metadata || isOutputStale || !integrityReport) {
      return null;
    }

    if (metadata.normalizedExtension === 'txt' && txtSanitized && !txtSanitized.sanitizationResult.error) {
      return buildTxtExportBundle({
        originalFileName: metadata.fileName,
        sanitizedText: txtSanitized.sanitizedText,
        encoding: metadata.selectedEncoding,
      });
    }

    if (metadata.normalizedExtension === 'csv' && csvData && csvSanitized) {
      const usePartialExport = integrityReport.hasPartialIssues && partialExportConfirmed;
      return buildCsvExportBundle({
        originalFileName: metadata.fileName,
        csvData,
        sanitizedResult: csvSanitized,
        encoding: metadata.selectedEncoding,
        formulaPolicy,
        isPartialExport: usePartialExport,
      });
    }

    return null;
  }, [
    csvData,
    csvSanitized,
    formulaPolicy,
    integrityReport,
    isOutputStale,
    metadata,
    partialExportConfirmed,
    txtSanitized,
  ]);

  const handleDownloadExport = () => {
    if (!activeExportBundle || !metadata) {
      return;
    }
    setDownloadError(null);
    setDownloadSuccess(null);
    setProcessingPhase('DOWNLOADING');

    try {
      triggerBrowserFileDownload(activeExportBundle);
      setProcessingPhase('COMPLETED');
      setDownloadSuccess(
        `Download initiated locally: ${activeExportBundle.fileName} (source file untouched).`,
      );
      recordDocumentSessionEvent({
        eventKind: 'document_export',
        presetLabel: activeExportBundle.isPartialExport ? 'Partial Export' : 'Verified Export',
        totalOccurrences:
          metadata.normalizedExtension === 'txt'
            ? (txtSanitized?.sanitizationResult.summary.totalSanitizedOccurrences ?? 0)
            : (csvSanitized?.sanitizedOccurrences ?? 0),
        uniqueEntities:
          metadata.normalizedExtension === 'txt'
            ? (txtSanitized?.sanitizationResult.summary.uniqueEntitiesSanitized ?? 0)
            : (csvSanitized?.uniqueEntities ?? 0),
        rejectedCount: 0,
        durationMs: 0,
        scannedLength: activeExportBundle.byteLength,
        modeUsed: selectedMode,
        documentKind: metadata.normalizedExtension ?? 'txt',
      });
      if (activeDocOperationId && metadata.normalizedExtension) {
        markOperationExported(
          activeDocOperationId,
          metadata.normalizedExtension === 'txt' ? 'TXT' : 'CSV',
        );
      }
    } catch (error) {
      setProcessingPhase('FAILED');
      setDownloadError(
        error instanceof Error
          ? error.message
          : 'Failed to create downloadable browser Blob cleanly.',
      );
    }
  };

  const docKind = metadata?.normalizedExtension ?? null;
  const canScan =
    !isBusy &&
    metadata !== null &&
    metadata.validationStatus !== 'INVALID' &&
    !metadata.hasEncodingError &&
    (docKind === 'txt' ? txtData !== null : csvData !== null && csvData.delimiterConfidence !== 'ambiguous');

  const canSanitize =
    !isBusy &&
    !isScanStale &&
    ((docKind === 'txt' && txtScanResult !== null) || (docKind === 'csv' && csvScanRan));

  const effectiveTxtSanitized = isOutputStale ? null : txtSanitized;
  const effectiveCsvSanitized = isOutputStale ? null : csvSanitized;

  const txtComparison = useMemo(() => {
    if (
      docKind !== 'txt' ||
      !txtData ||
      !effectiveTxtSanitized ||
      effectiveTxtSanitized.sanitizationResult.summary.status === 'FAILED'
    ) {
      return null;
    }
    return buildTextComparison({
      sourceKind: 'txt',
      originalText: txtData.decodedText,
      sanitizationResult: effectiveTxtSanitized.sanitizationResult,
      detectedEntities: txtScanResult?.entities ?? [],
      selectionBuckets: txtSelectionBuckets,
    });
  }, [docKind, effectiveTxtSanitized, txtData, txtScanResult, txtSelectionBuckets]);

  const csvComparison = useMemo(() => {
    if (docKind !== 'csv' || !csvData || !effectiveCsvSanitized) {
      return null;
    }
    return buildCsvComparison({
      originalCsv: csvData,
      matches: csvMatches,
      sanitizedResult: effectiveCsvSanitized,
    });
  }, [csvData, csvMatches, docKind, effectiveCsvSanitized]);

  const syntheticTxtScanResult: DetectionEngineResult | null = txtScanResult;

  return (
    <div className="space-y-6">
      <DocumentDropzone
        hasLoadedFile={metadata !== null}
        activeFileName={metadata?.fileName ?? null}
        preferredDocTypeHint={preferredDocTypeHint}
        isBusy={isBusy}
        onSelectFile={(file) => void handleSelectFile(file)}
        onLoadSampleTxt={handleLoadSampleTxt}
        onLoadSampleCsv={handleLoadSampleCsv}
        onRemoveFile={clearDocumentSession}
      />

      {metadata ? (
        <DocumentMetadataCard
          metadata={metadata}
          lifecycleState={processingPhase}
          txtData={txtData}
          csvData={csvData}
          isBusy={isBusy}
          onChangeEncoding={handleChangeEncoding}
          onChangeDelimiter={(delim) =>
            reparseCsvWithOptions({
              delimiter: delim,
              delimiterConfirmedByUser: true,
            })
          }
        />
      ) : null}

      {/* Document Action Toolbar */}
      {metadata ? (
        <Card className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {processingPhase === 'SCANNING' ? (
                <Button variant="secondary" size="sm" onClick={handleCancelScan}>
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
                  disabled={!canScan}
                  onClick={() => void handleScanDocument()}
                >
                  {isBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ScanSearch className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
                  )}
                  <span>{isScanStale || txtScanResult || csvScanRan ? 'Re-scan Document' : 'Scan Document'}</span>
                </Button>
              )}

              <Button
                variant="primary"
                size="sm"
                disabled={!canSanitize}
                onClick={handleSanitizeDocument}
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Sanitize Document</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  resetScanAndOutputs();
                  setProcessingPhase('READY_TO_SCAN');
                  setStatusNotice('Document scan and output cleared; original file remains ready.');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Document Run</span>
              </Button>

              <Button variant="ghost" size="sm" disabled={isBusy} onClick={clearDocumentSession}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Document</span>
              </Button>
            </div>
          </div>

          {isScanStale ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 font-mono text-xs text-[var(--status-warning-text)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Detection configuration changed. Click <strong>Re-scan Document</strong> before
                sanitizing or downloading.
              </span>
            </div>
          ) : null}

          {isOutputStale && !isScanStale ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2 font-mono text-xs text-[var(--status-warning-text)]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Masking mode, policies, or entity selections changed — click{' '}
                <strong>Sanitize Document</strong> to regenerate output before downloading.
              </span>
            </div>
          ) : null}

          {docError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 font-mono text-xs text-[var(--status-danger-text)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{docError}</span>
            </div>
          ) : null}

          {processingPhase === 'SCANNING' ? (
            <div role="status" aria-live="polite" className="space-y-1.5">
              <div className="nv-scan-beam h-1 w-full rounded-full" />
              <p className="font-mono text-xs text-[var(--text-secondary)]">
                Scanning document chunks locally in browser memory...
              </p>
            </div>
          ) : null}

          {statusNotice ? (
            <p
              role="status"
              aria-live="polite"
              className="font-mono text-xs text-[var(--text-secondary)]"
            >
              {statusNotice}
            </p>
          ) : null}
        </Card>
      ) : null}

      {/* Reused Stage 5 & 6 Configuration Panels + Stage 7 Column Selector */}
      {metadata && metadata.validationStatus !== 'INVALID' ? (
        <>
          <DetectionConfigPanel
            preset={detectionPreset}
            onSelectPreset={setDetectionPreset}
            enabledAdvancedCategories={enabledAdvancedCategories}
            onToggleAdvancedCategory={toggleAdvancedCategory}
            onSetAllAdvanced={setAllAdvancedCategories}
            autoScanEnabled={autoScanEnabled}
            onToggleAutoScan={setAutoScanEnabled}
          />

          {docKind === 'csv' && csvData ? (
            <CsvColumnSelector
              csvData={csvData}
              isBusy={isBusy}
              onToggleColumn={handleToggleCsvColumn}
              onSelectAllColumns={() => handleSetAllCsvColumns(true)}
              onDeselectAllColumns={() => handleSetAllCsvColumns(false)}
              onToggleScanHeaders={() =>
                reparseCsvWithOptions({ scanHeadersEnabled: !csvData.scanHeadersEnabled })
              }
              onToggleHasHeaderRow={() =>
                reparseCsvWithOptions({ hasHeaderRow: !csvData.hasHeaderRow })
              }
            />
          ) : null}

          <WorkspaceModeSelector
            selectedMode={selectedMode}
            onSelectMode={setSelectedMode}
            selectedPreset={sanitizationPreset}
            onSelectPreset={applySanitizationPreset}
          />

          <AdvancedMaskingSettings
            mode={selectedMode}
            fullMaskToken={fullMaskToken}
            onChangeFullMaskToken={setFullMaskToken}
            partialPolicies={partialPolicies}
            onUpdatePartialPolicy={updatePartialPolicy}
            onResetPolicies={resetPartialPolicies}
            hideCustomTerms={docKind === 'csv'}
            customTerms={txtCustomTerms}
            onAddCustomTerm={(term, caseSensitive, wholeWord) => {
              const clean = term.trim();
              if (!clean) {
                return;
              }
              setTxtCustomTerms((prev) => [
                ...prev,
                {
                  id: `doc-term-${Date.now()}-${prev.length + 1}`,
                  term: clean,
                  caseSensitive,
                  wholeWord,
                },
              ]);
            }}
            onRemoveCustomTerm={(id) =>
              setTxtCustomTerms((prev) => prev.filter((item) => item.id !== id))
            }
          />
        </>
      ) : null}

      {/* Document Preview Surface (TXT Split Editor or CSV Table Preview + Cell Detections) */}
      {docKind ? (
        <DocumentSplitPreview
          docKind={docKind}
          selectedMode={selectedMode}
          isScanning={processingPhase === 'SCANNING'}
          txtData={txtData}
          txtScanResult={txtScanResult}
          txtSelectionBuckets={txtSelectionBuckets}
          txtManualSelections={resolvedTxtManualSelections}
          txtSanitized={effectiveTxtSanitized}
          activeTxtEntityId={inspectedEntity?.id ?? null}
          onSelectTxtEntity={(entity) => setInspectedEntity(entity)}
          onAddTxtManualRange={(start, end) => {
            if (!txtData) {
              return 'Load a TXT file first.';
            }
            const created = createManualSelectionFromRange(
              txtData.decodedText,
              start,
              end,
              txtManualSelections.length,
            );
            if (!created.selection) {
              return created.error ?? 'Invalid selection range.';
            }
            setTxtManualSelections((prev) => [...prev, created.selection!]);
            return null;
          }}
          onRemoveTxtManualSelection={(id) =>
            setTxtManualSelections((prev) => prev.filter((item) => item.id !== id))
          }
          csvData={csvData}
          csvMatches={csvMatches}
          csvSanitized={effectiveCsvSanitized}
          activeCsvEntityId={inspectedEntity?.id ?? null}
          onToggleCsvMatch={(matchId) => setCsvMatches((prev) => toggleCsvMatchSelection(prev, matchId))}
          onApproveAllCsvReview={() => setCsvMatches((prev) => approveAllCsvReviewMatches(prev))}
          onSelectAllCsvMatches={() =>
            setCsvMatches((prev) => setAllCsvMatchesSelection(prev, true))
          }
          onExcludeAllCsvMatches={() =>
            setCsvMatches((prev) => setAllCsvMatchesSelection(prev, false))
          }
          onInspectCsvEntity={(entity) => setInspectedEntity(entity)}
        />
      ) : null}

      {/* Stage 8 Advanced Diff Viewer for TXT or CSV Documents */}
      {docKind ? (
        <ComparisonDiffViewer
          mode={docKind === 'csv' ? 'csv' : 'text'}
          isStale={isOutputStale || isScanStale}
          textComparison={txtComparison}
          csvComparison={csvComparison}
          onInspectEntityById={(entityId) => {
            if (docKind === 'txt') {
              const found = txtScanResult?.entities.find((e) => e.id === entityId);
              if (found) {
                setInspectedEntity(found);
              }
            } else {
              const foundMatch = csvMatches.find((m) => m.entity.id === entityId);
              if (foundMatch) {
                setInspectedEntity(foundMatch.entity);
              }
            }
          }}
          onComparisonViewed={() => {
            if (activeDocOperationId) {
              markOperationComparisonViewed(activeDocOperationId);
            }
          }}
        />
      ) : null}

      {/* Processing Summary, Row Reporting, Integrity Checks & Explicit Download */}
      {docKind && metadata ? (
        <DocumentSummaryAndExportCard
          docKind={docKind}
          metadata={metadata}
          selectedMode={selectedMode}
          txtData={txtData}
          txtScanResult={txtScanResult}
          txtSanitized={effectiveTxtSanitized}
          csvSanitized={effectiveCsvSanitized}
          rowIssues={csvData?.rowIssues ?? []}
          integrityReport={isOutputStale ? null : integrityReport}
          exportBundle={activeExportBundle}
          formulaPolicy={formulaPolicy}
          partialExportConfirmed={partialExportConfirmed}
          downloadSuccessMessage={downloadSuccess}
          downloadErrorMessage={downloadError}
          onChangeFormulaPolicy={setFormulaPolicy}
          onTogglePartialExportConfirm={setPartialExportConfirmed}
          onDownload={handleDownloadExport}
        />
      ) : null}

      {/* Reused Stage 5/6 Entity Results Table for TXT Selective Redaction */}
      {docKind === 'txt' && syntheticTxtScanResult ? (
        <EntityResultsTable
          scanResult={syntheticTxtScanResult}
          isResultsStale={isScanStale}
          activeEntityId={inspectedEntity?.id ?? null}
          selectionBuckets={txtSelectionBuckets}
          sanitizationResult={effectiveTxtSanitized?.sanitizationResult ?? null}
          manualSelections={resolvedTxtManualSelections}
          onToggleEntity={(entity) =>
            setTxtSelectionBuckets((prev) => toggleEntitySelection(entity, prev))
          }
          onSelectAll={() =>
            setTxtSelectionBuckets(selectAllEntities(syntheticTxtScanResult.entities))
          }
          onExcludeAll={() =>
            setTxtSelectionBuckets(excludeAllEntities(syntheticTxtScanResult.entities))
          }
          onApproveReviewItems={() =>
            setTxtSelectionBuckets((prev) => approveReviewEntities(prev))
          }
          onToggleCategorySelection={(category: DetectionEntityType, shouldSelect: boolean) =>
            setTxtSelectionBuckets((prev) =>
              setCategorySelection(syntheticTxtScanResult.entities, category, shouldSelect, prev),
            )
          }
          onRemoveManualSelection={(id) =>
            setTxtManualSelections((prev) => prev.filter((item) => item.id !== id))
          }
          onInspectEntity={(entity) => setInspectedEntity(entity)}
        />
      ) : null}

      {/* Reused Stage 5/6 Inspection Drawer for TXT or CSV Entities */}
      <EntityDetailsDrawer
        entity={inspectedEntity}
        selectedMode={selectedMode}
        fullMaskToken={fullMaskToken}
        partialPolicies={partialPolicies}
        selectionBuckets={
          docKind === 'csv'
            ? {
                selectedEntityIds: csvMatches
                  .filter((m) => m.selectionState === 'selected')
                  .map((m) => m.entity.id),
                excludedEntityIds: csvMatches
                  .filter((m) => m.selectionState === 'excluded')
                  .map((m) => m.entity.id),
                requiresReviewEntityIds: csvMatches
                  .filter((m) => m.selectionState === 'requires_review')
                  .map((m) => m.entity.id),
              }
            : txtSelectionBuckets
        }
        onToggleSelection={(entity) => {
          if (docKind === 'csv') {
            const matched = csvMatches.find((m) => m.entity.id === entity.id);
            if (matched) {
              setCsvMatches((prev) => toggleCsvMatchSelection(prev, matched.id));
            }
          } else {
            setTxtSelectionBuckets((prev) => toggleEntitySelection(entity, prev));
          }
        }}
        onClose={() => setInspectedEntity(null)}
      />
    </div>
  );
}
