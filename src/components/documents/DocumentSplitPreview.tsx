import type {
  DetectedEntity,
  DetectionEngineResult,
} from '../../features/detection/types/detection.ts';
import type {
  CsvCellEntityMatch,
  CsvDocumentData,
  DocumentSanitizedCsvResult,
  DocumentSanitizedTxtResult,
  TxtDocumentData,
} from '../../features/documents/types/document.ts';
import type { SelectionBuckets } from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  ManualRedactionSelection,
  SanitizationMode,
} from '../../features/sanitization/types/redaction.ts';
import { CsvDocumentSplitPreview } from './CsvDocumentSplitPreview.tsx';
import { TxtDocumentSplitPreview } from './TxtDocumentSplitPreview.tsx';

export interface DocumentSplitPreviewProps {
  docKind: 'txt' | 'csv';
  selectedMode: SanitizationMode;
  isScanning: boolean;
  txtData: TxtDocumentData | null;
  txtScanResult: DetectionEngineResult | null;
  txtSelectionBuckets: SelectionBuckets;
  txtManualSelections: ReadonlyArray<ManualRedactionSelection>;
  txtSanitized: DocumentSanitizedTxtResult | null;
  activeTxtEntityId: string | null;
  onSelectTxtEntity: (entity: DetectedEntity) => void;
  onAddTxtManualRange: (start: number, end: number) => string | null;
  onRemoveTxtManualSelection: (id: string) => void;
  csvData: CsvDocumentData | null;
  csvMatches: ReadonlyArray<CsvCellEntityMatch>;
  csvSanitized: DocumentSanitizedCsvResult | null;
  activeCsvEntityId: string | null;
  onToggleCsvMatch: (matchId: string) => void;
  onApproveAllCsvReview: () => void;
  onSelectAllCsvMatches: () => void;
  onExcludeAllCsvMatches: () => void;
  onInspectCsvEntity: (entity: DetectedEntity) => void;
}

export function DocumentSplitPreview(props: DocumentSplitPreviewProps) {
  if (props.docKind === 'txt' && props.txtData) {
    return (
      <TxtDocumentSplitPreview
        selectedMode={props.selectedMode}
        isScanning={props.isScanning}
        txtData={props.txtData}
        txtScanResult={props.txtScanResult}
        txtSelectionBuckets={props.txtSelectionBuckets}
        txtManualSelections={props.txtManualSelections}
        txtSanitized={props.txtSanitized}
        activeTxtEntityId={props.activeTxtEntityId}
        onSelectTxtEntity={props.onSelectTxtEntity}
        onAddTxtManualRange={props.onAddTxtManualRange}
        onRemoveTxtManualSelection={props.onRemoveTxtManualSelection}
      />
    );
  }

  if (props.docKind === 'csv' && props.csvData) {
    return (
      <CsvDocumentSplitPreview
        selectedMode={props.selectedMode}
        csvData={props.csvData}
        csvMatches={props.csvMatches}
        csvSanitized={props.csvSanitized}
        activeCsvEntityId={props.activeCsvEntityId}
        onToggleCsvMatch={props.onToggleCsvMatch}
        onApproveAllCsvReview={props.onApproveAllCsvReview}
        onSelectAllCsvMatches={props.onSelectAllCsvMatches}
        onExcludeAllCsvMatches={props.onExcludeAllCsvMatches}
        onInspectCsvEntity={props.onInspectCsvEntity}
      />
    );
  }

  return null;
}
