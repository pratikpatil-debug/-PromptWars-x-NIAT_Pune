import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '../../utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--copper-bright)] text-[var(--text-inverse)] font-semibold border border-[var(--copper-bright)] shadow-[var(--shadow-accent)] hover:bg-[#DC8964] active:bg-[var(--copper-primary)] active:text-[var(--text-primary)]',
  secondary:
    'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-primary)] hover:border-[var(--border-strong)] hover:bg-[#27201B]',
  outline:
    'bg-transparent text-[var(--text-primary)] border border-[var(--border-primary)] hover:border-[var(--copper-bright)] hover:bg-[var(--accent-surface)]',
  ghost:
    'bg-transparent text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[#201A16]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-[var(--text-label-size)] rounded-[var(--radius-sm)]',
  md: 'min-h-10 px-4.5 py-2 text-[var(--text-secondary-size)] rounded-[var(--radius-md)]',
  lg: 'min-h-12 px-6 py-3 text-[var(--text-body-size)] rounded-[var(--radius-md)]',
};

function getButtonClasses(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
): string {
  return cn(
    'inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap select-none cursor-pointer',
    'nv-transition-interactive active:translate-y-[1px] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:translate-y-0',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  );
}

interface SharedButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
  className?: string;
}

export type ButtonProps = SharedButtonProps & ComponentPropsWithRef<'button'>;

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className,
  children,
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={getButtonClasses(variant, size, className)}
      {...props}
    >
      {children}
    </button>
  );
}

export type LinkButtonProps = SharedButtonProps & LinkProps;

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={getButtonClasses(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

export interface AnchorButtonProps extends SharedButtonProps {
  href: string;
}

export function AnchorButton({
  variant = 'outline',
  size = 'md',
  className,
  children,
  href,
}: AnchorButtonProps) {
  return (
    <a href={href} className={getButtonClasses(variant, size, className)}>
      {children}
    </a>
  );
}
