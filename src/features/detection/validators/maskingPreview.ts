import type { DetectionEntityType } from '../types/detection.ts';
import { extractDigits } from './luhn.ts';

/**
 * Creates a safe redacted preview string for table/drawer display and logs
 * so raw sensitive values are not exposed unless explicitly revealed by the user.
 */
export function createSafeDisplayValue(
  entityType: DetectionEntityType,
  rawValue: string,
): string {
  const trimmed = rawValue.trim();

  switch (entityType) {
    case 'email': {
      const atIndex = trimmed.indexOf('@');
      if (atIndex <= 0) {
        return '[masked-email]';
      }
      const local = trimmed.slice(0, atIndex);
      const domain = trimmed.slice(atIndex);
      return `${local[0] ?? '*'}***${domain}`;
    }

    case 'upi_id': {
      const atIndex = trimmed.indexOf('@');
      if (atIndex <= 0) {
        return '[masked-upi]';
      }
      const handle = trimmed.slice(0, atIndex);
      const provider = trimmed.slice(atIndex);
      return `${handle.slice(0, 2)}***${provider}`;
    }

    case 'phone': {
      const digits = extractDigits(trimmed);
      const tail = digits.slice(-4);
      return `******${tail}`;
    }

    case 'ip': {
      if (trimmed.includes(':')) {
        const prefix = trimmed.split(':').slice(0, 2).join(':');
        return `${prefix}:••••`;
      }
      const octets = trimmed.split('.');
      if (octets.length === 4) {
        return `${octets[0]}.${octets[1]}.x.x`;
      }
      return '[masked-ip]';
    }

    case 'pan': {
      if (trimmed.length === 10) {
        return `${trimmed.slice(0, 2)}*****${trimmed.slice(-2)}`;
      }
      return '[masked-pan]';
    }

    case 'aadhaar': {
      const digits = extractDigits(trimmed);
      return `XXXX XXXX ${digits.slice(-4)}`;
    }

    case 'credit_card': {
      const digits = extractDigits(trimmed);
      return `XXXX-XXXX-XXXX-${digits.slice(-4)}`;
    }

    case 'ifsc': {
      return `${trimmed.slice(0, 4)}0******`;
    }

    case 'bank_account': {
      const digits = extractDigits(trimmed);
      return `••••••${digits.slice(-4)}`;
    }

    case 'passport': {
      return `${trimmed.slice(0, 2)}*****${trimmed.slice(-1)}`;
    }

    case 'driving_licence':
    case 'vehicle_registration': {
      return `${trimmed.slice(0, 4)}••••${trimmed.slice(-2)}`;
    }

    case 'pin_code': {
      return `${trimmed.slice(0, 2)}••••`;
    }

    case 'date_of_birth': {
      return `••/••/${trimmed.slice(-4)}`;
    }

    case 'address':
    case 'person_name': {
      if (trimmed.length <= 4) {
        return '••••';
      }
      return `${trimmed.slice(0, 2)}•••• (${trimmed.length} chars)`;
    }
  }
}
