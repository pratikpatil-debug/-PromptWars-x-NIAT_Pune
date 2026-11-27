import { ScanSearch, ShieldAlert, FileCheck2, Activity, ArrowRight } from 'lucide-react';
import { ROUTES } from '../lib/constants.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import { useDashboardUI } from '../features/dashboard/useDashboardUI.ts';
import { ScrollReveal } from '../components/common/ScrollReveal.tsx';
import { ActivityFeed } from '../components/dashboard/ActivityFeed.tsx';
import { DistributionChart } from '../components/dashboard/DistributionChart.tsx';
import { KPIStatCard } from '../components/dashboard/KPIStatCard.tsx';
import { QuickSanitizationPanel } from '../components/dashboard/QuickSanitizationPanel.tsx';
import { PageHeader } from '../components/layout/PageHeader.tsx';
import { LinkButton } from '../components/ui/Button.tsx';

export function DashboardPage() {
  useDocumentTitle('Overview');
  const {
    scanResult,
    sanitizationResult,
    totalScansCompleted,
    totalSanitizationsCompleted,
    totalDocumentsSanitized,
    recentScanEvents,
    unifiedOperations,
    isResultsStale,
  } = useDashboardUI();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="NULVYRA · Hybrid Overview"
        title="YOUR PRIVACY WORKSPACE."
        description="Monitor your sanitization activity and protect sensitive information with NULVYRA."
        badgeLabel="Local Boundary Active"
        badgeTone="success"
        actions={
          <LinkButton to={ROUTES.sanitize} size="md">
            <span>Quick Sanitization</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </LinkButton>
        }
      />

      {/* Four Sanitization KPI Cards (Real Session Metrics or Honest Empty State) */}
      <section aria-label="Workspace metrics">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ScrollReveal delayMs={0}>
            <KPIStatCard
              label="Total Scans"
              value={totalScansCompleted > 0 ? String(totalScansCompleted) : '—'}
              statusLabel={totalScansCompleted > 0 ? 'Session Active' : 'No Scans Yet'}
              statusTone={totalScansCompleted > 0 ? 'success' : 'neutral'}
              description="Local browser detection scans executed in this tab session."
              icon={<ScanSearch className="h-5 w-5" />}
              className="h-full"
            />
          </ScrollReveal>

          <ScrollReveal delayMs={70}>
            <KPIStatCard
              label="Entities Detected"
              value={scanResult ? String(scanResult.totalOccurrences) : '—'}
              statusLabel={
                sanitizationResult && !isResultsStale
                  ? sanitizationResult.summary.status === 'SANITIZED'
                    ? `${sanitizationResult.summary.totalSanitizedOccurrences} Sanitized`
                    : sanitizationResult.summary.status === 'NO_CHANGES'
                      ? 'Clean · Unchanged'
                      : scanResult
                        ? `${scanResult.uniqueEntities} Unique`
                        : 'Awaiting Scan'
                  : scanResult
                    ? isResultsStale
                      ? 'Stale Scan'
                      : `${scanResult.uniqueEntities} Unique`
                    : 'Awaiting Scan'
              }
              statusTone={
                sanitizationResult &&
                !isResultsStale &&
                sanitizationResult.summary.status === 'SANITIZED'
                  ? 'success'
                  : scanResult
                    ? isResultsStale
                      ? 'warning'
                      : 'accent'
                    : 'neutral'
              }
              description="Matched entity occurrences from the latest local detection and sanitization run."
              icon={<ShieldAlert className="h-5 w-5" />}
              className="h-full"
            />
          </ScrollReveal>

          <ScrollReveal delayMs={140}>
            <KPIStatCard
              label="Files Sanitized"
              value={totalDocumentsSanitized > 0 ? String(totalDocumentsSanitized) : '—'}
              statusLabel={totalDocumentsSanitized > 0 ? 'Local Exports' : 'Awaiting Upload'}
              statusTone={totalDocumentsSanitized > 0 ? 'success' : 'neutral'}
              description="TXT and CSV documents sanitized cleanly inside this browser session."
              icon={<FileCheck2 className="h-5 w-5" />}
              className="h-full"
            />
          </ScrollReveal>

          <ScrollReveal delayMs={210}>
            <KPIStatCard
              label="Audit & Processing Operations"
              value={String(unifiedOperations.length)}
              statusLabel={
                unifiedOperations.length > 0
                  ? `${totalSanitizationsCompleted + totalDocumentsSanitized} Completed`
                  : recentScanEvents.length > 0
                    ? 'Scan Metadata'
                    : 'No Operations'
              }
              statusTone={unifiedOperations.length > 0 || recentScanEvents.length > 0 ? 'success' : 'neutral'}
              description="Consolidated raw-text, TXT, and CSV operations tracked with zero raw PII."
              icon={<Activity className="h-5 w-5" />}
              className="h-full"
            />
          </ScrollReveal>
        </div>
      </section>

      {/* Prominent Quick Sanitization Panel */}
      <ScrollReveal delayMs={120}>
        <QuickSanitizationPanel />
      </ScrollReveal>

      {/* PII Distribution & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <ScrollReveal className="lg:col-span-7" delayMs={140}>
          <DistributionChart />
        </ScrollReveal>

        <ScrollReveal className="lg:col-span-5" delayMs={200}>
          <ActivityFeed />
        </ScrollReveal>
      </div>
    </div>
  );
}
