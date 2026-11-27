import { createContext } from 'react';
import type {
  AdvancedEntityType,
  DetectedEntity,
  DetectionEngineResult,
  DetectionEntityType,
  DetectionPreset,
} from '../detection/types/detection.ts';
import type { SelectionBuckets } from '../sanitization/selection/entitySelectionManager.ts';
import type {
  CustomTermRule,
  EntityPartialPolicy,
  ManualRedactionSelection,
  PartialMaskPolicyMap,
  SanitizationLifecycleState,
  SanitizationMode,
  SanitizationPresetId,
  SanitizationResult,
} from '../sanitization/types/redaction.ts';
import type {
  UnifiedAuditEvent,
  UnifiedAuditOperation,
} from '../audit/types/audit.ts';

export interface SessionScanEvent {
  id: string;
  eventKind: 'detection' | 'sanitization' | 'document_scan' | 'document_sanitization' | 'document_export';
  timestampLabel: string;
  presetLabel: string;
  totalOccurrences: number;
  uniqueEntities: number;
  rejectedCount: number;
  durationMs: number;
  scannedLength: number;
  modeUsed?: SanitizationMode;
  documentKind?: 'txt' | 'csv';
}

export type MotionPreference = 'system' | 'full' | 'reduced';

export interface DashboardUIContextValue {
  sidebarExpanded: boolean;
  setSidebarExpanded: (expanded: boolean) => void;
  toggleSidebar: () => void;
  motionPreference: MotionPreference;
  setMotionPreference: (pref: MotionPreference) => void;
  reducedMotionOverride: boolean;
  setReducedMotionOverride: (enabled: boolean) => void;
  editorDraftText: string;
  setEditorDraftText: (text: string) => void;
  clearEditorDraft: () => void;
  selectedMode: SanitizationMode;
  setSelectedMode: (mode: SanitizationMode) => void;
  showDemoDistribution: boolean;
  setShowDemoDistribution: (show: boolean) => void;
  showDemoFindings: boolean;
  setShowDemoFindings: (show: boolean) => void;

  // Stage 5 — Live Browser Detection State
  detectionPreset: DetectionPreset;
  setDetectionPreset: (preset: DetectionPreset) => void;
  enabledAdvancedCategories: ReadonlyArray<AdvancedEntityType>;
  toggleAdvancedCategory: (category: AdvancedEntityType) => void;
  setAllAdvancedCategories: (enabled: boolean) => void;
  autoScanEnabled: boolean;
  setAutoScanEnabled: (enabled: boolean) => void;
  scanResult: DetectionEngineResult | null;
  scannedSourceText: string;
  isResultsStale: boolean;
  isScanning: boolean;
  isComposing: boolean;
  setIsComposing: (composing: boolean) => void;
  isUpdatingPreview: boolean;
  scanError: string | null;
  clearScanError: () => void;
  totalScansCompleted: number;
  recentScanEvents: ReadonlyArray<SessionScanEvent>;
  runDetectionScan: (overrideText?: string) => Promise<DetectionEngineResult | null>;
  scanAndSanitize: (overrideText?: string) => Promise<void>;
  cancelDetectionScan: () => void;
  clearDetectionResults: () => void;

  // Stage 6 — Real Sanitization Engine & Session Controls
  lifecycleState: SanitizationLifecycleState;
  sanitizationPreset: SanitizationPresetId | null;
  applySanitizationPreset: (presetId: SanitizationPresetId) => void;
  fullMaskToken: string;
  setFullMaskToken: (token: string) => void;
  partialPolicies: PartialMaskPolicyMap;
  updatePartialPolicy: (
    entityType: DetectionEntityType | 'manual',
    patch: Partial<EntityPartialPolicy>,
  ) => void;
  resetPartialPolicies: () => void;
  selectionBuckets: SelectionBuckets;
  toggleEntitySelectionById: (entity: DetectedEntity) => void;
  setCategorySelectionState: (category: DetectionEntityType, shouldSelect: boolean) => void;
  selectAllDetected: () => void;
  excludeAllDetected: () => void;
  approveAllReviewItems: () => void;
  manualSelections: ReadonlyArray<ManualRedactionSelection>;
  customTerms: ReadonlyArray<CustomTermRule>;
  resolvedManualSelections: ReadonlyArray<ManualRedactionSelection>;
  addManualSelectionRange: (startIndex: number, endIndex: number) => string | null;
  removeManualSelection: (id: string) => void;
  addCustomTerm: (term: string, caseSensitive: boolean, wholeWord: boolean) => void;
  removeCustomTerm: (id: string) => void;
  sanitizationResult: SanitizationResult | null;
  totalSanitizationsCompleted: number;
  runSanitization: () => void;
  resetSanitizationState: () => void;
  clearEntireSession: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoSanitizationConfig: () => void;
  redoSanitizationConfig: () => void;

  // Stage 7 — Document Processing Session Metadata & Navigation
  workspaceInputTab: 'text' | 'document';
  setWorkspaceInputTab: (tab: 'text' | 'document') => void;
  preferredDocTypeHint: 'txt' | 'csv' | null;
  setPreferredDocTypeHint: (hint: 'txt' | 'csv' | null) => void;
  totalDocumentsSanitized: number;
  documentResetNonce: number;
  recordDocumentSessionEvent: (
    event: Omit<SessionScanEvent, 'id' | 'timestampLabel'>,
    incrementSanitizedCount?: boolean,
  ) => void;

  // Stage 8 — Unified Audit Operations, Events, Comparison Tracking & Opt-In Retention
  unifiedOperations: ReadonlyArray<UnifiedAuditOperation>;
  unifiedAuditEvents: ReadonlyArray<UnifiedAuditEvent>;
  auditPersistenceOptIn: boolean;
  auditRetentionNotice: string | null;
  setAuditPersistenceOptIn: (enabled: boolean) => void;
  recordUnifiedOperation: (
    op: Omit<UnifiedAuditOperation, 'operationId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'>,
  ) => string;
  markOperationExported: (operationId: string, format: 'TXT' | 'CSV') => void;
  markOperationComparisonViewed: (operationId: string) => void;
  recordUnifiedAuditEvent: (
    evt: Omit<UnifiedAuditEvent, 'eventId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'>,
  ) => void;
  deleteAuditOperation: (operationId: string) => void;
  clearAllAuditHistory: () => void;
}

export const DashboardUIContext = createContext<DashboardUIContextValue | null>(null);
