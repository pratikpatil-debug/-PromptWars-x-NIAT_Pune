import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { detectPiiAsync } from '../detection/engine/detectPii.ts';
import {
  ALL_ADVANCED_TYPES,
  DEFAULT_ADVANCED_ENABLED,
} from '../detection/engine/detectorRegistry.ts';
import type {
  AdvancedEntityType,
  DetectedEntity,
  DetectionEngineResult,
  DetectionEntityType,
  DetectionPreset,
} from '../detection/types/detection.ts';
import {
  SANITIZATION_PRESETS,
  sanitizeText,
} from '../sanitization/engine/sanitizationEngine.ts';
import {
  createEmptyUndoRedoStack,
  pushUndoSnapshot,
  redoSnapshot,
  undoSnapshot,
  type UndoRedoStack,
} from '../sanitization/history/undoRedoManager.ts';
import {
  createManualSelectionFromRange,
} from '../sanitization/manual-redaction/manualRedactionManager.ts';
import {
  DEFAULT_FULL_MASK_TOKEN,
} from '../sanitization/modes/fullMaskEngine.ts';
import { clonePartialPolicies } from '../sanitization/policies/maskingPolicyRegistry.ts';
import {
  approveReviewEntities,
  EMPTY_SELECTION_BUCKETS,
  excludeAllEntities,
  initializeEntitySelections,
  selectAllEntities,
  setCategorySelection,
  toggleEntitySelection,
  type SelectionBuckets,
} from '../sanitization/selection/entitySelectionManager.ts';
import type {
  CustomTermRule,
  EntityPartialPolicy,
  ManualRedactionSelection,
  PartialMaskPolicyMap,
  SanitizationConfigSnapshot,
  SanitizationLifecycleState,
  SanitizationMode,
  SanitizationPresetId,
  SanitizationResult,
} from '../sanitization/types/redaction.ts';
import { useMotionState } from '../../hooks/usePrefersReducedMotion.ts';
import {
  DashboardUIContext,
  type DashboardUIContextValue,
  type SessionScanEvent,
} from './dashboardContextValue.ts';
import {
  buildRawTextConfigLog,
  buildRawTextOperationRecord,
  buildStaleScanErrorResult,
  formatSessionTimestamp,
  mergeManualSelections,
  sameCategorySet,
} from './sanitizationSessionHelpers.ts';
import { useAuditSessionState } from './useAuditSessionState.ts';

export interface DashboardUIProviderProps {
  children: ReactNode;
}

/**
 * Ephemeral in-memory dashboard UI, detection, and sanitization session provider.
 * Keeps raw text, entities, custom terms, and pseudonym mappings strictly in
 * React memory with zero localStorage, sessionStorage, or network persistence.
 */
