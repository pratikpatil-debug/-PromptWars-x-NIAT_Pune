import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { AnimatedNumber } from '../motion/MotionPrimitives';
import { Badge, type BadgeTone } from '../ui/Badge';

export interface KPIStatCardProps {
  label: string;
  value: string;
  description: string;
  statusLabel: string;
  statusTone?: BadgeTone;
  icon: ReactNode;
  className?: string;
}

export function KPIStatCard({
  label,
  value,
  description,
  statusLabel,
  statusTone = 'neutral',
  icon,
  className,
}: KPIStatCardProps) {
  return (
    <article
      className={cn(
        'group nv-surface flex flex-col justify-between gap-4 p-5 transition-[transform,border-color,background-color] duration-[var(--duration-hover)] ease-[var(--ease-standard)]',
        'hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--copper-bright)] transition-colors duration-[var(--duration-hover)] group-hover:border-[var(--border-strong)]"
          aria-hidden="true"
        >
          {icon}
        </div>
        <Badge tone={statusTone}>{statusLabel}</Badge>
      </div>

      <div className="space-y-1">
        <p className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
          {label}
        </p>
        <p className="font-[var(--font-heading)] text-[1.75rem] leading-tight font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
          {/^\d+$/.test(value) ? <AnimatedNumber value={Number(value)} /> : value}
        </p>
      </div>

      <p className="nv-text-meta border-t border-[var(--divider-subtle)] pt-3">
        {description}
      </p>
    </article>
  );
}
