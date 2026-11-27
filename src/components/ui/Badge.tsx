import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type BadgeTone = 'accent' | 'success' | 'warning' | 'danger' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  accent:
    'bg-[var(--accent-surface)] text-[var(--copper-bright)] border-[var(--border-strong)]',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]',
  danger:
    'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]',
  neutral:
    'bg-[var(--status-neutral-bg)] text-[var(--text-secondary)] border-[var(--border-primary)]',
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({ children, tone = 'neutral', className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-1',
        'font-mono text-[var(--text-meta-size)] leading-none font-medium tracking-wide',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
