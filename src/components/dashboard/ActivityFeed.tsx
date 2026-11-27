import { History, ArrowRight, ScanSearch, ShieldCheck, FileText, Download } from 'lucide-react';
import { ROUTES } from '../../lib/constants.ts';
import { useDashboardUI } from '../../features/dashboard/useDashboardUI.ts';
import { Badge } from '../ui/Badge.tsx';
import { Card } from '../ui/Card.tsx';
import { LinkButton } from '../ui/Button.tsx';

const EVENT_TYPE_PREVIEW = [
  'Local detection scan completed',
  'Local redaction completed',
  'Document file processed',
  'Sanitized file exported',
] as const;

const MODE_LABEL = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Pseudonymize',
} as const;

export function ActivityFeed() {
  const { recentScanEvents } = useDashboardUI();

  return (
    <Card className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <h3 className="nv-text-section">Recent Activity</h3>
          </div>
          <Badge tone={recentScanEvents.length > 0 ? 'accent' : 'neutral'}>
            {recentScanEvents.length} {recentScanEvents.length === 1 ? 'Event' : 'Events'}
          </Badge>
        </div>

        <p className="nv-text-meta">
          Metadata-only session events recorded in memory. Raw user text, file contents, and
          sensitive matches are never stored.
        </p>
      </div>

      {recentScanEvents.length > 0 ? (
        <ul className="space-y-2.5">
          {recentScanEvents.slice(0, 4).map((evt) => (
            <li
              key={evt.id}
              className="nv-surface-subtle flex items-center justify-between gap-3 px-3.5 py-2.5"
            >
              <div className="flex items-start gap-2.5">
                {evt.eventKind === 'document_export' ? (
                  <Download
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-success-text)]"
                    aria-hidden="true"
                  />
                ) : evt.eventKind === 'document_scan' ? (
                  <FileText
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--copper-bright)]"
                    aria-hidden="true"
                  />
                ) : evt.eventKind === 'sanitization' || evt.eventKind === 'document_sanitization' ? (
                  <ShieldCheck
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-success-text)]"
                    aria-hidden="true"
                  />
                ) : (
                  <ScanSearch
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--copper-bright)]"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="nv-text-label">
                    {evt.eventKind === 'document_export'
                      ? `${(evt.documentKind ?? 'txt').toUpperCase()} Export · ${evt.totalOccurrences} replaced`
                      : evt.eventKind === 'document_sanitization'
                        ? `${(evt.documentKind ?? 'txt').toUpperCase()} Sanitized · ${evt.totalOccurrences} replaced (${evt.uniqueEntities} unique)`
                        : evt.eventKind === 'document_scan'
                          ? `${(evt.documentKind ?? 'txt').toUpperCase()} Scan · ${evt.totalOccurrences} match${evt.totalOccurrences === 1 ? '' : 'es'}`
                          : evt.eventKind === 'sanitization'
                            ? `Sanitized · ${evt.totalOccurrences} occurrence${evt.totalOccurrences === 1 ? '' : 's'} (${evt.uniqueEntities} unique)`
                            : `Scan · ${evt.totalOccurrences} match${evt.totalOccurrences === 1 ? '' : 'es'} (${evt.uniqueEntities} unique)`}
                  </p>
                  <p className="nv-text-meta font-mono">
                    {evt.modeUsed ? MODE_LABEL[evt.modeUsed] : evt.presetLabel} ·{' '}
                    {evt.durationMs} ms
                  </p>
                </div>
              </div>
              <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                {evt.timestampLabel}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-4">
          <p className="nv-text-label">No Processing Events Recorded</p>
          <ul className="space-y-2">
            {EVENT_TYPE_PREVIEW.map((eventType) => (
              <li
                key={eventType}
                className="flex items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-2 last:border-b-0 last:pb-0"
              >
                <span className="nv-text-meta flex items-center gap-2">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--border-primary)]"
                    aria-hidden="true"
                  />
                  <span>{eventType}</span>
                </span>
                <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                  Awaiting Session
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end border-t border-[var(--divider-subtle)] pt-3">
        <LinkButton to={ROUTES.activity} variant="outline" size="sm">
          <span>View Activity &amp; History</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </LinkButton>
      </div>
    </Card>
  );
}
