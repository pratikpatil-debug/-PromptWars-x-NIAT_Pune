import type { DetectionEntityType } from '../../detection/types/detection.ts';

export const PSEUDONYM_NAMESPACES: Record<DetectionEntityType | 'manual', string> = {
  email: 'EMAIL',
  phone: 'PHONE',
  ip: 'IP',
  pan: 'PAN',
  aadhaar: 'AADHAAR',
  credit_card: 'CARD',
  upi_id: 'UPI',
  ifsc: 'IFSC',
  bank_account: 'BANK_ACCOUNT',
  passport: 'PASSPORT',
  driving_licence: 'DRIVING_LICENCE',
  vehicle_registration: 'VEHICLE',
  pin_code: 'PINCODE',
  date_of_birth: 'DOB',
  address: 'ADDRESS',
  person_name: 'PERSON',
  manual: 'MANUAL',
};

export interface PlaceholderRegistry {
  getOrCreatePlaceholder: (
    entityType: DetectionEntityType | 'manual',
    canonicalKey: string,
  ) => string;
  getAssignedCount: () => number;
  clear: () => void;
}

/**
 * Ephemeral in-memory per-operation placeholder registry.
 * Guarantees deterministic numbering per category namespace without persistence.
 */
export function createPlaceholderRegistry(): PlaceholderRegistry {
  const counters = new Map<DetectionEntityType | 'manual', number>();
  const mapping = new Map<string, string>();
  const usedPlaceholders = new Set<string>();

  return {
    getOrCreatePlaceholder(entityType, canonicalKey) {
      const namespacedKey = `${entityType}:${canonicalKey}`;
      const existing = mapping.get(namespacedKey);
      if (existing) {
        return existing;
      }

      const prefix = PSEUDONYM_NAMESPACES[entityType] ?? 'ENTITY';
      let nextNum = (counters.get(entityType) ?? 0) + 1;
      let candidate = `${prefix}_${String(nextNum).padStart(2, '0')}`;

      while (usedPlaceholders.has(candidate)) {
        nextNum += 1;
        candidate = `${prefix}_${String(nextNum).padStart(2, '0')}`;
      }

      counters.set(entityType, nextNum);
      mapping.set(namespacedKey, candidate);
      usedPlaceholders.add(candidate);
      return candidate;
    },

    getAssignedCount() {
      return mapping.size;
    },

    clear() {
      counters.clear();
      mapping.clear();
      usedPlaceholders.clear();
    },
  };
}
