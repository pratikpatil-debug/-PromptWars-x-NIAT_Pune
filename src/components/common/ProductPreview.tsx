import { useEffect, useState } from 'react';
import { Lock, RotateCcw, EyeOff } from 'lucide-react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cn } from '../../utils/cn';
import { BrandMark } from './BrandLogo';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

type PreviewPhase = 0 | 1 | 2 | 3;

const PHASE_STEPS: ReadonlyArray<{ phase: PreviewPhase; label: string }> = [
  { phase: 0, label: 'Input' },
  { phase: 1, label: 'Detect' },
  { phase: 2, label: 'Sanitize' },
  { phase: 3, label: 'Settled' },
];

const SYNTHETIC_ROWS = [
  {
    field: 'Contact',
    tag: 'EMAIL',
    original: 'demo@example.test',
    sanitized: '[REDACTED]',
  },
  {
    field: 'Phone',
    tag: 'PHONE',
    original: '00000 00000',
    sanitized: '[REDACTED]',
  },
  {
    field: 'PAN',
    tag: 'PAN',
    original: 'ABCDE0000F',
    sanitized: '[REDACTED]',
  },
] as const;

/**
 * Animated illustrative hero product preview demonstrating the intended
 * client-side detection-to-sanitization flow with synthetic placeholders only.
 */
export function ProductPreview() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState<PreviewPhase>(0);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    const t1 = window.setTimeout(() => setPhase(1), 650);
    const t2 = window.setTimeout(() => setPhase(2), 1450);
    const t3 = window.setTimeout(() => setPhase(3), 2200);
    const t4 = window.setTimeout(() => {
      setPhase(0);
      setRunKey((prev) => prev + 1);
    }, 5200);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [prefersReducedMotion, runKey]);

  const activePhase: PreviewPhase = prefersReducedMotion ? 3 : phase;
  const highlighted = activePhase >= 1;
  const sanitizedVisible = activePhase >= 2;
  const settled = activePhase >= 3;

  return (
    <div
      aria-label="Illustrative NULVYRA product preview showing synthetic contact sanitization"
      className="nv-surface-elevated relative overflow-hidden border-[var(--border-primary)] p-5 sm:p-6"
    >
      {/* Subtle Copper Corner Accent Bar */}
      <div
        className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--copper-bright)] to-transparent opacity-70"
        aria-hidden="true"
      />

      {/* Preview Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
        <div className="flex items-center gap-2.5">
          <BrandMark size={22} animate={!prefersReducedMotion && activePhase === 1} />
          <span
            className={cn(
              'h-2 w-2 rounded-full transition-colors duration-[var(--duration-normal)]',
              settled ? 'bg-[var(--status-success-text)]' : 'bg-[var(--copper-bright)]',
            )}
            aria-hidden="true"
          />
          <span className="font-mono text-[var(--text-meta-size)] font-medium uppercase tracking-wider text-[var(--text-primary)]">
            Illustrative Product Preview
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="neutral">Synthetic Sample</Badge>
          {!prefersReducedMotion ? (
            <Button
              variant="ghost"
              size="sm"
              className="min-h-7 px-2 py-1 text-[var(--text-meta-size)]"
              aria-label="Replay illustrative preview sequence"
              onClick={() => {
                setPhase(0);
                setRunKey((prev) => prev + 1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Phase Progression Strip */}
      <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PHASE_STEPS.map((step) => {
              const active = activePhase >= step.phase;
              return (
                <span
                  key={step.phase}
                  className={cn(
                    'rounded-[var(--radius-sm)] px-2 py-0.5 font-mono text-[0.6875rem] transition-colors duration-[var(--duration-normal)]',
                    active
                      ? 'bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                      : 'text-[var(--text-secondary)]',
                  )}
                >
                  {step.label}
                </span>
              );
            })}
          </div>

          <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
            Mode:{' '}
            <strong className="font-medium text-[var(--copper-bright)]">
              {settled ? 'Full Mask' : highlighted ? 'Classifying…' : 'Raw Input'}
            </strong>
          </span>
        </div>

        {!prefersReducedMotion && activePhase === 1 ? (
          <div className="nv-scan-beam mt-2 h-0.5 w-full rounded-full" aria-hidden="true" />
        ) : null}
      </div>

      {/* Dual Comparison Panels */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {/* Original Panel */}
        <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-3.5">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--divider-subtle)] pb-2">
            <span className="font-mono text-[0.7rem] uppercase tracking-wider text-[var(--text-secondary)]">
              Original Content
            </span>
            <span className="font-mono text-[0.6875rem] text-[var(--status-warning-text)]">
              {highlighted ? '3 Entities' : 'Raw'}
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-[0.78rem]">
            {SYNTHETIC_ROWS.map((row) => (
              <div key={row.field} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-secondary)]">{row.field}:</span>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[0.625rem] font-semibold tracking-wider transition-all duration-[var(--duration-normal)]',
                      highlighted
                        ? 'border border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--copper-bright)] opacity-100'
                        : 'border border-transparent bg-transparent text-transparent opacity-0',
                    )}
                  >
                    {row.tag}
                  </span>
                </div>
                <span
                  className={cn(
                    'block rounded border px-2 py-1 transition-colors duration-[var(--duration-normal)]',
                    highlighted
                      ? 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
                      : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                  )}
                >
                  {row.original}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Sanitized Result Panel */}
        <div
          className={cn(
            'rounded-[var(--radius-md)] border p-3.5 transition-all duration-[var(--duration-reveal)] ease-[var(--ease-standard)]',
            sanitizedVisible
              ? 'border-[var(--status-success-border)] bg-[var(--bg-surface-subtle)] opacity-100 translate-y-0'
              : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] opacity-60 translate-y-0.5',
          )}
        >
          <div className="mb-3 flex items-center justify-between border-b border-[var(--divider-subtle)] pb-2">
            <span className="flex items-center gap-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-[var(--text-secondary)]">
              <EyeOff className="h-3 w-3 text-[var(--copper-bright)]" aria-hidden="true" />
              <span>Sanitized Output</span>
            </span>
            <span className="font-mono text-[0.6875rem] text-[var(--status-success-text)]">
              {sanitizedVisible ? 'Masked' : 'Waiting'}
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-[0.78rem]">
            {SYNTHETIC_ROWS.map((row) => (
              <div key={row.field} className="flex flex-col gap-1">
                <span className="text-[var(--text-secondary)]">{row.field}:</span>
                <span
                  className={cn(
                    'block rounded border px-2 py-1 transition-all duration-[var(--duration-normal)]',
                    sanitizedVisible
                      ? 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] font-medium text-[var(--status-success-text)]'
                      : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                  )}
                >
                  {sanitizedVisible ? row.sanitized : '••••••••••••'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Privacy Status Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] pt-3.5">
        <span className="inline-flex items-center gap-1.5 font-mono text-[var(--text-meta-size)] text-[var(--status-success-text)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Browser-Local Design · No Server Transmission</span>
        </span>
        <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
          Interactive Pipeline Preview
        </span>
      </div>
    </div>
  );
}
