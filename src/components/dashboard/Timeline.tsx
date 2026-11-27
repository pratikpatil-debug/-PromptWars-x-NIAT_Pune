import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Badge, type BadgeTone } from '../ui/Badge';

export interface TimelineItemData {
  id: string;
  title: string;
  description: string;
  meta: string;
  statusLabel: string;
  statusTone?: BadgeTone;
  icon: ReactNode;
}

export interface TimelineProps {
  items: ReadonlyArray<TimelineItemData>;
  className?: string;
}

export function Timeline({ items, className }: TimelineProps) {
  return (
    <ol className={cn('relative space-y-4 border-l border-[var(--border-primary)] pl-6', className)}>
      {items.map((item, idx) => (
        <li
          key={item.id}
          style={{ animationDelay: `${Math.min(idx * 45, 320)}ms` }}
          className="nv-swap-enter relative"
        >
          <span
            aria-hidden="true"
            className="absolute top-1.5 -left-[33px] flex h-4 w-4 items-center justify-center rounded-full border border-[var(--copper-bright)] bg-[var(--bg-canvas)] text-[var(--copper-bright)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--copper-bright)]" />
          </span>

          <div className="nv-surface-subtle nv-transition-interactive flex flex-col gap-2 p-4 hover:border-[var(--border-strong)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--copper-bright)]"
                aria-hidden="true"
              >
                {item.icon}
              </div>
              <div>
                <p className="nv-text-label">{item.title}</p>
                <p className="nv-text-meta mt-0.5">{item.description}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                {item.meta}
              </span>
              <Badge tone={item.statusTone ?? 'neutral'}>{item.statusLabel}</Badge>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
