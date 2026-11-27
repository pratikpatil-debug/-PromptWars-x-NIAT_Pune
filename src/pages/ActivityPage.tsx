import {
  Play,
  ScanSearch,
  ShieldCheck,
  Eye,
  Download,
  Lock,
  ArrowRight,
  History,
  FileText,
  Trash2,
} from 'lucide-react';
import { ROUTES } from '../lib/constants.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { getRelativeDateGroupLabel } from '../features/audit/storage/auditRetentionStore.ts';
import { useDashboardUI } from '../features/dashboard/useDashboardUI.ts';
import { EmptyState } from '../components/common/EmptyState.tsx';
import { ScrollReveal } from '../components/common/ScrollReveal.tsx';
import { ConsolidatedAuditPanel } from '../components/audit/ConsolidatedAuditPanel.tsx';
import { Timeline, type TimelineItemData } from '../components/dashboard/Timeline.tsx';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { Badge } from '../components/ui/Badge.tsx';
import { LinkButton } from '../components/ui/Button.tsx';
import { Card } from '../components/ui/Card.tsx';

const PLANNED_EVENT_BLUEPRINT: ReadonlyArray<TimelineItemData> = [
  {
    id: 'evt-start',
    title: 'Sanitization session started',
    description: 'Records input format (Raw Text, TXT, or CSV) and character length only.',
    meta: 'Metadata Blueprint',
    statusLabel: 'Schema Ready',
    icon: <Play className="h-4 w-4" />,
  },
  {
    id: 'evt-detect',
    title: 'PII entities detected',
    description: 'Summarizes counts per category without saving original sensitive values.',
    meta: 'Detection Engine',
    statusLabel: 'Recording Live',
    statusTone: 'success',
    icon: <ScanSearch className="h-4 w-4" />,
  },
  {
    id: 'evt-redact',
    title: 'Redaction completed',
    description: 'Logs chosen mode (Full Mask, Partial Mask, or Pseudonymization) and sanitized counts.',
    meta: 'Redaction Modes',
    statusLabel: 'Recording Live',
    statusTone: 'success',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
  {
    id: 'evt-review',
    title: 'Output & diff reviewed',
    description: 'Tracks when sanitized comparison views and cell differences are inspected.',
    meta: 'Comparison Engine',
    statusLabel: 'Recording Live',
    statusTone: 'success',
    icon: <Eye className="h-4 w-4" />,
  },
  {
    id: 'evt-export',
    title: 'File export completed',
    description: 'Logs local TXT/CSV download initiation, format, and integrity status.',
    meta: 'Document Export',
    statusLabel: 'Recording Live',
    statusTone: 'success',
    icon: <Download className="h-4 w-4" />,
  },
];

const MODE_LABEL = {
  full_mask: 'Full Mask',
  partial_mask: 'Partial Mask',
  pseudonymize: 'Consistent Pseudonymization',
} as const;

export function ActivityPage() {
  useDocumentTitle('Activity & Audit Reports');
  const { unifiedAuditEvents, unifiedOperations } = useDashboardUI();

  const groupedTimelineSections = (['Today', 'Yesterday', 'Previous Dates'] as const)
    .map((groupLabel) => {
      const items: TimelineItemData[] = unifiedAuditEvents
        .filter((evt) => getRelativeDateGroupLabel(evt.localDateKey) === groupLabel)
        .map((evt) => ({
          id: evt.eventId,
          title: evt.title,
          description: evt.description,
          meta: `${evt.localDateKey} · ${evt.localTimeLabel}${evt.modeUsed ? ` · ${MODE_LABEL[evt.modeUsed]}` : ''}`,
          statusLabel: evt.sourceType.toUpperCase(),
          statusTone: evt.status,
          icon:
            evt.kind === 'export_initiated' ? (
              <Download className="h-4 w-4" />
            ) : evt.kind === 'report_generated' ? (
              <FileText className="h-4 w-4" />
            ) : evt.kind === 'session_cleared' ? (
              <Trash2 className="h-4 w-4" />
            ) : evt.sourceType === 'csv' || evt.sourceType === 'txt' ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <ScanSearch className="h-4 w-4" />
            ),
        }));
      return { groupLabel, items };
    })
    .filter((section) => section.items.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audit & Timeline · Local Reporting"
        title="ACTIVITY & AUDIT HISTORY."
        description="Consolidated raw-text, TXT, and CSV operation reporting plus chronological local event history with zero raw PII retention."
        badgeLabel={`${unifiedOperations.length} Op${unifiedOperations.length === 1 ? '' : 's'} · ${unifiedAuditEvents.length} Event${unifiedAuditEvents.length === 1 ? '' : 's'}`}
        badgeTone={unifiedAuditEvents.length > 0 ? 'success' : 'neutral'}
        actions={
          <LinkButton to={ROUTES.sanitize} variant="outline" size="sm">
            <span>Go to Sanitization Workspace</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </LinkButton>
        }
      />

      {/* Consolidated Operation Records, Configuration Log & Report Exporter */}
      <ScrollReveal>
        <ConsolidatedAuditPanel />
      </ScrollReveal>

      {/* Privacy Retention Boundary Notice */}
      <ScrollReveal>
        <Card variant="elevated" className="border-[var(--border-strong)] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]"
                aria-hidden="true"
              >
                <Lock className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="nv-text-subsection">Privacy-Preserving History Policy</h3>
                <p className="nv-text-secondary max-w-2xl">
                  Audit records hold operational metadata (timestamps, source format, preset,
                  counts, integrity status, and duration) without raw input text, file contents,
                  custom terms, or secret pseudonym mappings.
                </p>
              </div>
            </div>
            <Badge tone="success">No Raw PII Stored</Badge>
          </div>
        </Card>
      </ScrollReveal>

      {groupedTimelineSections.length > 0 ? (
        <ScrollReveal delayMs={60}>
          <Card className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
              <div className="space-y-1">
                <h3 className="nv-text-section">Chronological Event Timeline</h3>
                <p className="nv-text-meta">
                  Real processing, sanitization, comparison, and report generation events grouped
                  by local calendar date.
                </p>
              </div>
              <Badge tone="accent">Live Session Timeline</Badge>
            </div>
            <div className="space-y-6">
              {groupedTimelineSections.map((group) => (
                <div key={group.groupLabel} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--divider-subtle)] pb-1.5">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--copper-bright)]">
                      {group.groupLabel}
                    </span>
                    <Badge tone="neutral">{group.items.length}</Badge>
                  </div>
                  <Timeline items={group.items} />
                </div>
              ))}
            </div>
          </Card>
        </ScrollReveal>
      ) : (
        <ScrollReveal delayMs={60}>
          <EmptyState
            icon={<History className="h-5 w-5" />}
            title="No Processing Sessions Recorded Yet"
            statusLabel="0 Real Sessions"
            description="Run a scan in the Sanitization Workspace to see chronological metadata events recorded here in memory."
            reason="Demo events are omitted so every timeline entry reflects genuine local actions."
            action={
              <LinkButton to={ROUTES.sanitize} variant="outline" size="sm">
                <span>Open Sanitization Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            }
          />
        </ScrollReveal>
      )}

      {/* Timeline Blueprint */}
      <ScrollReveal delayMs={110}>
        <Card className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
            <div className="space-y-1">
              <h3 className="nv-text-section">Lifecycle Event Architecture</h3>
              <p className="nv-text-meta">
                Full end-to-end event taxonomy across detection, selective redaction,
                document processing &amp; export, and side-by-side comparison review.
              </p>
            </div>
            <Badge tone="neutral">Timeline Blueprint</Badge>
          </div>

          <Timeline items={PLANNED_EVENT_BLUEPRINT} />
        </Card>
      </ScrollReveal>
    </div>
  );
}
