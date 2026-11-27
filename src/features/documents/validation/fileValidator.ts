import type {
  DocumentFileMetadata,
  DocumentResourceLimits,
  SupportedDocumentExtension,
  SupportedTextEncoding,
} from '../types/document.ts';

export const DEFAULT_DOCUMENT_LIMITS: DocumentResourceLimits = {
  maxTxtBytes: 2 * 1024 * 1024, // 2 MB conservative local browser limit
  maxCsvBytes: 5 * 1024 * 1024, // 5 MB conservative local browser limit
  maxCsvCells: 150_000, // Protects UI responsiveness across per-cell PII scanning
};

const BLOCKED_MIME_PREFIXES = ['image/', 'audio/', 'video/'] as const;

const BLOCKED_EXACT_MIMES = new Set([
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/octet-stream',
]);

const ALLOWED_TEXT_MIMES = new Set([
  '',
  'text/plain',
  'text/csv',
  'application/csv',
  'text/x-csv',
  'application/x-csv',
  'text/comma-separated-values',
  'application/vnd.ms-excel',
]);

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractFileExtension(fileName: string): string {
  const cleanName = fileName.trim();
  const lastDot = cleanName.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === cleanName.length - 1) {
    return '';
  }
  return cleanName.slice(lastDot + 1).toLowerCase();
}

export function inspectDocumentBom(
  bytes: Uint8Array,
): 'utf-8-bom' | 'utf-16le' | 'utf-16be' | 'none' {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return 'utf-8-bom';
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return 'utf-16le';
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return 'utf-16be';
  }
  return 'none';
}

function detectBinaryMagicSignature(bytes: Uint8Array): string | null {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'PDF document header (%PDF-)';
  }
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return 'ZIP/OOXML archive header (DOCX/XLSX/ZIP)';
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'PNG image header';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG image header';
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'GIF image header';
  }
  return null;
}

export interface RawDocumentInput {
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  bytes: Uint8Array;
}

export interface DecodedDocumentResult {
  metadata: DocumentFileMetadata;
  decodedText: string | null;
}

/**
 * Validates extension, MIME metadata, size bounds, BOM/binary signatures,
 * and strict text decoding before any parsing or PII scanning runs.
 */
