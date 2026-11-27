import { useId } from 'react';
import { BRAND } from '../../lib/constants';
import { cn } from '../../utils/cn';

export interface BrandLogoProps {
  showTagline?: boolean;
  compact?: boolean;
  className?: string;
}

export function BrandLogo({
  showTagline = false,
  compact = false,
  className,
}: BrandLogoProps) {
  const copperId = useId();
  const arcId = useId();

  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <svg
        width={compact ? 30 : 36}
        height={compact ? 30 : 36}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={copperId} x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F2ECE7" />
            <stop offset="52%" stopColor="#D17B55" />
            <stop offset="100%" stopColor="#914E35" />
          </linearGradient>
          <linearGradient id={arcId} x1="10" y1="42" x2="54" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#B85F3D" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#D17B55" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill="#110E0C" />
        <rect x="1.5" y="1.5" width="61" height="61" rx="12.5" stroke="#382D27" strokeWidth="1.5" />
        <path
          d="M19 46V18h5.6l14.8 18.9V18H45v28h-5.4L24.6 26.9V46H19Z"
          fill={`url(#${copperId})`}
        />
        <path
          d="M11 38.5C18.5 45.2 44.5 34.5 53 25.5"
          stroke={`url(#${arcId})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <span className="flex flex-col leading-none">
        <span className="font-[var(--font-heading)] text-[1rem] font-bold tracking-[0.18em] text-[var(--text-primary)]">
          {BRAND.name}
        </span>
        {showTagline ? (
          <span className="mt-1 text-[0.6875rem] font-medium tracking-[0.08em] text-[var(--text-secondary)]">
            {BRAND.tagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
