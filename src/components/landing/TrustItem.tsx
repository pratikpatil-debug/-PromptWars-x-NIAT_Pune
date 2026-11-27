import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

export interface TrustItemProps {
  icon: ReactNode;
  label: string;
  detail: string;
  className?: string;
}

export function TrustItem({ icon, label, detail, className }: TrustItemProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 px-4 py-4 sm:px-5 sm:py-5',
        className,
      )}
    >
      <div
        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-elevated)] text-[var(--copper-bright)]"
        aria-hidden="true"
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="nv-text-label">{label}</p>
        <p className="nv-text-meta mt-0.5">{detail}</p>
      </div>
    </div>
  );
}
