const HEX_GROUP_PATTERN = /^[0-9a-fA-F]{1,4}$/;

/**
 * Validates strict decimal IPv4 octets (0-255, rejecting leading zeros such as "01").
 */
export function isValidIPv4(candidate: string): boolean {
  const octets = candidate.split('.');
  if (octets.length !== 4) {
    return false;
  }

  for (const octet of octets) {
    if (octet.length === 0 || octet.length > 3) {
      return false;
    }
    if (octet.length > 1 && octet.startsWith('0')) {
      return false;
    }
    for (let i = 0; i < octet.length; i += 1) {
      const code = octet.charCodeAt(i);
      if (code < 48 || code > 57) {
        return false;
      }
    }
    const numeric = Number(octet);
    if (!Number.isInteger(numeric) || numeric < 0 || numeric > 255) {
      return false;
    }
  }

  return true;
}

export interface IPv6ParseResult {
  valid: boolean;
  compressed: boolean;
  normalized?: string;
  reason?: string;
}

/**
 * Validates full, compressed (::), and IPv4-mapped IPv6 literals without
 * backtracking-prone regular expressions.
 */
export function parseIPv6(candidate: string): IPv6ParseResult {
  if (candidate.length < 2 || candidate.length > 45) {
    return { valid: false, compressed: false, reason: 'Invalid IPv6 string length' };
  }

  const doubleColonParts = candidate.split('::');
  if (doubleColonParts.length > 2) {
    return { valid: false, compressed: false, reason: 'Multiple "::" compressions are invalid' };
  }

  const compressed = doubleColonParts.length === 2;
  const leftRaw = doubleColonParts[0] ?? '';
  const rightRaw = doubleColonParts[1] ?? '';

  const leftGroups = leftRaw.length === 0 ? [] : leftRaw.split(':');
  const rightGroups = rightRaw.length === 0 ? [] : rightRaw.split(':');

  // Detect optional embedded trailing IPv4 segment (e.g., ::ffff:192.0.2.128)
  let embeddedIPv4Groups: string[] = [];
  if (rightGroups.length > 0) {
    const lastRight = rightGroups[rightGroups.length - 1] ?? '';
    if (lastRight.includes('.')) {
      if (!isValidIPv4(lastRight)) {
        return { valid: false, compressed, reason: 'Invalid embedded IPv4 segment' };
      }
      const octets = lastRight.split('.').map((o) => Number(o));
      const high = (((octets[0] ?? 0) << 8) | (octets[1] ?? 0)).toString(16).padStart(4, '0');
      const low = (((octets[2] ?? 0) << 8) | (octets[3] ?? 0)).toString(16).padStart(4, '0');
      rightGroups.pop();
      embeddedIPv4Groups = [high, low];
    }
  } else if (!compressed && leftGroups.length > 0) {
    const lastLeft = leftGroups[leftGroups.length - 1] ?? '';
    if (lastLeft.includes('.')) {
      if (!isValidIPv4(lastLeft)) {
        return { valid: false, compressed, reason: 'Invalid embedded IPv4 segment' };
      }
      const octets = lastLeft.split('.').map((o) => Number(o));
      const high = (((octets[0] ?? 0) << 8) | (octets[1] ?? 0)).toString(16).padStart(4, '0');
      const low = (((octets[2] ?? 0) << 8) | (octets[3] ?? 0)).toString(16).padStart(4, '0');
      leftGroups.pop();
      embeddedIPv4Groups = [high, low];
    }
  }

  for (const group of [...leftGroups, ...rightGroups]) {
    if (!HEX_GROUP_PATTERN.test(group)) {
      return { valid: false, compressed, reason: 'Malformed hexadecimal IPv6 hextet' };
    }
  }

  const totalProvided = leftGroups.length + rightGroups.length + embeddedIPv4Groups.length;
  if (compressed) {
    if (totalProvided >= 8) {
      return { valid: false, compressed, reason: 'Compressed "::" cannot span zero groups' };
    }
  } else if (totalProvided !== 8) {
    return { valid: false, compressed, reason: 'Uncompressed IPv6 must contain 8 groups' };
  }

  const zeroCount = compressed ? 8 - totalProvided : 0;
  const fullGroups = [
    ...leftGroups.map((g) => g.toLowerCase().padStart(4, '0')),
    ...Array.from({ length: zeroCount }, () => '0000'),
    ...rightGroups.map((g) => g.toLowerCase().padStart(4, '0')),
    ...embeddedIPv4Groups,
  ];

  return {
    valid: true,
    compressed,
    normalized: fullGroups.join(':'),
  };
}
