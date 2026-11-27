import type {
  UnifiedAuditEvent,
  UnifiedAuditOperation,
} from '../types/audit.ts';

export const AUDIT_METADATA_STORAGE_KEY = 'nulvyra.audit.metadata.v1';
export const AUDIT_OPT_IN_STORAGE_KEY = 'nulvyra.audit.optin.v1';
export const MAX_RETAINED_OPERATIONS = 200;
export const MAX_RETAINED_EVENTS = 400;

export interface PersistedAuditSnapshot {
  version: 1;
  savedAtIso: string;
  operations: UnifiedAuditOperation[];
  events: UnifiedAuditEvent[];
}

export interface RetentionResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
}

const FORBIDDEN_AUDIT_KEYS = new Set([
  'rawText',
  'sourceText',
  'originalText',
  'sanitizedText',
  'decodedText',
  'matchedValue',
  'rawValue',
  'customTerms',
  'placeholderMap',
  'pseudonymMap',
  'reverseMapping',
  'rawBytes',
  'fileName',
  'originalValue',
  'sanitizedValue',
]);

/**
 * Recursively asserts that an audit payload does not carry raw sensitive text,
 * source filenames, custom term strings, or secret placeholder mappings.
 */
export function containsForbiddenAuditFields(payload: unknown): boolean {
  if (payload === null || typeof payload !== 'object') {
    return false;
  }
  if (Array.isArray(payload)) {
    return payload.some((item) => containsForbiddenAuditFields(item));
  }
  for (const [key, val] of Object.entries(payload)) {
    if (FORBIDDEN_AUDIT_KEYS.has(key)) {
      return true;
    }
    if (containsForbiddenAuditFields(val)) {
      return true;
    }
  }
  return false;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatLocalTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getRelativeDateGroupLabel(
  localDateKey: string,
  nowDate: Date = new Date(),
): 'Today' | 'Yesterday' | 'Previous Dates' {
  const todayKey = getLocalDateKey(nowDate);
  if (localDateKey === todayKey) {
    return 'Today';
  }
  const yesterday = new Date(nowDate);
  yesterday.setDate(nowDate.getDate() - 1);
  if (localDateKey === getLocalDateKey(yesterday)) {
    return 'Yesterday';
  }
  return 'Previous Dates';
}

function getStorageSafe(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const probeKey = '__nulvyra_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadAuditOptInPreference(storage?: Storage | null): boolean {
  const store = storage === undefined ? getStorageSafe() : storage;
  if (!store) {
    return false;
  }
  try {
    return store.getItem(AUDIT_OPT_IN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveAuditMetadataSnapshot(
  operations: ReadonlyArray<UnifiedAuditOperation>,
  events: ReadonlyArray<UnifiedAuditEvent>,
  optInEnabled: boolean,
  storage?: Storage | null,
): RetentionResult<void> {
  const store = storage === undefined ? getStorageSafe() : storage;
  if (!optInEnabled) {
    // Explicit privacy guarantee: when opt-in persistence is disabled, purge any stored audit metadata
    if (store) {
      try {
        store.removeItem(AUDIT_OPT_IN_STORAGE_KEY);
        store.removeItem(AUDIT_METADATA_STORAGE_KEY);
      } catch {
        // Ignore cleanup storage errors cleanly
      }
    }
    return { ok: true };
  }

  if (!store) {
    return {
      ok: false,
      error: 'Browser localStorage is unavailable or blocked; keeping metadata in memory only.',
    };
  }

  const boundedOps = operations.slice(0, MAX_RETAINED_OPERATIONS);
  const boundedEvents = events.slice(0, MAX_RETAINED_EVENTS);
  const snapshot: PersistedAuditSnapshot = {
    version: 1,
    savedAtIso: new Date().toISOString(),
    operations: boundedOps,
    events: boundedEvents,
  };

  if (containsForbiddenAuditFields(snapshot)) {
    return {
      ok: false,
      error: 'Blocked storing audit snapshot because forbidden content fields were detected.',
    };
  }

  try {
    store.setItem(AUDIT_OPT_IN_STORAGE_KEY, 'true');
    store.setItem(AUDIT_METADATA_STORAGE_KEY, JSON.stringify(snapshot));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to write metadata to browser storage (quota or privacy mode restriction).',
    };
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function loadPersistedAuditSnapshot(
  storage?: Storage | null,
): RetentionResult<PersistedAuditSnapshot | null> {
  const store = storage === undefined ? getStorageSafe() : storage;
  if (!store) {
    return { ok: true, value: null };
  }
  try {
    if (store.getItem(AUDIT_OPT_IN_STORAGE_KEY) !== 'true') {
      return { ok: true, value: null };
    }
    const raw = store.getItem(AUDIT_METADATA_STORAGE_KEY);
    if (!raw) {
      return { ok: true, value: null };
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      !isPlainRecord(parsed) ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.operations) ||
      !Array.isArray(parsed.events) ||
      containsForbiddenAuditFields(parsed)
    ) {
      store.removeItem(AUDIT_METADATA_STORAGE_KEY);
      return {
        ok: false,
        value: null,
        error: 'Stored audit metadata was invalid and cleared for safety.',
      };
    }
    return {
      ok: true,
      value: {
        version: 1,
        savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
        operations: parsed.operations,
        events: parsed.events,
      },
    };
  } catch {
    return {
      ok: false,
      value: null,
      error: 'Unable to parse stored audit metadata safely.',
    };
  }
}

export function clearAllPersistedAuditMetadata(storage?: Storage | null): RetentionResult<void> {
  const store = storage === undefined ? getStorageSafe() : storage;
  if (!store) {
    return { ok: true };
  }
  try {
    store.removeItem(AUDIT_METADATA_STORAGE_KEY);
    store.removeItem(AUDIT_OPT_IN_STORAGE_KEY);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Failed to clear browser localStorage metadata entries.',
    };
  }
}
