import { BarChart3, Eye } from 'lucide-react';
import {
  ILLUSTRATIVE_DISTRIBUTION_DEMO,
  SENSITIVE_ENTITY_TYPES,
} from '../../lib/constants.ts';
import {
  ADVANCED_DETECTOR_DESCRIPTORS,
  MANDATORY_DETECTOR_DESCRIPTORS,
} from '../../features/detection/engine/detectorRegistry.ts';
import { useDashboardUI } from '../../features/dashboard/useDashboardUI.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

const ALL_DESCRIPTORS = [
  ...MANDATORY_DETECTOR_DESCRIPTORS,
  ...ADVANCED_DETECTOR_DESCRIPTORS,
];

export function DistributionChart() {
  const {
    scanResult,
    isResultsStale,
    showDemoDistribution,
    setShowDemoDistribution,
  } = useDashboardUI();

  const hasRealResults = scanResult !== null && scanResult.totalOccurrences > 0;

  const realDistributionRows = hasRealResults
    ? ALL_DESCRIPTORS.map((desc) => {
        const counts = scanResult.summaryByCategory[desc.id];
        if (!counts || counts.totalCount === 0) {
          return null;
        }
        const sharePercent = Math.round(
          (counts.totalCount / scanResult.totalOccurrences) * 100,
        );
        return {
          category: desc.id,
          label: desc.label,
          totalCount: counts.totalCount,
          uniqueCount: counts.uniqueCount,
          sharePercent,
        };
      }).filter((item): item is NonNullable<typeof item> => item !== null)
    : [];

  return (
    <Card className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <h3 className="nv-text-section">PII Category Distribution</h3>
          </div>

          {hasRealResults ? (
            <Badge tone={isResultsStale ? 'warning' : 'success'}>
              {isResultsStale ? 'Last Scan (Stale)' : 'Live Session Results'}
            </Badge>
          ) : (
            <Button
              variant={showDemoDistribution ? 'secondary' : 'outline'}
              size="sm"
              aria-pressed={showDemoDistribution}
              onClick={() => setShowDemoDistribution(!showDemoDistribution)}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {showDemoDistribution ? 'Hide Demo Chart' : 'Preview Demo Chart'}
              </span>
            </Button>
          )}
        </div>

        {hasRealResults ? (
          <p className="nv-text-meta">
            Showing actual browser-local detection breakdown across{' '}
            <strong className="text-[var(--text-primary)]">
              {scanResult.totalOccurrences}
            </strong>{' '}
            occurrences ({scanResult.uniqueEntities} unique entities).
          </p>
        ) : showDemoDistribution ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-3 py-2">
            <span className="font-mono text-[var(--text-meta-size)] font-medium text-[var(--status-warning-text)]">
              ILLUSTRATIVE DEMO DATA — SAMPLE PROPORTIONS ONLY
            </span>
            <Badge tone="warning">Design Preview</Badge>
          </div>
        ) : (
          <p className="nv-text-meta">
            Populates automatically from verified local detection runs in the Sanitization Workspace.
          </p>
        )}
      </div>

      {hasRealResults ? (
        <div className="space-y-3.5">
          {realDistributionRows.map((row, index) => (
            <div key={row.category} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-[var(--text-primary)]">{row.label}</span>
                <span className="text-[var(--text-secondary)] tabular-nums">
                  {row.totalCount} match{row.totalCount === 1 ? '' : 'es'} ({row.uniqueCount} unique
                  · {row.sharePercent}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)]">
                <div
                  style={{
                    width: `${Math.max(row.sharePercent, 6)}%`,
                    animationDelay: `${index * 60}ms`,
                  }}
                  className={cn(
                    'nv-bar-enter h-full rounded-full',
                    index === 0
                      ? 'bg-[var(--copper-bright)]'
                      : index % 2 === 0
                        ? 'bg-[var(--copper-primary)]'
                        : 'bg-[var(--rust-accent)]',
                  )}
                />
              </div>
            </div>
          ))}
        </div>
      ) : showDemoDistribution ? (
        <div className="space-y-3.5">
          {ILLUSTRATIVE_DISTRIBUTION_DEMO.map((row, index) => (
            <div key={row.category} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <span className="text-[var(--text-primary)]">{row.label}</span>
                <span className="text-[var(--text-secondary)] tabular-nums">
                  {row.sampleCount} sample ({row.sharePercent}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)]">
                <div
                  style={{
                    width: `${row.sharePercent * 2.5}%`,
                    animationDelay: `${index * 65}ms`,
                  }}
                  className={cn(
                    'nv-bar-enter h-full rounded-full',
                    index === 0
                      ? 'bg-[var(--copper-bright)]'
                      : index % 2 === 0
                        ? 'bg-[var(--copper-primary)]'
                        : 'bg-[var(--rust-accent)]',
                  )}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="nv-text-label">No Detection Data Yet</span>
            <Badge tone="neutral">0 Recorded</Badge>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SENSITIVE_ENTITY_TYPES.map((category) => (
              <div
                key={category.id}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-secondary)] bg-[var(--bg-surface)] px-3 py-2"
              >
                <span className="nv-text-meta text-[var(--text-primary)]">{category.label}</span>
                <span className="font-mono text-xs text-[var(--text-secondary)]">—</span>
              </div>
            ))}
          </div>
          <p className="nv-text-meta">
            Run a local scan in the Sanitization Workspace to view real category counts here.
          </p>
        </div>
      )}
    </Card>
  );
}
