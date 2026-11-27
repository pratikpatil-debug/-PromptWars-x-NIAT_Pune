import {
  clearAllPersistedAuditMetadata,
  loadAuditOptInPreference,
  loadPersistedAuditSnapshot,
} from '../audit/storage/auditRetentionStore.ts';
import type {
  UnifiedAuditEvent,
  UnifiedAuditOperation,
} from '../audit/types/audit.ts';

export interface AuditSessionState {
  operations: ReadonlyArray<UnifiedAuditOperation>;
  events: ReadonlyArray<UnifiedAuditEvent>;
  optIn: boolean;
  retentionNotice: string | null;
  revision: number;
}

export type AuditSessionAction =
  | {
      type: 'RECORD_OPERATION';
      record: UnifiedAuditOperation;
      event: UnifiedAuditEvent;
    }
  | {
      type: 'RECORD_EVENT';
      event: UnifiedAuditEvent;
    }
  | {
      type: 'MARK_EXPORTED';
      operationId: string;
      format: 'TXT' | 'CSV';
      event: UnifiedAuditEvent;
    }
  | {
      type: 'MARK_COMPARISON_VIEWED';
      operationId: string;
    }
  | {
      type: 'DELETE_OPERATION';
      operationId: string;
    }
  | {
      type: 'CLEAR_ALL';
    }
  | {
      type: 'SET_OPT_IN';
      enabled: boolean;
      notice: string | null;
    }
  | {
      type: 'SET_RETENTION_NOTICE';
      notice: string | null;
    };

export function createInitialAuditSessionState(): AuditSessionState {
  const loaded = loadPersistedAuditSnapshot();
  return {
    operations: loaded.value?.operations ?? [],
    events: loaded.value?.events ?? [],
    optIn: loadAuditOptInPreference(),
    retentionNotice: loaded.error ?? null,
    revision: 0,
  };
}

export function deriveAuditEventKind(
  op: Pick<UnifiedAuditOperation, 'status' | 'sourceType'>,
): UnifiedAuditEvent['kind'] {
  if (op.status === 'FAILED') {
    return 'operation_failed';
  }
  if (op.status === 'CANCELLED') {
    return 'operation_cancelled';
  }
  if (op.sourceType === 'raw_text') {
    return 'raw_text_completed';
  }
  return op.sourceType === 'txt' ? 'txt_completed' : 'csv_completed';
}

export function auditSessionReducer(
  state: AuditSessionState,
  action: AuditSessionAction,
): AuditSessionState {
  switch (action.type) {
    case 'RECORD_OPERATION':
      return {
        ...state,
        operations: [action.record, ...state.operations.slice(0, 199)],
        events: [action.event, ...state.events.slice(0, 399)],
        revision: state.revision + 1,
      };
    case 'RECORD_EVENT':
      return {
        ...state,
        events: [action.event, ...state.events.slice(0, 399)],
        revision: state.revision + 1,
      };
    case 'MARK_EXPORTED':
      return {
        ...state,
        operations: state.operations.map((op) =>
          op.operationId === action.operationId
            ? { ...op, exportInitiated: true, exportFormat: action.format }
            : op,
        ),
        events: [action.event, ...state.events.slice(0, 399)],
        revision: state.revision + 1,
      };
    case 'MARK_COMPARISON_VIEWED': {
      const target = state.operations.find((op) => op.operationId === action.operationId);
      if (!target || target.comparisonSummary?.diffGenerated) {
        return state;
      }
      return {
        ...state,
        operations: state.operations.map((op) =>
          op.operationId === action.operationId
            ? {
                ...op,
                comparisonSummary: {
                  changedUnitsCount: op.totalOccurrencesSanitized,
                  unchangedUnitsCount: op.excludedOccurrences,
                  diffGenerated: true,
                },
              }
            : op,
        ),
        revision: state.revision + 1,
      };
    }
    case 'DELETE_OPERATION':
      return {
        ...state,
        operations: state.operations.filter((op) => op.operationId !== action.operationId),
        revision: state.revision + 1,
      };
    case 'CLEAR_ALL':
      clearAllPersistedAuditMetadata();
      return {
        ...state,
        operations: [],
        events: [],
        retentionNotice: 'All audit history metadata cleared from memory and local storage.',
        revision: 0,
      };
    case 'SET_OPT_IN':
      if (!action.enabled) {
        clearAllPersistedAuditMetadata();
      }
      return {
        ...state,
        optIn: action.enabled,
        retentionNotice: action.notice,
      };
    case 'SET_RETENTION_NOTICE':
      if (state.retentionNotice === action.notice) {
        return state;
      }
      return {
        ...state,
        retentionNotice: action.notice,
      };
  }
}
