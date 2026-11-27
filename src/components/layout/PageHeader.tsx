import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Badge, type BadgeTone } from '../ui/Badge';

export interface PageHeaderProps {
  title: string;
  description: string;
  eyebrow?: string;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  badgeLabel,
  badgeTone = 'neutral',
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 border-b border-[var(--divider-subtle)] pb-6 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="max-w-2xl space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          {eyebrow ? (
            <span className="font-mono text-[var(--text-meta-size)] font-medium uppercase tracking-[0.14em] text-[var(--copper-bright)]">
              {eyebrow}
            </span>
          ) : null}
          {badgeLabel ? <Badge tone={badgeTone}>{badgeLabel}</Badge> : null}
        </div>
        <h2 className="nv-text-page tracking-tight">{title}</h2>
        <p className="nv-text-body">{description}</p>
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>
      ) : null}
    </div>
  );
}