export function validateAndDecodeDocument(
  input: RawDocumentInput,
  limits: DocumentResourceLimits = DEFAULT_DOCUMENT_LIMITS,
  forcedEncoding?: SupportedTextEncoding,
): DecodedDocumentResult {
  const { fileName, fileSizeBytes, mimeType, bytes } = input;
  const extension = extractFileExtension(fileName);
  const normalizedExtension: SupportedDocumentExtension | null =
    extension === 'txt' || extension === 'csv' ? extension : null;
  const normalizedMime = mimeType.trim().toLowerCase().split(';')[0] ?? '';
  const bom = inspectDocumentBom(bytes);

  const initialEncoding: SupportedTextEncoding =
    forcedEncoding ?? (bom === 'none' ? 'utf-8' : bom);

  const baseMeta: DocumentFileMetadata = {
    fileName,
    extension,
    normalizedExtension,
    fileSizeBytes,
    mimeType: mimeType || 'text/plain (unspecified)',
    bomDetected: bom,
    detectedEncoding: bom === 'none' ? 'utf-8' : bom,
    selectedEncoding: initialEncoding,
    hasEncodingError: false,
    validationStatus: 'VALID',
  };

  if (!normalizedExtension) {
    return {
      metadata: {
        ...baseMeta,
        validationStatus: 'INVALID',
        validationMessage: `Unsupported file extension ".${extension || 'unknown'}". Only .txt and .csv files are supported.`,
      },
      decodedText: null,
    };
  }

  if (
    BLOCKED_EXACT_MIMES.has(normalizedMime) ||
    BLOCKED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix)) ||
    (normalizedMime.length > 0 && !ALLOWED_TEXT_MIMES.has(normalizedMime))
  ) {
    return {
      metadata: {
        ...baseMeta,
        validationStatus: 'INVALID',
        validationMessage: `Unsupported MIME type "${mimeType}". Only plain text (.txt) and CSV (.csv) documents are accepted.`,
      },
      decodedText: null,
    };
  }

  if (fileSizeBytes === 0 || bytes.byteLength === 0) {
    return {
      metadata: {
        ...baseMeta,
        validationStatus: 'INVALID',
        validationMessage: 'The uploaded file is empty (0 bytes). Choose a non-empty TXT or CSV file.',
      },
      decodedText: null,
    };
  }

  const maxAllowedBytes =
    normalizedExtension === 'csv' ? limits.maxCsvBytes : limits.maxTxtBytes;
  if (fileSizeBytes > maxAllowedBytes || bytes.byteLength > maxAllowedBytes) {
    return {
      metadata: {
        ...baseMeta,
        validationStatus: 'INVALID',
        validationMessage: `File size (${formatByteSize(fileSizeBytes)}) exceeds the safe local browser limit of ${formatByteSize(maxAllowedBytes)} for .${normalizedExtension} files. Split the file into smaller parts rather than truncating sensitive data silently.`,
      },
      decodedText: null,
    };
  }

  const binarySig = detectBinaryMagicSignature(bytes);
  if (binarySig) {
    return {
      metadata: {
        ...baseMeta,
        validationStatus: 'INVALID',
        validationMessage: `Invalid file content: detected a binary ${binarySig}, which is not valid TXT or CSV text.`,
      },
      decodedText: null,
    };
  }

  // Determine actual payload bytes to decode and encoding label
  let encodingToUse: SupportedTextEncoding = forcedEncoding ?? (bom === 'none' ? 'utf-8' : bom);
  let payload = bytes;

  if (encodingToUse === 'utf-8-bom') {
    if (bom === 'utf-8-bom') {
      payload = bytes.subarray(3);
    }
  } else if (encodingToUse === 'utf-16le') {
    if (bom === 'utf-16le') {
      payload = bytes.subarray(2);
    }
  } else if (encodingToUse === 'utf-16be') {
    if (bom === 'utf-16be') {
      payload = bytes.subarray(2);
    }
  } else if (bom === 'utf-8-bom') {
    encodingToUse = 'utf-8-bom';
    payload = bytes.subarray(3);
  } else if (bom === 'utf-16le') {
    encodingToUse = 'utf-16le';
    payload = bytes.subarray(2);
  } else if (bom === 'utf-16be') {
    encodingToUse = 'utf-16be';
    payload = bytes.subarray(2);
  }

  if (payload.byteLength === 0) {
    return {
      metadata: {
        ...baseMeta,
        selectedEncoding: encodingToUse,
        validationStatus: 'INVALID',
        validationMessage: 'The file contains only a Byte Order Mark (BOM) with no text content.',
      },
      decodedText: null,
    };
  }

  if ((encodingToUse === 'utf-16le' || encodingToUse === 'utf-16be') && payload.byteLength % 2 !== 0) {
    return {
      metadata: {
        ...baseMeta,
        detectedEncoding: bom === 'none' ? 'unknown' : bom,
        selectedEncoding: encodingToUse,
        hasEncodingError: true,
        encodingErrorMessage: `Invalid ${encodingToUse.toUpperCase()} byte length (${payload.byteLength} bytes is odd). Choose a different encoding or verify file integrity.`,
        validationStatus: 'NEEDS_CONFIRMATION',
        validationMessage: 'Encoding decoding failed; confirm encoding selection.',
      },
      decodedText: null,
    };
  }

  const decoderLabel = encodingToUse === 'utf-8-bom' ? 'utf-8' : encodingToUse;
  let decodedText: string;

  try {
    const decoder = new TextDecoder(decoderLabel, { fatal: true });
    decodedText = decoder.decode(payload);
  } catch {
    return {
      metadata: {
        ...baseMeta,
        detectedEncoding: bom === 'none' ? 'unknown' : bom,
        selectedEncoding: encodingToUse,
        hasEncodingError: true,
        encodingErrorMessage: `Failed to decode bytes using ${encodingToUse.toUpperCase()} without replacement characters. The file may use UTF-16 without a BOM or another legacy encoding.`,
        validationStatus: 'NEEDS_CONFIRMATION',
        validationMessage: 'Encoding mismatch detected — select an explicit supported encoding or verify source bytes.',
      },
      decodedText: null,
    };
  }

  // Strip a stray U+FEFF if a UTF-8 decoder ran on BOM bytes when forced
  if (decodedText.startsWith('\uFEFF')) {
    decodedText = decodedText.slice(1);
  }

  // Guard against binary files disguised as .txt/.csv with UTF-8/UTF-16 fallback
  if (decodedText.includes('\u0000')) {
    return {
      metadata: {
        ...baseMeta,
        detectedEncoding: 'unknown',
        selectedEncoding: encodingToUse,
        hasEncodingError: true,
        encodingErrorMessage:
          'Decoded stream contains null (0x00) bytes, indicating binary content or an unmatching UTF-16 byte order. Try switching UTF-16 LE/BE or upload a plain text file.',
        validationStatus: 'NEEDS_CONFIRMATION',
        validationMessage: 'Null bytes detected — confirm encoding or replace with a plain text file.',
      },
      decodedText: null,
    };
  }

  if (decodedText.trim().length === 0) {
    return {
      metadata: {
        ...baseMeta,
        selectedEncoding: encodingToUse,
        validationStatus: 'INVALID',
        validationMessage: 'The decoded document contains only whitespace and no readable text.',
      },
      decodedText: null,
    };
  }

  return {
    metadata: {
      ...baseMeta,
      detectedEncoding: bom === 'none' ? encodingToUse : bom,
      selectedEncoding: encodingToUse,
      validationStatus: 'VALID',
    },
    decodedText,
  };
}
