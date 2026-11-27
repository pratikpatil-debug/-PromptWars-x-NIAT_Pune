import Papa from 'papaparse';
import { applyCsvFormulaPolicy } from '../../documents/export/formulaInjectionGuard.ts';
import type { CsvColumnInfo } from '../../documents/types/document.ts';
import type { SanitizationMode } from '../../sanitization/types/redaction.ts';
import {
  containsForbiddenAuditFields,
  getLocalDateKey,
} from '../storage/auditRetentionStore.ts';
import type {
  AuditAggregateMetrics,
  AuditCategoryBreakdown,
  AuditReportFormat,
  AuditSourceType,
  UnifiedAuditOperation,
} from '../types/audit.ts';

export interface AuditReportFilterOptions {
  sourceFilter: 'all' | AuditSourceType;
  startDate: string; // '' or YYYY-MM-DD
  endDate: string; // '' or YYYY-MM-DD
  operationId?: string;
}

export interface GeneratedAuditReportBundle {
  reportId: string;
  generatedAtIso: string;
  format: AuditReportFormat;
  fileName: string;
  mimeType: string;
  serializedContent: string;
  blob: Blob;
  operationCount: number;
  validationErrors: ReadonlyArray<string>;
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateAuditFilterDates(
  startDate: string,
  endDate: string,
): { valid: boolean; error?: string } {
  if (startDate && !DATE_KEY_PATTERN.test(startDate)) {
    return { valid: false, error: 'Start date must use YYYY-MM-DD format.' };
  }
  if (endDate && !DATE_KEY_PATTERN.test(endDate)) {
    return { valid: false, error: 'End date must use YYYY-MM-DD format.' };
  }
  if (startDate && endDate && startDate > endDate) {
    return {
      valid: false,
      error: 'Start date cannot be later than End date.',
    };
  }
  return { valid: true };
}

export function filterAuditOperations(
  operations: ReadonlyArray<UnifiedAuditOperation>,
  filters: AuditReportFilterOptions,
): UnifiedAuditOperation[] {
  return operations.filter((op) => {
    if (filters.operationId && op.operationId !== filters.operationId) {
      return false;
    }
    if (filters.sourceFilter !== 'all' && op.sourceType !== filters.sourceFilter) {
      return false;
    }
    if (filters.startDate && op.localDateKey < filters.startDate) {
      return false;
    }
    if (filters.endDate && op.localDateKey > filters.endDate) {
      return false;
    }
    return true;
  });
}

export function computeAuditAggregates(
  operations: ReadonlyArray<UnifiedAuditOperation>,
): AuditAggregateMetrics {
  let rawTextOperations = 0;
  let txtOperations = 0;
  let csvOperations = 0;
  let successfulOperations = 0;
  let partialOperations = 0;
  let failedOperations = 0;
  let cancelledOperations = 0;
  let totalDetectedOccurrences = 0;
  let summedUniqueEntitiesPerOperation = 0;
  let totalSanitizedOccurrences = 0;
  let excludedOccurrences = 0;
  let rejectedFalsePositives = 0;
  let exportedDocumentsCount = 0;

  const modeCounts: Record<SanitizationMode, number> = {
    full_mask: 0,
    partial_mask: 0,
    pseudonymize: 0,
  };

  const categoryMap = new Map<
    string,
    {
      category: AuditCategoryBreakdown['category'];
      label: string;
      detectedOccurrences: number;
      uniqueEntities: number;
      sanitizedOccurrences: number;
    }
  >();

  for (const op of operations) {
    if (op.sourceType === 'raw_text') {
      rawTextOperations += 1;
    } else if (op.sourceType === 'txt') {
      txtOperations += 1;
    } else {
      csvOperations += 1;
    }

    if (op.status === 'COMPLETED') {
      successfulOperations += 1;
    } else if (op.status === 'PARTIAL') {
      partialOperations += 1;
    } else if (op.status === 'FAILED') {
      failedOperations += 1;
    } else {
      cancelledOperations += 1;
    }

    totalDetectedOccurrences += op.totalOccurrencesDetected;
    summedUniqueEntitiesPerOperation += op.uniqueEntitiesDetected;
    totalSanitizedOccurrences += op.totalOccurrencesSanitized;
    excludedOccurrences += op.excludedOccurrences;
    rejectedFalsePositives += op.rejectedFalsePositives;
    if (op.exportInitiated && (op.sourceType === 'txt' || op.sourceType === 'csv')) {
      exportedDocumentsCount += 1;
    }

    if (op.configLog.sanitizationMode) {
      modeCounts[op.configLog.sanitizationMode] += 1;
    }

    for (const cat of op.categoryBreakdown) {
      const existing = categoryMap.get(cat.category);
      if (existing) {
        existing.detectedOccurrences += cat.detectedOccurrences;
        existing.uniqueEntities += cat.uniqueEntities;
        existing.sanitizedOccurrences += cat.sanitizedOccurrences;
      } else {
        categoryMap.set(cat.category, { ...cat });
      }
    }
  }

  return {
    totalOperations: operations.length,
    rawTextOperations,
    txtOperations,
    csvOperations,
    successfulOperations,
    partialOperations,
    failedOperations,
    cancelledOperations,
    totalDetectedOccurrences,
    summedUniqueEntitiesPerOperation,
    totalSanitizedOccurrences,
    excludedOccurrences,
    rejectedFalsePositives,
    exportedDocumentsCount,
    categoriesAggregated: Array.from(categoryMap.values()),
    modeCounts,
  };
}

function buildReportFileName(format: AuditReportFormat, dateKey: string): string {
  switch (format) {
    case 'json':
      return `nulvyra_audit_report_${dateKey}.json`;
    case 'txt':
      return `nulvyra_processing_summary_${dateKey}.txt`;
    case 'csv':
      return `nulvyra_operations_${dateKey}.csv`;
  }
}

function validateOperationsIntegrity(operations: ReadonlyArray<UnifiedAuditOperation>): string[] {
  const errors: string[] = [];
  if (operations.length === 0) {
    errors.push('No matching processing operations exist for the selected scope.');
    return errors;
  }
  if (containsForbiddenAuditFields(operations)) {
    errors.push('Report blocked: forbidden raw sensitive field detected inside metadata record.');
  }
  for (const op of operations) {
    if (
      !Number.isFinite(op.totalOccurrencesDetected) ||
      op.totalOccurrencesDetected < 0 ||
      !Number.isFinite(op.totalOccurrencesSanitized) ||
      op.totalOccurrencesSanitized < 0 ||
      !Number.isFinite(op.uniqueEntitiesDetected) ||
      op.uniqueEntitiesDetected < 0
    ) {
      errors.push(`Invalid negative or non-finite counter in operation ${op.operationId}.`);
    }
    if (!op.timestampIso || Number.isNaN(Date.parse(op.timestampIso))) {
      errors.push(`Invalid timestamp in operation ${op.operationId}.`);
    }
  }
  return errors;
}

const REPORT_DISCLAIMER =
  'PRIVACY & LIMITATION NOTICE: NULVYRA reports contain browser-local operational metadata and aggregate counts only. Raw input text, sanitized output content, source filenames, custom terms, and pseudonym mappings are excluded. This report is an operational summary and does not constitute a tamper-proof enterprise ledger or legal compliance certification.';

/**
 * Generates validated JSON, readable TXT, or formula-safe CSV consolidated reports
 * from real Stage 5/6/7/8 operational metadata.
 */
export function generateConsolidatedAuditReport(params: {
  operations: ReadonlyArray<UnifiedAuditOperation>;
  filters: AuditReportFilterOptions;
  format: AuditReportFormat;
  now?: Date;
}): GeneratedAuditReportBundle | { error: string; validationErrors: ReadonlyArray<string> } {
  const now = params.now ?? new Date();
  const dateCheck = validateAuditFilterDates(params.filters.startDate, params.filters.endDate);
  if (!dateCheck.valid) {
    return {
      error: dateCheck.error ?? 'Invalid date range.',
      validationErrors: [dateCheck.error ?? 'Invalid date range.'],
    };
  }

  const filtered = filterAuditOperations(params.operations, params.filters);
  const validationErrors = validateOperationsIntegrity(filtered);
  if (validationErrors.length > 0) {
    return {
      error: validationErrors[0] ?? 'Report validation failed.',
      validationErrors,
    };
  }

  const aggregates = computeAuditAggregates(filtered);
  const dateKey = getLocalDateKey(now);
  const generatedAtIso = now.toISOString();
  const reportId = `RPT-${dateKey.replace(/-/g, '')}-${String(filtered.length).padStart(3, '0')}`;
  const fileName = buildReportFileName(params.format, dateKey);

  if (params.format === 'json') {
    const payload = {
      brand: 'NULVYRA',
      tagline: 'YOUR IDENTITY STAYS YOURS.',
      reportTitle: params.filters.operationId
        ? `NULVYRA Operation Audit Report (${params.filters.operationId})`
        : 'NULVYRA Consolidated Processing & Sanitization Report',
      reportId,
      generatedAtIso,
      dateRange: {
        startDate: params.filters.startDate || 'session-start',
        endDate: params.filters.endDate || dateKey,
      },
      scopeFilter: params.filters.sourceFilter,
      disclaimer: REPORT_DISCLAIMER,
      aggregates,
      operations: filtered,
    };

    const serialized = JSON.stringify(payload, null, 2);
    // Validate JSON serialization parses back cleanly
    JSON.parse(serialized);
    const mimeType = 'application/json;charset=utf-8';
    return {
      reportId,
      generatedAtIso,
      format: 'json',
      fileName,
      mimeType,
      serializedContent: serialized,
      blob: new Blob([serialized], { type: mimeType }),
      operationCount: filtered.length,
      validationErrors: [],
    };
  }

  if (params.format === 'txt') {
    const lines: string[] = [
      '====================================================================',
      'NULVYRA — CONSOLIDATED PRIVACY PROCESSING REPORT',
      'Tagline: YOUR IDENTITY STAYS YOURS.',
      `Report ID: ${reportId}`,
      `Generated: ${generatedAtIso}`,
      `Scope: ${params.filters.sourceFilter} | Date Range: ${params.filters.startDate || 'All'} to ${params.filters.endDate || 'All'}`,
      '====================================================================',
      '',
      'AGGREGATE PROCESSING SUMMARY (TOTAL vs. UNIQUE KEPT DISTINCT)',
      `- Total Operations: ${aggregates.totalOperations} (Raw Text: ${aggregates.rawTextOperations}, TXT: ${aggregates.txtOperations}, CSV: ${aggregates.csvOperations})`,
      `- Outcomes: Completed=${aggregates.successfulOperations}, Partial=${aggregates.partialOperations}, Failed=${aggregates.failedOperations}, Cancelled=${aggregates.cancelledOperations}`,
      `- Total Detected Occurrences: ${aggregates.totalDetectedOccurrences}`,
      `- Summed Per-Operation Unique Entities: ${aggregates.summedUniqueEntitiesPerOperation}`,
      `- Total Sanitized Occurrences: ${aggregates.totalSanitizedOccurrences}`,
      `- Excluded Matches: ${aggregates.excludedOccurrences} | Rejected Candidates: ${aggregates.rejectedFalsePositives}`,
      `- Documents Marked Exported: ${aggregates.exportedDocumentsCount}`,
      `- Modes Applied: Full Mask=${aggregates.modeCounts.full_mask}, Partial Mask=${aggregates.modeCounts.partial_mask}, Pseudonymize=${aggregates.modeCounts.pseudonymize}`,
      '',
      'ENTITY CATEGORY BREAKDOWN',
      ...(aggregates.categoriesAggregated.length > 0
        ? aggregates.categoriesAggregated.map(
            (cat) =>
              `  * ${cat.label}: detected=${cat.detectedOccurrences}, unique=${cat.uniqueEntities}, sanitized=${cat.sanitizedOccurrences}`,
          )
        : ['  * No sanitized entity categories recorded in matching operations.']),
      '',
      'OPERATION RECORDS & CONFIGURATION LOG (NO RAW PII STORED)',
      ...filtered.flatMap((op) => [
        `[${op.operationId}] ${op.timestampIso} | Source=${op.documentFormat} | Status=${op.status} | Mode=${op.configLog.sanitizationMode ?? 'scan_only'} | Integrity=${op.integrityStatus}`,
        `   Counts: detected=${op.totalOccurrencesDetected}, unique=${op.uniqueEntitiesDetected}, sanitized=${op.totalOccurrencesSanitized}, excluded=${op.excludedOccurrences}, review=${op.requiresReviewOccurrences}, duration=${op.durationMs}ms`,
        `   Config: preset=${op.configLog.detectionPreset}, advancedCount=${op.configLog.enabledAdvancedCategoriesCount}, exportInitiated=${op.exportInitiated ? op.exportFormat ?? 'YES' : 'NO'}`,
        ...(op.documentMetrics
          ? [
              `   Document Metrics: ${JSON.stringify(op.documentMetrics)}`,
            ]
          : []),
        ...(op.notes.length > 0 ? [`   Notes: ${op.notes.join(' | ')}`] : []),
      ]),
      '',
      REPORT_DISCLAIMER,
    ];

    const serialized = lines.join('\n');
    const mimeType = 'text/plain;charset=utf-8';
    return {
      reportId,
      generatedAtIso,
      format: 'txt',
      fileName,
      mimeType,
      serializedContent: serialized,
      blob: new Blob([serialized], { type: mimeType }),
      operationCount: filtered.length,
      validationErrors: [],
    };
  }

  // CSV Tabular Audit & Analytics Export
  const headerCols = [
    'Operation ID',
    'Timestamp (ISO)',
    'Local Date',
    'Source Type',
    'Status',
    'Detection Preset',
    'Sanitization Mode',
    'Unique Entities',
    'Detected Occurrences',
    'Sanitized Occurrences',
    'Excluded Occurrences',
    'Requires Review',
    'Integrity Status',
    'Export Initiated',
    'Export Format',
    'Duration (ms)',
    'Inspected Rows/Chars',
    'Sanitized Cells',
  ];

  const dataRows = filtered.map((op) => [
    op.operationId,
    op.timestampIso,
    op.localDateKey,
    op.documentFormat,
    op.status,
    op.configLog.detectionPreset,
    op.configLog.sanitizationMode ?? 'detection_only',
    String(op.uniqueEntitiesDetected),
    String(op.totalOccurrencesDetected),
    String(op.totalOccurrencesSanitized),
    String(op.excludedOccurrences),
    String(op.requiresReviewOccurrences),
    op.integrityStatus,
    op.exportInitiated ? 'Yes' : 'No',
    op.exportFormat ?? '-',
    String(op.durationMs),
    op.sourceType === 'csv'
      ? String(op.documentMetrics?.rowCount ?? 0)
      : String(op.documentMetrics?.charCount ?? 0),
    String(op.documentMetrics?.sanitizedCellCount ?? 0),
  ]);

  const colInfos: CsvColumnInfo[] = headerCols.map((h, index) => ({
    columnIndex: index,
    rawHeaderText: h,
    displayName: h,
    isDuplicateHeader: false,
    nonEmptyRowCount: dataRows.length,
    selectedForScan: true,
    headerSelectedForScan: false,
  }));

  const safeMatrix = applyCsvFormulaPolicy({
    headerCells: headerCols,
    rows: dataRows,
    hasHeaderRow: true,
    columns: colInfos,
    policy: 'safe_prefix_neutralize',
  });

  const serializedCsv = Papa.unparse(
    [safeMatrix.exportHeaderCells, ...safeMatrix.exportRows],
    {
      delimiter: ',',
      newline: '\r\n',
      quoteChar: '"',
      escapeChar: '"',
      escapeFormulae: false,
    },
  );
  const mimeType = 'text/csv;charset=utf-8';

  return {
    reportId,
    generatedAtIso,
    format: 'csv',
    fileName,
    mimeType,
    serializedContent: serializedCsv,
    blob: new Blob([serializedCsv], { type: mimeType }),
    operationCount: filtered.length,
    validationErrors: [],
  };
}