export function DashboardUIProvider({ children }: DashboardUIProviderProps) {
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarExpanded((prev) => !prev), []);
  const { motionPreference, setMotionPreference } = useMotionState();
  const reducedMotionOverride = motionPreference === 'reduced';
  const setReducedMotionOverride = useCallback(
    (enabled: boolean) => {
      setMotionPreference(enabled ? 'reduced' : 'system');
    },
    [setMotionPreference],
  );
  const [editorDraftText, setEditorDraftTextState] = useState('');
  const [selectedMode, setSelectedModeState] = useState<SanitizationMode>('full_mask');
  const [showDemoDistribution, setShowDemoDistribution] = useState(false);
  const [showDemoFindings, setShowDemoFindings] = useState(false);

  const [detectionPreset, setDetectionPresetState] = useState<DetectionPreset>('essential_pii');
  const [enabledAdvancedCategories, setEnabledAdvancedCategories] = useState<
    ReadonlyArray<AdvancedEntityType>
  >(DEFAULT_ADVANCED_ENABLED);
  const [autoScanEnabled, setAutoScanEnabled] = useState(true);
  const [isComposing, setIsComposing] = useState(false);

  const [scanResult, setScanResult] = useState<DetectionEngineResult | null>(null);
  const [scannedSourceText, setScannedSourceText] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const clearScanError = useCallback(() => setScanError(null), []);
  const [totalScansCompleted, setTotalScansCompleted] = useState(0);
  const [recentScanEvents, setRecentScanEvents] = useState<ReadonlyArray<SessionScanEvent>>([]);

  const [sanitizationPreset, setSanitizationPreset] = useState<SanitizationPresetId | null>(
    'maximum_privacy',
  );
  const [fullMaskToken, setFullMaskTokenState] = useState<string>(DEFAULT_FULL_MASK_TOKEN);
  const [partialPolicies, setPartialPolicies] = useState<PartialMaskPolicyMap>(() =>
    clonePartialPolicies(),
  );
  const [selectionBuckets, setSelectionBuckets] = useState<SelectionBuckets>(EMPTY_SELECTION_BUCKETS);
  const [manualSelections, setManualSelections] = useState<ReadonlyArray<ManualRedactionSelection>>(
    [],
  );
  const [customTerms, setCustomTerms] = useState<ReadonlyArray<CustomTermRule>>([]);
  const [sanitizationResult, setSanitizationResult] = useState<SanitizationResult | null>(null);
  const [totalSanitizationsCompleted, setTotalSanitizationsCompleted] = useState(0);
  const [undoRedoStack, setUndoRedoStack] = useState<UndoRedoStack>(createEmptyUndoRedoStack);

  const [workspaceInputTab, setWorkspaceInputTab] = useState<'text' | 'document'>('text');
  const [preferredDocTypeHint, setPreferredDocTypeHint] = useState<'txt' | 'csv' | null>(null);
  const [totalDocumentsSanitized, setTotalDocumentsSanitized] = useState(0);
  const [documentResetNonce, setDocumentResetNonce] = useState(0);

  const {
    unifiedOperations,
    unifiedAuditEvents,
    auditPersistenceOptIn,
    auditRetentionNotice,
    setAuditPersistenceOptIn,
    recordUnifiedOperation,
    markOperationExported,
    markOperationComparisonViewed,
    recordUnifiedAuditEvent,
    deleteAuditOperation,
    clearAllAuditHistory,
  } = useAuditSessionState();

  const abortControllerRef = useRef<AbortController | null>(null);
  const inputRevisionRef = useRef<number>(0);
  const lastLiveAuditSignatureRef = useRef<string>('');

  const invalidateInFlightScan = useCallback(() => {
    inputRevisionRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const cancelDetectionScan = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsScanning(false);
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const createSnapshot = useCallback(
    (): SanitizationConfigSnapshot => ({
      sourceTextSnapshot: editorDraftText,
      presetId: sanitizationPreset,
      mode: selectedMode,
      fullMaskToken,
      partialPolicies: clonePartialPolicies(partialPolicies),
      selectedEntityIds: [...selectionBuckets.selectedEntityIds],
      excludedEntityIds: [...selectionBuckets.excludedEntityIds],
      requiresReviewEntityIds: [...selectionBuckets.requiresReviewEntityIds],
      manualSelections: [...manualSelections],
      customTerms: [...customTerms],
    }),
    [
      customTerms,
      editorDraftText,
      fullMaskToken,
      manualSelections,
      partialPolicies,
      sanitizationPreset,
      selectedMode,
      selectionBuckets,
    ],
  );

  const recordUndoBeforeChange = useCallback(() => {
    const snap = createSnapshot();
    setUndoRedoStack((prev) => pushUndoSnapshot(prev, snap));
  }, [createSnapshot]);

  const setEditorDraftText = useCallback(
    (nextText: string) => {
      invalidateInFlightScan();
      setEditorDraftTextState(nextText);
      setScanError(null);
      setIsScanning(false);
      // Input changes invalidate previous sanitized output and manual cursor selections immediately
      setManualSelections([]);
      setSanitizationResult(null);
      setUndoRedoStack(createEmptyUndoRedoStack());
      if (nextText.trim().length === 0) {
        setScanResult(null);
        setScannedSourceText('');
        setSelectionBuckets(EMPTY_SELECTION_BUCKETS);
      }
    },
    [invalidateInFlightScan],
  );

  const setDetectionPreset = useCallback(
    (preset: DetectionPreset) => {
      invalidateInFlightScan();
      setDetectionPresetState(preset);
      setScanError(null);
      setIsScanning(false);
      setSanitizationResult(null);
    },
    [invalidateInFlightScan],
  );

  const setSelectedMode = useCallback(
    (mode: SanitizationMode) => {
      if (mode === selectedMode) {
        return;
      }
      recordUndoBeforeChange();
      setSelectedModeState(mode);
      setSanitizationPreset(null);
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange, selectedMode],
  );

  const applySanitizationPreset = useCallback(
    (presetId: SanitizationPresetId) => {
      const preset = SANITIZATION_PRESETS.find((p) => p.id === presetId);
      if (!preset) {
        return;
      }
      recordUndoBeforeChange();
      setSanitizationPreset(presetId);
      setSelectedModeState(preset.mode);
      setPartialPolicies((prev) => {
        const next = clonePartialPolicies(prev);
        next.email = { ...next.email, hideDomain: preset.hideEmailAndUpiDomains };
        next.upi_id = { ...next.upi_id, hideDomain: preset.hideEmailAndUpiDomains };
        return next;
      });
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const setFullMaskToken = useCallback(
    (token: string) => {
      recordUndoBeforeChange();
      setFullMaskTokenState(token);
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const updatePartialPolicy = useCallback(
    (entityType: DetectionEntityType | 'manual', patch: Partial<EntityPartialPolicy>) => {
      recordUndoBeforeChange();
      setPartialPolicies((prev) => ({
        ...prev,
        [entityType]: {
          ...prev[entityType],
          ...patch,
        },
      }));
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const resetPartialPolicies = useCallback(() => {
    recordUndoBeforeChange();
    setPartialPolicies(clonePartialPolicies());
    setFullMaskTokenState(DEFAULT_FULL_MASK_TOKEN);
    setSanitizationResult(null);
  }, [recordUndoBeforeChange]);

  const runDetectionScan = useCallback(
    async (
      overrideText?: string,
      options?: { expectedRevision?: number; recordLiveSanitizationAudit?: boolean },
    ): Promise<DetectionEngineResult | null> => {
      const targetText = overrideText ?? editorDraftText;
      const expectedRevision = options?.expectedRevision ?? inputRevisionRef.current;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsScanning(true);
      setScanError(null);

      try {
        const result = await detectPiiAsync(
          targetText,
          {
            preset: detectionPreset,
            enabledAdvancedCategories,
          },
          controller.signal,
        );

        if (controller.signal.aborted || expectedRevision !== inputRevisionRef.current) {
          return null;
        }

        const freshBuckets = initializeEntitySelections(result.entities);
        setScanResult(result);
        setScannedSourceText(targetText);
        setSelectionBuckets(freshBuckets);
        setSanitizationResult(null);
        setUndoRedoStack(createEmptyUndoRedoStack());
        setIsScanning(false);

        if (targetText.trim().length > 0 && !result.inputExceededLimit) {
          setTotalScansCompleted((prev) => prev + 1);
          setRecentScanEvents((prev) => [
            {
              id: `scan-${Date.now()}-${prev.length + 1}`,
              eventKind: 'detection',
              timestampLabel: formatSessionTimestamp(),
              presetLabel:
                detectionPreset === 'essential_pii' ? 'Essential PII' : 'Advanced India',
              totalOccurrences: result.totalOccurrences,
              uniqueEntities: result.uniqueEntities,
              rejectedCount: result.rejectedCandidates.length,
              durationMs: result.durationMs,
              scannedLength: result.scannedLength,
            },
            ...prev.slice(0, 24),
          ]);

          if (options?.recordLiveSanitizationAudit) {
            const auditSig = `${detectionPreset}|${enabledAdvancedCategories.join(',')}|${selectedMode}|${targetText.length}|${result.totalOccurrences}`;
            if (auditSig !== lastLiveAuditSignatureRef.current) {
              lastLiveAuditSignatureRef.current = auditSig;
              const liveManual = mergeManualSelections(targetText, manualSelections, customTerms);
              const liveSan = sanitizeText({
                sourceText: targetText,
                detectedEntities: result.entities,
                selectedEntityIds: freshBuckets.selectedEntityIds,
                excludedEntityIds: freshBuckets.excludedEntityIds,
                requiresReviewEntityIds: freshBuckets.requiresReviewEntityIds,
                manualSelections: liveManual,
                mode: selectedMode,
                fullMaskToken,
                partialPolicies,
              });
              if (liveSan.summary.status === 'SANITIZED' && !liveSan.error) {
                setTotalSanitizationsCompleted((prev) => prev + 1);
              }
              recordUnifiedOperation(
                buildRawTextOperationRecord({
                  detectedScan: result,
                  result: liveSan,
                  configLog: buildRawTextConfigLog({
                    detectionPreset,
                    enabledAdvancedCategories,
                    selectedMode,
                    sanitizationPreset,
                  }),
                }),
              );
            }
          }
        }

        return result;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          if (expectedRevision === inputRevisionRef.current) {
            setIsScanning(false);
          }
          return null;
        }
        if (expectedRevision === inputRevisionRef.current) {
          setScanError(
            'Detection scan encountered an unexpected error. Your draft remains strictly in browser memory. Click Retry Scan to try again.',
          );
          setScanResult(null);
          setSanitizationResult(null);
          setIsScanning(false);
        }
        return null;
      }
    },
    [
      customTerms,
      detectionPreset,
      editorDraftText,
      enabledAdvancedCategories,
      fullMaskToken,
      manualSelections,
      partialPolicies,
      recordUnifiedOperation,
      sanitizationPreset,
      selectedMode,
    ],
  );

  const liveScanRunnerRef = useRef(runDetectionScan);
  useEffect(() => {
    liveScanRunnerRef.current = runDetectionScan;
  }, [runDetectionScan]);

  useEffect(() => {
    if (!autoScanEnabled || isComposing || editorDraftText.trim().length === 0) {
      return;
    }

    const scheduledRevision = inputRevisionRef.current;
    const timer = window.setTimeout(() => {
      if (scheduledRevision !== inputRevisionRef.current) {
        return;
      }
      void liveScanRunnerRef.current(editorDraftText, {
        expectedRevision: scheduledRevision,
        recordLiveSanitizationAudit: true,
      });
    }, 240);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    autoScanEnabled,
    detectionPreset,
    editorDraftText,
    enabledAdvancedCategories,
    isComposing,
  ]);

  const toggleAdvancedCategory = useCallback(
    (category: AdvancedEntityType) => {
      invalidateInFlightScan();
      setEnabledAdvancedCategories((prev) =>
        prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category],
      );
      setSanitizationResult(null);
    },
    [invalidateInFlightScan],
  );

  const setAllAdvancedCategories = useCallback(
    (enabled: boolean) => {
      invalidateInFlightScan();
      setEnabledAdvancedCategories(enabled ? [...ALL_ADVANCED_TYPES] : []);
      setSanitizationResult(null);
    },
    [invalidateInFlightScan],
  );

  const clearDetectionResults = useCallback(() => {
    inputRevisionRef.current += 1;
    cancelDetectionScan();
    setScanError(null);
    setScanResult(null);
    setScannedSourceText('');
    setSelectionBuckets(EMPTY_SELECTION_BUCKETS);
    setSanitizationResult(null);
  }, [cancelDetectionScan]);

  const clearEditorDraft = useCallback(() => {
    inputRevisionRef.current += 1;
    cancelDetectionScan();
    setScanError(null);
    setEditorDraftTextState('');
    setScanResult(null);
    setScannedSourceText('');
    setSelectionBuckets(EMPTY_SELECTION_BUCKETS);
    setManualSelections([]);
    setSanitizationResult(null);
    setUndoRedoStack(createEmptyUndoRedoStack());
  }, [cancelDetectionScan]);

  const isResultsStale = useMemo(() => {
    if (!scanResult) {
      return false;
    }
    if (editorDraftText !== scannedSourceText) {
      return true;
    }
    if (scanResult.presetUsed !== detectionPreset) {
      return true;
    }
    if (
      detectionPreset === 'advanced_india' &&
      !sameCategorySet(scanResult.enabledAdvancedCategories, enabledAdvancedCategories)
    ) {
      return true;
    }
    return false;
  }, [
    detectionPreset,
    editorDraftText,
    enabledAdvancedCategories,
    scanResult,
    scannedSourceText,
  ]);

  const resolvedManualSelections = useMemo(
    () => mergeManualSelections(editorDraftText, manualSelections, customTerms),
    [customTerms, editorDraftText, manualSelections],
  );

  const toggleEntitySelectionById = useCallback(
    (entity: DetectedEntity) => {
      recordUndoBeforeChange();
      setSelectionBuckets((prev) => toggleEntitySelection(entity, prev));
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const setCategorySelectionState = useCallback(
    (category: DetectionEntityType, shouldSelect: boolean) => {
      if (!scanResult) {
        return;
      }
      recordUndoBeforeChange();
      setSelectionBuckets((prev) =>
        setCategorySelection(scanResult.entities, category, shouldSelect, prev),
      );
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange, scanResult],
  );

  const selectAllDetected = useCallback(() => {
    if (!scanResult) {
      return;
    }
    recordUndoBeforeChange();
    setSelectionBuckets(selectAllEntities(scanResult.entities));
    setSanitizationResult(null);
  }, [recordUndoBeforeChange, scanResult]);

  const excludeAllDetected = useCallback(() => {
    if (!scanResult) {
      return;
    }
    recordUndoBeforeChange();
    setSelectionBuckets(excludeAllEntities(scanResult.entities));
    setSanitizationResult(null);
  }, [recordUndoBeforeChange, scanResult]);

  const approveAllReviewItems = useCallback(() => {
    recordUndoBeforeChange();
    setSelectionBuckets((prev) => approveReviewEntities(prev));
    setSanitizationResult(null);
  }, [recordUndoBeforeChange]);

  const addManualSelectionRange = useCallback(
    (startIndex: number, endIndex: number): string | null => {
      const created = createManualSelectionFromRange(
        editorDraftText,
        startIndex,
        endIndex,
        manualSelections.length,
      );
      const selection = created.selection;
      if (!selection) {
        return created.error ?? 'Could not add manual selection.';
      }
      recordUndoBeforeChange();
      setManualSelections((prev) => [...prev, selection]);
      setSanitizationResult(null);
      return null;
    },
    [editorDraftText, manualSelections.length, recordUndoBeforeChange],
  );

  const removeManualSelection = useCallback(
    (id: string) => {
      recordUndoBeforeChange();
      setManualSelections((prev) => prev.filter((item) => item.id !== id));
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const addCustomTerm = useCallback(
    (term: string, caseSensitive: boolean, wholeWord: boolean) => {
      const trimmed = term.trim();
      if (trimmed.length === 0) {
        return;
      }
      recordUndoBeforeChange();
      setCustomTerms((prev) => [
        ...prev,
        {
          id: `term-${Date.now()}-${prev.length + 1}`,
          term: trimmed,
          caseSensitive,
          wholeWord,
        },
      ]);
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const removeCustomTerm = useCallback(
    (id: string) => {
      recordUndoBeforeChange();
      setCustomTerms((prev) => prev.filter((item) => item.id !== id));
      setSanitizationResult(null);
    },
    [recordUndoBeforeChange],
  );

  const executeSanitizeWithState = useCallback(
    (params: {
      targetText: string;
      detectedScan: DetectionEngineResult | null;
      buckets: SelectionBuckets;
      manualList: ReadonlyArray<ManualRedactionSelection>;
    }): SanitizationResult => {
      const { targetText, detectedScan, buckets, manualList } = params;
      const result = sanitizeText({
        sourceText: targetText,
        detectedEntities: detectedScan?.entities ?? [],
        selectedEntityIds: buckets.selectedEntityIds,
        excludedEntityIds: buckets.excludedEntityIds,
        requiresReviewEntityIds: buckets.requiresReviewEntityIds,
        manualSelections: manualList,
        mode: selectedMode,
        fullMaskToken,
        partialPolicies,
      });

      setSanitizationResult(result);

      if (result.summary.status === 'SANITIZED' && !result.error) {
        setTotalSanitizationsCompleted((prev) => prev + 1);
        setRecentScanEvents((prev) => [
          {
            id: `san-${Date.now()}-${prev.length + 1}`,
            eventKind: 'sanitization',
            timestampLabel: formatSessionTimestamp(),
            presetLabel:
              selectedMode === 'full_mask'
                ? 'Full Mask'
                : selectedMode === 'partial_mask'
                  ? 'Partial Mask'
                  : 'Pseudonymization',
            totalOccurrences: result.summary.totalSanitizedOccurrences,
            uniqueEntities: result.summary.uniqueEntitiesSanitized,
            rejectedCount: result.summary.excludedEntitiesCount,
            durationMs: result.summary.durationMs,
            scannedLength: targetText.length,
            modeUsed: selectedMode,
          },
          ...prev.slice(0, 24),
        ]);
      }

      if (
        (result.summary.status === 'SANITIZED' ||
          result.summary.status === 'NO_CHANGES' ||
          Boolean(result.error))
      ) {
        recordUnifiedOperation(
          buildRawTextOperationRecord({
            detectedScan,
            result,
            configLog: buildRawTextConfigLog({
              detectionPreset,
              enabledAdvancedCategories,
              selectedMode,
              sanitizationPreset,
            }),
          }),
        );
      }

      return result;
    },
    [
      detectionPreset,
      enabledAdvancedCategories,
      fullMaskToken,
      partialPolicies,
      recordUnifiedOperation,
      sanitizationPreset,
      selectedMode,
    ],
  );

  const runSanitization = useCallback(() => {
    if (isResultsStale) {
      setSanitizationResult(
        buildStaleScanErrorResult({
          selectedMode,
          excludedCount: selectionBuckets.excludedEntityIds.length,
          requiresReviewCount: selectionBuckets.requiresReviewEntityIds.length,
        }),
      );
      return;
    }

    executeSanitizeWithState({
      targetText: editorDraftText,
      detectedScan: scanResult,
      buckets: selectionBuckets,
      manualList: resolvedManualSelections,
    });
  }, [
    editorDraftText,
    executeSanitizeWithState,
    isResultsStale,
    resolvedManualSelections,
    scanResult,
    selectedMode,
    selectionBuckets,
  ]);

  const scanAndSanitize = useCallback(
    async (overrideText?: string) => {
      const targetText = overrideText ?? editorDraftText;
      if (targetText.trim().length === 0) {
        executeSanitizeWithState({
          targetText,
          detectedScan: null,
          buckets: EMPTY_SELECTION_BUCKETS,
          manualList: [],
        });
        return;
      }

      const detected = await runDetectionScan(targetText);
      if (!detected || detected.inputExceededLimit) {
        return;
      }

      const freshBuckets = initializeEntitySelections(detected.entities);
      const freshManual = mergeManualSelections(targetText, manualSelections, customTerms);
      executeSanitizeWithState({
        targetText,
        detectedScan: detected,
        buckets: freshBuckets,
        manualList: freshManual,
      });
    },
    [
      customTerms,
      editorDraftText,
      executeSanitizeWithState,
      manualSelections,
      runDetectionScan,
    ],
  );

  const applyRestoredSnapshot = useCallback((restored: SanitizationConfigSnapshot) => {
    setSanitizationPreset(restored.presetId);
    setSelectedModeState(restored.mode);
    setFullMaskTokenState(restored.fullMaskToken);
    setPartialPolicies(clonePartialPolicies(restored.partialPolicies));
    setSelectionBuckets({
      selectedEntityIds: [...restored.selectedEntityIds],
      excludedEntityIds: [...restored.excludedEntityIds],
      requiresReviewEntityIds: [...restored.requiresReviewEntityIds],
    });
    setManualSelections([...restored.manualSelections]);
    setCustomTerms([...restored.customTerms]);
    setSanitizationResult(null);
  }, []);

  const undoSanitizationConfig = useCallback(() => {
    const current = createSnapshot();
    const { nextStack, restored } = undoSnapshot(undoRedoStack, current);
    if (!restored) {
      return;
    }
    setUndoRedoStack(nextStack);
    applyRestoredSnapshot(restored);
  }, [applyRestoredSnapshot, createSnapshot, undoRedoStack]);

  const redoSanitizationConfig = useCallback(() => {
    const current = createSnapshot();
    const { nextStack, restored } = redoSnapshot(undoRedoStack, current);
    if (!restored) {
      return;
    }
    setUndoRedoStack(nextStack);
    applyRestoredSnapshot(restored);
  }, [applyRestoredSnapshot, createSnapshot, undoRedoStack]);

  const resetSanitizationState = useCallback(() => {
    recordUndoBeforeChange();
    setSelectedModeState('full_mask');
    setSanitizationPreset('maximum_privacy');
    setFullMaskTokenState(DEFAULT_FULL_MASK_TOKEN);
    setPartialPolicies(clonePartialPolicies());
    setManualSelections([]);
    setCustomTerms([]);
    setSanitizationResult(null);
    if (scanResult && !isResultsStale) {
      setSelectionBuckets(initializeEntitySelections(scanResult.entities));
    }
  }, [isResultsStale, recordUndoBeforeChange, scanResult]);

  const clearEntireSession = useCallback(() => {
    invalidateInFlightScan();
    lastLiveAuditSignatureRef.current = '';
    setIsScanning(false);
    setScanError(null);
    setEditorDraftTextState('');
    setScanResult(null);
    setScannedSourceText('');
    setSelectionBuckets(EMPTY_SELECTION_BUCKETS);
    setManualSelections([]);
    setCustomTerms([]);
    setSanitizationResult(null);
    setRecentScanEvents([]);
    setTotalScansCompleted(0);
    setTotalSanitizationsCompleted(0);
    setSelectedModeState('full_mask');
    setSanitizationPreset('maximum_privacy');
    setFullMaskTokenState(DEFAULT_FULL_MASK_TOKEN);
    setPartialPolicies(clonePartialPolicies());
    setUndoRedoStack(createEmptyUndoRedoStack());
    setTotalDocumentsSanitized(0);
    setPreferredDocTypeHint(null);
    setDocumentResetNonce((prev) => prev + 1);
    recordUnifiedAuditEvent({
      kind: 'session_cleared',
      title: 'Workspace Session Cleared',
      description: 'Active buffers, temporary scans, and in-memory state wiped cleanly.',
      sourceType: 'system',
      status: 'neutral',
    });
  }, [invalidateInFlightScan, recordUnifiedAuditEvent]);

  const recordDocumentSessionEvent = useCallback(
    (
      event: Omit<SessionScanEvent, 'id' | 'timestampLabel'>,
      incrementSanitizedCount: boolean = false,
    ) => {
      setRecentScanEvents((prev) => [
        {
          ...event,
          id: `doc-${Date.now()}-${prev.length + 1}`,
          timestampLabel: formatSessionTimestamp(),
        },
        ...prev.slice(0, 24),
      ]);
      if (incrementSanitizedCount) {
        setTotalDocumentsSanitized((prev) => prev + 1);
      }
    },
    [],
  );

  const isUpdatingPreview =
    autoScanEnabled &&
    editorDraftText.trim().length > 0 &&
    !scanError &&
    (isScanning || isComposing || isResultsStale || scanResult === null);

  const effectiveSanitizationResult = useMemo<SanitizationResult | null>(() => {
    if (!autoScanEnabled) {
      return sanitizationResult;
    }
    if (
      isUpdatingPreview ||
      scanError !== null ||
      editorDraftText.trim().length === 0 ||
      scanResult === null
    ) {
      return null;
    }
    return sanitizeText({
      sourceText: editorDraftText,
      detectedEntities: scanResult.entities,
      selectedEntityIds: selectionBuckets.selectedEntityIds,
      excludedEntityIds: selectionBuckets.excludedEntityIds,
      requiresReviewEntityIds: selectionBuckets.requiresReviewEntityIds,
      manualSelections: resolvedManualSelections,
      mode: selectedMode,
      fullMaskToken,
      partialPolicies,
    });
  }, [
    autoScanEnabled,
    editorDraftText,
    fullMaskToken,
    isUpdatingPreview,
    partialPolicies,
    resolvedManualSelections,
    sanitizationResult,
    scanError,
    scanResult,
    selectedMode,
    selectionBuckets,
  ]);

  const lifecycleState = useMemo<SanitizationLifecycleState>(() => {
    if (isScanning || isUpdatingPreview) {
      return 'DETECTION_PENDING';
    }
    if (editorDraftText.trim().length === 0) {
      return 'EMPTY';
    }
    if (
      scanError ||
      effectiveSanitizationResult?.error ||
      effectiveSanitizationResult?.summary.status === 'FAILED'
    ) {
      return 'FAILED';
    }
    if (isResultsStale) {
      return 'STALE_RESULTS';
    }
    if (effectiveSanitizationResult && effectiveSanitizationResult.summary.status === 'SANITIZED') {
      return 'SANITIZED';
    }
    if (effectiveSanitizationResult && effectiveSanitizationResult.summary.status === 'NO_CHANGES') {
      return 'NO_CHANGES';
    }
    if (!scanResult) {
      return resolvedManualSelections.length > 0 ? 'READY_TO_SANITIZE' : 'INPUT_READY';
    }
    if (
      selectionBuckets.selectedEntityIds.length === 0 &&
      resolvedManualSelections.length === 0 &&
      selectionBuckets.requiresReviewEntityIds.length > 0
    ) {
      return 'REVIEW_REQUIRED';
    }
    if (
      selectionBuckets.selectedEntityIds.length > 0 ||
      resolvedManualSelections.length > 0
    ) {
      return 'READY_TO_SANITIZE';
    }
    return 'DETECTED';
  }, [
    editorDraftText,
    effectiveSanitizationResult,
    isResultsStale,
    isScanning,
    isUpdatingPreview,
    resolvedManualSelections.length,
    scanError,
    scanResult,
    selectionBuckets.requiresReviewEntityIds.length,
    selectionBuckets.selectedEntityIds.length,
  ]);

  const value = useMemo<DashboardUIContextValue>(
    () => ({
      sidebarExpanded,
      setSidebarExpanded,
      toggleSidebar,
      motionPreference,
      setMotionPreference,
      reducedMotionOverride,
      setReducedMotionOverride,
      editorDraftText,
      setEditorDraftText,
      clearEditorDraft,
      selectedMode,
      setSelectedMode,
      showDemoDistribution,
      setShowDemoDistribution,
      showDemoFindings,
      setShowDemoFindings,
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
      isComposing,
      setIsComposing,
      isUpdatingPreview,
      scanError,
      clearScanError,
      totalScansCompleted,
      recentScanEvents,
      runDetectionScan,
      scanAndSanitize,
      cancelDetectionScan,
      clearDetectionResults,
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
      manualSelections,
      customTerms,
      resolvedManualSelections,
      addManualSelectionRange,
      removeManualSelection,
      addCustomTerm,
      removeCustomTerm,
      sanitizationResult: effectiveSanitizationResult,
      totalSanitizationsCompleted,
      runSanitization,
      resetSanitizationState,
      clearEntireSession,
      canUndo:
        undoRedoStack.past.length > 0 &&
        undoRedoStack.past[undoRedoStack.past.length - 1]?.sourceTextSnapshot === editorDraftText,
      canRedo:
        undoRedoStack.future.length > 0 &&
        undoRedoStack.future[0]?.sourceTextSnapshot === editorDraftText,
      undoSanitizationConfig,
      redoSanitizationConfig,
      workspaceInputTab,
      setWorkspaceInputTab,
      preferredDocTypeHint,
      setPreferredDocTypeHint,
      totalDocumentsSanitized,
      documentResetNonce,
      recordDocumentSessionEvent,
      unifiedOperations,
      unifiedAuditEvents,
      auditPersistenceOptIn,
      auditRetentionNotice,
      setAuditPersistenceOptIn,
      recordUnifiedOperation,
      markOperationExported,
      markOperationComparisonViewed,
      recordUnifiedAuditEvent,
      deleteAuditOperation,
      clearAllAuditHistory,
    }),
    [
      addCustomTerm,
      addManualSelectionRange,
      applySanitizationPreset,
      approveAllReviewItems,
      auditPersistenceOptIn,
      auditRetentionNotice,
      autoScanEnabled,
      cancelDetectionScan,
      clearAllAuditHistory,
      clearDetectionResults,
      clearEditorDraft,
      clearEntireSession,
      clearScanError,
      customTerms,
      deleteAuditOperation,
      detectionPreset,
      documentResetNonce,
      editorDraftText,
      effectiveSanitizationResult,
      enabledAdvancedCategories,
      excludeAllDetected,
      fullMaskToken,
      isComposing,
      isResultsStale,
      isScanning,
      isUpdatingPreview,
      lifecycleState,
      manualSelections,
      markOperationComparisonViewed,
      markOperationExported,
      motionPreference,
      partialPolicies,
      preferredDocTypeHint,
      recentScanEvents,
      recordDocumentSessionEvent,
      recordUnifiedAuditEvent,
      recordUnifiedOperation,
      redoSanitizationConfig,
      reducedMotionOverride,
      removeCustomTerm,
      removeManualSelection,
      resetPartialPolicies,
      resetSanitizationState,
      resolvedManualSelections,
      runDetectionScan,
      runSanitization,
      sanitizationPreset,
      scanAndSanitize,
      scanError,
      scanResult,
      scannedSourceText,
      selectAllDetected,
      selectedMode,
      selectionBuckets,
      setAllAdvancedCategories,
      setAuditPersistenceOptIn,
      setCategorySelectionState,
      setDetectionPreset,
      setEditorDraftText,
      setFullMaskToken,
      setIsComposing,
      setMotionPreference,
      setReducedMotionOverride,
      setSelectedMode,
      showDemoDistribution,
      showDemoFindings,
      sidebarExpanded,
      toggleAdvancedCategory,
      toggleEntitySelectionById,
      toggleSidebar,
      totalDocumentsSanitized,
      totalSanitizationsCompleted,
      totalScansCompleted,
      undoRedoStack.future,
      undoRedoStack.past,
      undoSanitizationConfig,
      unifiedAuditEvents,
      unifiedOperations,
      updatePartialPolicy,
      workspaceInputTab,
    ],
  );

  return (
    <DashboardUIContext.Provider value={value}>
      {children}
    </DashboardUIContext.Provider>
  );
}
