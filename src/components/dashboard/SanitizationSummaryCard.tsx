import { CheckCircle2, Info } from 'lucide-react';
import type { SanitizationSummary } from '../../features/sanitization/types/redaction.ts';
import { AnimatedNumber } from '../motion/MotionPrimitives.tsx';
import { Badge } from '../ui/Badge.tsx';
import { Card } from '../ui/Card.tsx';

export interface SanitizationSummaryCardProps {
  summary: SanitizationSummary;
}

const MODE_LABEL: Record<SanitizationSummary['mode'], string> = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
};

export function SanitizationSummaryCard({ summary }: SanitizationSummaryCardProps) {
  const isNoChanges = summary.status === 'NO_CHANGES';

  return (
    <Card
      className={
        isNoChanges
          ? 'nv-swap-enter space-y-4 border-[var(--border-strong)]'
          : 'nv-swap-enter space-y-4 border-[var(--status-success-border)]'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isNoChanges ? (
            <Info className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-[var(--status-success-text)]" aria-hidden="true" />
          )}
          <h3 className="nv-text-section">
            {isNoChanges
              ? 'Sanitization Check — No Changes Needed'
              : 'Sanitization Transformation Summary'}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isNoChanges ? 'neutral' : 'success'}>
            {isNoChanges ? 'Unchanged Output' : MODE_LABEL[summary.mode]}
          </Badge>
          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {summary.durationMs} ms
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="nv-surface-subtle p-3.5">
          <span className="nv-text-meta block">Occurrences Sanitized</span>
          <AnimatedNumber
            value={summary.totalSanitizedOccurrences}
            className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums"
          />
        </div>
        <div className="nv-surface-subtle p-3.5">
          <span className="nv-text-meta block">Unique Entities</span>
          <AnimatedNumber
            value={summary.uniqueEntitiesSanitized}
            className="font-[var(--font-heading)] text-xl font-bold text-[var(--copper-bright)] tabular-nums"
          />
        </div>
        <div className="nv-surface-subtle p-3.5">
          <span className="nv-text-meta block">Excluded Matches</span>
          <AnimatedNumber
            value={summary.excludedEntitiesCount}
            className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums"
          />
        </div>
        <div className="nv-surface-subtle p-3.5">
          <span className="nv-text-meta block">Requires Review</span>
          <AnimatedNumber
            value={summary.requiresReviewCount}
            className="font-[var(--font-heading)] text-xl font-bold text-[var(--status-warning-text)] tabular-nums"
          />
        </div>
        <div className="nv-surface-subtle p-3.5">
          <span className="nv-text-meta block">Manual Redactions</span>
          <AnimatedNumber
            value={summary.manualRedactionsCount}
            className="font-[var(--font-heading)] text-xl font-bold text-[var(--text-primary)] tabular-nums"
          />
        </div>
      </div>

      {summary.categoriesProcessed.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--divider-subtle)] pt-3">
          <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-[var(--text-secondary)]">
            Categories Processed:
          </span>
          {summary.categoriesProcessed.map((cat) => (
            <span
              key={cat.category}
              className="rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
            >
              {cat.label}: <span className="text-[var(--copper-bright)]">{cat.occurrences}</span> (
              {cat.uniqueCount} unique)
            </span>
          ))}
        </div>
      ) : null}
    </Card>
  );
}
