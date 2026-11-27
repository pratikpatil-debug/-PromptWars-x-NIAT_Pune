import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { BrandMark } from './BrandLogo';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  reason?: string;
  statusLabel?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  reason,
  statusLabel = 'Foundation Stage',
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card
      variant="subtle"
      className={cn(
        'flex flex-col items-start justify-between gap-4 border-dashed border-[var(--border-default)] p-6',
        className,
      )}
    >
      <div className="flex w-full items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandMark size={24} />
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--accent-secondary)]"
            aria-hidden="true"
          >
            {icon}
          </div>
        </div>
        <Badge tone="neutral">{statusLabel}</Badge>
      </div>

      <div className="space-y-2">
        <h3 className="nv-text-section">{title}</h3>
        <p className="nv-text-secondary">{description}</p>
        {reason ? (
          <p className="nv-text-meta border-l-2 border-[var(--border-strong)] pl-3">
            {reason}
          </p>
        ) : null}
      </div>

      {action ? <div className="pt-1">{action}</div> : null}
    </Card>
  );
}
