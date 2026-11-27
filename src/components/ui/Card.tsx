import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../utils/cn';

export type CardVariant = 'default' | 'elevated' | 'subtle';

const CARD_VARIANT_CLASSES: Record<CardVariant, string> = {
  default:
    'bg-[var(--bg-surface)] border border-[var(--border-secondary)] shadow-[var(--shadow-surface)]',
  elevated:
    'bg-[var(--bg-surface-elevated)] border border-[var(--border-primary)] shadow-[var(--shadow-elevated)]',
  subtle:
    'bg-[var(--bg-surface-subtle)] border border-[var(--border-secondary)]',
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: CardVariant;
  interactive?: boolean;
}

export function Card({
  children,
  variant = 'default',
  interactive = false,
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-lg)] p-6',
        CARD_VARIANT_CLASSES[variant],
        interactive &&
          'nv-transition-interactive hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
