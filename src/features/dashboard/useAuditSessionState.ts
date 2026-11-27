import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  clearAllPersistedAuditMetadata,
  formatLocalTimeLabel,
  getLocalDateKey,
  saveAuditMetadataSnapshot,
} from '../audit/storage/auditRetentionStore.ts';
import type {
  UnifiedAuditEvent,
  UnifiedAuditOperation,
} from '../audit/types/audit.ts';
import {
  auditSessionReducer,
  createInitialAuditSessionState,
  deriveAuditEventKind,
} from './auditSessionReducer.ts';

export function useAuditSessionState() {
  const [state, dispatch] = useReducer(auditSessionReducer, undefined, createInitialAuditSessionState);
  const operationCounterRef = useRef<number>(state.operations.length);

  // Persist snapshot whenever revision or opt-in changes intentionally
  useEffect(() => {
    if (state.revision === 0 && !state.optIn) {
      return;
    }
    const saveRes = saveAuditMetadataSnapshot(state.operations, state.events, state.optIn);
    if (!saveRes.ok && saveRes.error) {
      dispatch({ type: 'SET_RETENTION_NOTICE', notice: saveRes.error });
    }
  }, [state.events, state.operations, state.optIn, state.revision]);

  const recordUnifiedAuditEvent = useCallback(
    (
      evt: Omit<UnifiedAuditEvent, 'eventId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'>,
    ) => {
      const now = new Date();
      const nextEvent: UnifiedAuditEvent = {
        ...evt,
        eventId: `EVT-${now.getTime()}-${Math.random().toString(36).slice(2, 6)}`,
        timestampIso: now.toISOString(),
        localDateKey: getLocalDateKey(now),
        localTimeLabel: formatLocalTimeLabel(now),
      };
      dispatch({ type: 'RECORD_EVENT', event: nextEvent });
    },
    [],
  );

  const recordUnifiedOperation = useCallback(
    (
      op: Omit<UnifiedAuditOperation, 'operationId' | 'timestampIso' | 'localDateKey' | 'localTimeLabel'>,
    ): string => {
      const now = new Date();
      operationCounterRef.current += 1;
      const dateStamp = getLocalDateKey(now).replace(/-/g, '');
      const opId = `OP-${dateStamp}-${String(operationCounterRef.current).padStart(3, '0')}`;
      const record: UnifiedAuditOperation = {
        ...op,
        operationId: opId,
        timestampIso: now.toISOString(),
        localDateKey: getLocalDateKey(now),
        localTimeLabel: formatLocalTimeLabel(now),
      };

      const newEvt: UnifiedAuditEvent = {
        eventId: `EVT-${now.getTime()}-${operationCounterRef.current}`,
        timestampIso: record.timestampIso,
        localDateKey: record.localDateKey,
        localTimeLabel: record.localTimeLabel,
        kind: deriveAuditEventKind(op),
        title: `${record.documentFormat} Operation ${record.status}`,
        description: `${record.totalOccurrencesSanitized} sanitized across ${record.uniqueEntitiesDetected} unique entity/ies (${record.totalOccurrencesDetected} detected).`,
        sourceType: record.sourceType,
        modeUsed: record.configLog.sanitizationMode,
        status:
          record.status === 'COMPLETED'
            ? 'success'
            : record.status === 'PARTIAL' || record.status === 'CANCELLED'
              ? 'warning'
              : 'danger',
        operationId: opId,
      };

      dispatch({ type: 'RECORD_OPERATION', record, event: newEvt });
      return opId;
    },
    [],
  );

  const markOperationExported = useCallback((operationId: string, format: 'TXT' | 'CSV') => {
    const now = new Date();
    const evt: UnifiedAuditEvent = {
      eventId: `EVT-EXP-${now.getTime()}`,
      timestampIso: now.toISOString(),
      localDateKey: getLocalDateKey(now),
      localTimeLabel: formatLocalTimeLabel(now),
      kind: 'export_initiated',
      title: `Sanitized ${format} Download Initiated`,
      description: `Verified ${format} document bundle exported locally for operation ${operationId}.`,
      sourceType: format === 'TXT' ? 'txt' : 'csv',
      status: 'success',
      operationId,
    };
    dispatch({ type: 'MARK_EXPORTED', operationId, format, event: evt });
  }, []);

  const markOperationComparisonViewed = useCallback((operationId: string) => {
    dispatch({ type: 'MARK_COMPARISON_VIEWED', operationId });
  }, []);

  const setAuditPersistenceOptIn = useCallback(
    (enabled: boolean) => {
      if (!enabled) {
        clearAllPersistedAuditMetadata();
        dispatch({
          type: 'SET_OPT_IN',
          enabled: false,
          notice: 'Local metadata retention disabled and stored browser copy purged.',
        });
        return;
      }
      const res = saveAuditMetadataSnapshot(state.operations, state.events, true);
      dispatch({
        type: 'SET_OPT_IN',
        enabled: true,
        notice: res.ok
          ? 'Opt-in metadata-only retention enabled in browser localStorage.'
          : (res.error ?? 'Failed to persist metadata.'),
      });
    },
    [state.events, state.operations],
  );

  const deleteAuditOperation = useCallback((operationId: string) => {
    dispatch({ type: 'DELETE_OPERATION', operationId });
  }, []);

  const clearAllAuditHistory = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  return {
    unifiedOperations: state.operations,
    unifiedAuditEvents: state.events,
    auditPersistenceOptIn: state.optIn,
    auditRetentionNotice: state.retentionNotice,
    setAuditPersistenceOptIn,
    recordUnifiedOperation,
    markOperationExported,
    markOperationComparisonViewed,
    recordUnifiedAuditEvent,
    deleteAuditOperation,
    clearAllAuditHistory,
  };
}
