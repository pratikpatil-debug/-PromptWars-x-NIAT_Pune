import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type {
  CsvComparisonResult,
  DiffFilterKind,
  EntityCategoryFilter,
  TextComparisonResult,
} from '../../features/comparison/types/comparison.ts';
import { Card } from '../ui/Card.tsx';
import { CsvComparisonPanel } from './CsvComparisonPanel.tsx';
import { TextComparisonPanel } from './TextComparisonPanel.tsx';

export interface ComparisonDiffViewerProps {
  mode: 'text' | 'csv';
  isStale: boolean;
  textComparison?: TextComparisonResult | null;
  csvComparison?: CsvComparisonResult | null;
  onInspectEntityById?: (entityId: string) => void;
  onComparisonViewed?: () => void;
}

export function ComparisonDiffViewer({
  mode,
  isStale,
  textComparison,
  csvComparison,
  onInspectEntityById,
  onComparisonViewed,
}: ComparisonDiffViewerProps) {
  const [diffFilter, setDiffFilter] = useState<DiffFilterKind>('all');
  const [entityFilter, setEntityFilter] = useState<EntityCategoryFilter>('all');
  const [activeChangeIdx, setActiveChangeIdx] = useState(0);
  const notifiedViewedRef = useRef(false);

  useEffect(() => {
    if (
      !notifiedViewedRef.current &&
      !isStale &&
      ((mode === 'text' && textComparison) || (mode === 'csv' && csvComparison))
    ) {
      notifiedViewedRef.current = true;
      onComparisonViewed?.();
    }
  }, [csvComparison, isStale, mode, onComparisonViewed, textComparison]);

  if (isStale) {
    return (
      <Card className="border-[var(--status-warning-border)]">
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 font-mono text-xs text-[var(--status-warning-text)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Comparison invalidated because source input or sanitization configuration changed. Re-scan
            and re-sanitize to generate an updated comparison diff.
          </span>
        </div>
      </Card>
    );
  }

  if (mode === 'text') {
    return (
      <TextComparisonPanel
        textComparison={textComparison ?? null}
        diffFilter={diffFilter}
        entityFilter={entityFilter}
        activeChangeIdx={activeChangeIdx}
        onChangeDiffFilter={setDiffFilter}
        onChangeEntityFilter={setEntityFilter}
        onChangeActiveChangeIdx={setActiveChangeIdx}
        onClearFilters={() => {
          setDiffFilter('all');
          setEntityFilter('all');
          setActiveChangeIdx(0);
        }}
        onInspectEntityById={onInspectEntityById}
      />
    );
  }

  if (!csvComparison) {
    return null;
  }

  return (
    <CsvComparisonPanel
      csvComparison={csvComparison}
      entityFilter={entityFilter}
      onChangeEntityFilter={setEntityFilter}
      onInspectEntityById={onInspectEntityById}
    />
  );
}
