import { useState, type KeyboardEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';

type ShowcaseModeId = 'full_mask' | 'partial_mask' | 'pseudonymize';

interface ModeExample {
  id: ShowcaseModeId;
  label: string;
  summary: string;
  original: string;
  sanitized: string;
  badge: string;
}

const FULL_MASK_FALLBACK: ModeExample = {
  id: 'full_mask',
  label: 'Full Mask',
  summary:
    'Removes detected values completely with an explicit [REDACTED] placeholder when zero original characters should remain.',
  original: 'demo@example.test',
  sanitized: '[REDACTED]',
  badge: 'Maximum Obscuration',
};

const MODE_EXAMPLES: ReadonlyArray<ModeExample> = [
  FULL_MASK_FALLBACK,
  {
    id: 'partial_mask',
    label: 'Partial Mask',
    summary:
      'Masks sensitive segments while leaving limited recognizable context for operational verification.',
    original: 'demo@example.test',
    sanitized: 'd***@example.test',
    badge: 'Structure Preserved',
  },
  {
    id: 'pseudonymize',
    label: 'Consistent Pseudonymization',
    summary:
      'Assigns deterministic placeholders so repeated occurrences of the same entity remain traceable within one document.',
    original: 'demo@example.test contacted demo@example.test.',
    sanitized: 'EMAIL_01 contacted EMAIL_01.',
    badge: 'Consistent Mapping',
  },
];

export function RedactionModeSelector() {
  const [selectedMode, setSelectedMode] = useState<ShowcaseModeId>('full_mask');
  const activeExample =
    MODE_EXAMPLES.find((mode) => mode.id === selectedMode) ?? FULL_MASK_FALLBACK;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }

    event.preventDefault();
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + offset + MODE_EXAMPLES.length) % MODE_EXAMPLES.length;
    const nextMode = MODE_EXAMPLES[nextIndex];
    if (nextMode) {
      setSelectedMode(nextMode.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="nv-surface-elevated p-5 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Illustrative redaction modes"
            className="inline-flex flex-wrap gap-2 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-1.5"
          >
            {MODE_EXAMPLES.map((mode, index) => {
              const isSelected = mode.id === selectedMode;
              return (
                <button
                  key={mode.id}
                  id={`mode-tab-${mode.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-controls={`mode-panel-${mode.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setSelectedMode(mode.id)}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                  className={cn(
                    'nv-transition-interactive min-h-10 cursor-pointer rounded-[var(--radius-sm)] px-4 py-2 text-[var(--text-label-size)] font-medium',
                    isSelected
                      ? 'bg-[var(--copper-bright)] text-[var(--text-inverse)] shadow-[var(--shadow-sm)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
                  )}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          <Badge tone="neutral">Illustrative Example — Not Active Engine</Badge>
        </div>

        <div
          key={activeExample.id}
          id={`mode-panel-${activeExample.id}`}
          role="tabpanel"
          aria-labelledby={`mode-tab-${activeExample.id}`}
          className="nv-output-reveal mt-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="nv-text-body max-w-2xl">{activeExample.summary}</p>
            <Badge tone="accent">{activeExample.badge}</Badge>
          </div>

          <div className="grid items-stretch gap-4 md:grid-cols-11">
            <div className="nv-surface-subtle flex min-h-28 min-w-0 flex-col justify-between p-4 md:col-span-5">
              <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
                Original Sample
              </span>
              <code className="nv-text-mono mt-2 break-all text-[var(--text-primary)]">
                {activeExample.original}
              </code>
            </div>

            <div
              className="flex items-center justify-center text-[var(--copper-bright)] md:col-span-1"
              aria-hidden="true"
            >
              <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
            </div>

            <div className="flex min-h-28 min-w-0 flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-4 md:col-span-5">
              <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
                Illustrative Sanitized Output
              </span>
              <code className="nv-text-mono mt-2 break-all text-[var(--status-success-text)]">
                {activeExample.sanitized}
              </code>
            </div>
          </div>
        </div>
      </div>

      {/* Reference Ledger showing all three modes at a glance */}
      <div className="grid gap-4 md:grid-cols-3">
        {MODE_EXAMPLES.map((mode) => {
          const isSelected = mode.id === selectedMode;
          return (
            <div
              key={mode.id}
              className={cn(
                'nv-transition-interactive min-w-0 rounded-[var(--radius-md)] border p-4 hover:-translate-y-0.5',
                isSelected
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]'
                  : 'border-[var(--border-secondary)] bg-[var(--bg-surface)]',
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="nv-text-label">{mode.label}</span>
                <span className="font-mono text-[0.6875rem] text-[var(--copper-bright)]">
                  {mode.badge}
                </span>
              </div>
              <p className="nv-text-mono mt-3 truncate text-[0.75rem] text-[var(--text-secondary)]">
                {mode.original}
              </p>
              <p className="nv-text-mono mt-1 truncate text-[0.75rem] text-[var(--status-success-text)]">
                → {mode.sanitized}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
