import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';

export interface FeaturePresentationProps {
  indexLabel: string;
  title: string;
  subtitle: string;
  description: string;
  icon: ReactNode;
  visual: ReactNode;
  className?: string;
  horizontal?: boolean;
}

export function FeaturePresentation({
  indexLabel,
  title,
  subtitle,
  description,
  icon,
  visual,
  className,
  horizontal = false,
}: FeaturePresentationProps) {
  return (
    <article
      className={cn(
        'group nv-surface flex flex-col justify-between gap-6 p-6 transition-[transform,border-color,background-color] duration-[var(--duration-hover)] ease-[var(--ease-standard)]',
        'hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]',
        horizontal && 'lg:grid lg:grid-cols-12 lg:items-center lg:gap-8',
        className,
      )}
    >
      <div className={cn('space-y-4', horizontal && 'lg:col-span-6')}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--copper-bright)] transition-transform duration-[var(--duration-hover)] ease-[var(--ease-standard)] group-hover:scale-105 group-hover:border-[var(--border-strong)]"
              aria-hidden="true"
            >
              {icon}
            </div>
            <span className="font-mono text-[var(--text-meta-size)] font-medium uppercase tracking-widest text-[var(--copper-bright)]">
              {indexLabel}
            </span>
          </div>
          <Badge tone="accent">Local Engine</Badge>
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
            {subtitle}
          </p>
          <h3 className="nv-text-section">{title}</h3>
        </div>

        <p className="nv-text-secondary">{description}</p>
      </div>

      <div
        className={cn(
          'rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-4',
          horizontal && 'lg:col-span-6',
        )}
      >
        {visual}
      </div>
    </article>
  );
}
