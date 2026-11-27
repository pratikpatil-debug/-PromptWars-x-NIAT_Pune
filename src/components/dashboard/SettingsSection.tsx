import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';
import { Card } from '../ui/Card';

export interface SettingsSectionProps {
  title: string;
  description: string;
  icon: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SettingsSection({
  title,
  description,
  icon,
  children,
  className,
}: SettingsSectionProps) {
  return (
    <Card className={cn('space-y-5', className)}>
      <div className="flex items-start gap-3 border-b border-[var(--divider-subtle)] pb-4">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--copper-bright)]"
          aria-hidden="true"
        >
          {icon}
        </div>
        <div>
          <h3 className="nv-text-section">{title}</h3>
          <p className="nv-text-meta mt-0.5">{description}</p>
        </div>
      </div>

      <div className="space-y-4">{children}</div>
    </Card>
  );
}
