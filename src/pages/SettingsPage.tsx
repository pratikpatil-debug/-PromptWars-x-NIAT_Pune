import { useRef, useState, type KeyboardEvent } from 'react';
import {
  Lock,
  Palette,
  Accessibility,
  Info,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { BRAND } from '../lib/constants';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useMotionState } from '../hooks/usePrefersReducedMotion';
import { useDashboardUI } from '../features/dashboard/useDashboardUI';
import type { MotionPreference } from '../features/dashboard/dashboardContextValue';
import { cn } from '../utils/cn';
import { ScrollReveal } from '../components/common/ScrollReveal';
import { SettingsSection } from '../components/dashboard/SettingsSection';
import { PageHeader } from '../components/layout/PageHeader';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

const MOTION_OPTIONS: ReadonlyArray<{
  value: MotionPreference;
  label: string;
  description: string;
}> = [
  {
    value: 'system',
    label: 'System',
    description: 'Follow OS setting',
  },
  {
    value: 'full',
    label: 'Full Motion',
    description: 'Override OS reduce',
  },
  {
    value: 'reduced',
    label: 'Reduced Motion',
    description: 'Disable non-essential',
  },
];

export function SettingsPage() {
  useDocumentTitle('Settings');

  const {
    sidebarExpanded,
    setSidebarExpanded,
    motionPreference,
    setMotionPreference,
    editorDraftText,
    recentScanEvents,
    clearEntireSession,
  } = useDashboardUI();

  const { prefersReducedMotion: osOrAppReducedMotion, osPrefersReduced: osPrefersReducedMotion } =
    useMotionState();
  const [sessionClearedFeedback, setSessionClearedFeedback] = useState(false);
  const motionRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleMotionKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }
    event.preventDefault();
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (index + offset + MOTION_OPTIONS.length) % MOTION_OPTIONS.length;
    const nextOpt = MOTION_OPTIONS[nextIdx];
    if (nextOpt) {
      setMotionPreference(nextOpt.value);
      motionRadioRefs.current[nextIdx]?.focus();
    }
  };

  const hasSessionData = editorDraftText.length > 0 || recentScanEvents.length > 0;

  const handleClearSessionBuffer = () => {
    clearEntireSession();
    setSessionClearedFeedback(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="SETTINGS."
        description="Manage browser-local session state, workspace navigation behavior, and accessibility preferences."
        badgeLabel="Industrial Ember Locked"
        badgeTone="accent"
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* A. Privacy Preferences */}
        <ScrollReveal delayMs={0}>
          <SettingsSection
            title="Privacy Preferences"
            description="Browser-local boundary and session memory controls"
            icon={<Lock className="h-4 w-4" />}
            className="h-full"
          >
            <div className="nv-surface-subtle space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="nv-text-label">Execution Model</span>
                <Badge tone="success">Browser-Local Design</Badge>
              </div>
              <p className="nv-text-meta">
                NULVYRA connects to no backend API, cloud database, or external AI service. Draft
                content remains strictly inside active React tab state and is not saved to
                localStorage or cookies.
              </p>
            </div>

            <div className="nv-surface-subtle flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="nv-text-label">Clear Ephemeral Session Memory</p>
                <p className="nv-text-meta mt-0.5">
                  {editorDraftText.length > 0
                    ? `${editorDraftText.length} characters and active session results held in tab memory.`
                    : recentScanEvents.length > 0
                      ? `${recentScanEvents.length} metadata event(s) currently held in tab memory.`
                      : 'Session buffer and history are currently empty.'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={!hasSessionData}
                onClick={handleClearSessionBuffer}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Session</span>
              </Button>
            </div>

            {sessionClearedFeedback ? (
              <div
                role="status"
                aria-live="polite"
                className="nv-swap-enter flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-3 py-2 font-mono text-[var(--text-meta-size)] text-[var(--status-success-text)]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>In-memory workspace buffer cleared cleanly.</span>
              </div>
            ) : null}
          </SettingsSection>
        </ScrollReveal>

        {/* B. Appearance */}
        <ScrollReveal delayMs={70}>
          <SettingsSection
            title="Appearance"
            description="Consistent Industrial Ember visual theme and sidebar defaults"
            icon={<Palette className="h-4 w-4" />}
            className="h-full"
          >
            <div className="nv-surface-subtle space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="nv-text-label">Active Theme Identity</span>
                <Badge tone="accent">Industrial Ember — Bold</Badge>
              </div>
              <p className="nv-text-meta">
                Obsidian (`#0B0908`), warm graphite (`#171310` / `#201A16`), and copper accents
                (`#B85F3D` / `#D17B55`) are unified across the landing site and workspace.
              </p>
            </div>

            <div className="nv-surface-subtle flex items-center justify-between gap-4 p-4">
              <div>
                <p className="nv-text-label">Desktop Sidebar Layout</p>
                <p className="nv-text-meta mt-0.5">
                  Compact icon rail (`72px`) by default; expand for full labels anytime.
                </p>
              </div>
              <Button
                variant={sidebarExpanded ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={sidebarExpanded}
                onClick={() => setSidebarExpanded(!sidebarExpanded)}
              >
                {sidebarExpanded ? 'Expanded' : 'Compact'}
              </Button>
            </div>
          </SettingsSection>
        </ScrollReveal>

        {/* C. Accessibility */}
        <ScrollReveal delayMs={140}>
          <SettingsSection
            title="Accessibility"
            description="Motion reduction and keyboard interaction controls"
            icon={<Accessibility className="h-4 w-4" />}
            className="h-full"
          >
            <div className="nv-surface-subtle space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="nv-text-label">Motion Preference</p>
                  <p className="nv-text-meta mt-0.5">
                    OS setting:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {osPrefersReducedMotion ? 'Reduce' : 'Standard'}
                    </strong>{' '}
                    · Effective:{' '}
                    <strong className="text-[var(--copper-bright)]">
                      {osOrAppReducedMotion ? 'Reduced Motion' : 'Full Motion'}
                    </strong>
                  </p>
                </div>
                <Badge tone={osOrAppReducedMotion ? 'neutral' : 'accent'}>
                  {motionPreference === 'system'
                    ? 'System Auto'
                    : motionPreference === 'full'
                      ? 'Full Override'
                      : 'Reduced Override'}
                </Badge>
              </div>

              <div
                role="radiogroup"
                aria-label="Motion preference"
                className="grid gap-2 sm:grid-cols-3"
              >
                {MOTION_OPTIONS.map((option, index) => {
                  const isSelected = motionPreference === option.value;
                  return (
                    <button
                      key={option.value}
                      ref={(el) => {
                        motionRadioRefs.current[index] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() => setMotionPreference(option.value)}
                      onKeyDown={(event) => handleMotionKeyDown(event, index)}
                      className={cn(
                        'nv-transition-interactive flex min-h-11 cursor-pointer flex-col items-start justify-center rounded-[var(--radius-sm)] border px-3 py-2 text-left',
                        isSelected
                          ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
                          : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      <span className="text-xs font-medium">{option.label}</span>
                      <span className="font-mono text-[0.6875rem] text-[var(--text-muted)]">
                        {option.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="nv-surface-subtle space-y-2 p-4">
              <p className="nv-text-label">Keyboard Interaction Support</p>
              <ul className="space-y-1.5 font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
                <li>Tab / Shift+Tab: Focus landmarks, controls, and split handle</li>
                <li>ArrowLeft / ArrowRight: Resize split editor or switch tabs</li>
                <li>Home / End: Jump editor split ratio between 30% and 70%</li>
                <li>Escape: Close open entity drawer or mobile sidebar</li>
              </ul>
            </div>
          </SettingsSection>
        </ScrollReveal>

        {/* D. Application Information */}
        <ScrollReveal delayMs={210}>
          <SettingsSection
            title="Application Information"
            description="Verified local package metadata and current stage scope"
            icon={<Info className="h-4 w-4" />}
            className="h-full"
          >
            <dl className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-4">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--divider-subtle)] pb-2.5">
                <dt className="nv-text-meta">Product Name</dt>
                <dd className="nv-text-label tracking-wider">{BRAND.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-[var(--divider-subtle)] pb-2.5">
                <dt className="nv-text-meta">Tagline</dt>
                <dd className="nv-text-label">{BRAND.tagline}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-b border-[var(--divider-subtle)] pb-2.5">
                <dt className="nv-text-meta">Package Version</dt>
                <dd className="font-mono text-xs text-[var(--copper-bright)]">
                  v{BRAND.appVersion}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="nv-text-meta">Application Release</dt>
                <dd>
                  <Badge tone="accent">Production Ready (v{BRAND.appVersion})</Badge>
                </dd>
              </div>
            </dl>
          </SettingsSection>
        </ScrollReveal>
      </div>
    </div>
  );
}
