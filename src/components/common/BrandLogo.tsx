import { useId } from 'react';
import { BRAND } from '../../lib/constants';
import { cn } from '../../utils/cn';

export interface BrandMarkProps {
  size?: number;
  animate?: boolean;
  className?: string;
}

/**
 * Original chamfered Industrial Ember geometric 'N' monogram.
 * Single shared SVG source across navbars, sidebars, footers, empty states, and loaders.
 */
export function BrandMark({ size = 36, animate = false, className }: BrandMarkProps) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const pillarId = `${uid}-pillar`;
  const beamId = `${uid}-beam`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(
        'shrink-0 nv-transition-interactive',
        animate && 'nv-mark-pulse',
        className,
      )}
    >
      <defs>
        <linearGradient id={bgId} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1A1512" />
          <stop offset="100%" stopColor="#0B0908" />
        </linearGradient>
        <linearGradient id={pillarId} x1="17" y1="14" x2="47" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2ECE7" />
          <stop offset="55%" stopColor="#D17B55" />
          <stop offset="100%" stopColor="#914E35" />
        </linearGradient>
        <linearGradient id={beamId} x1="21" y1="16" x2="43" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2ECE7" />
          <stop offset="38%" stopColor="#D17B55" />
          <stop offset="100%" stopColor="#B85F3D" />
        </linearGradient>
      </defs>
      <path d="M13 3h38l10 10v38l-10 10H13L3 51V13L13 3Z" fill={`url(#${bgId})`} />
      <path
        d="M13.5 4.2h37l9.3 9.3v37l-9.3 9.3h-37l-9.3-9.3v-37l9.3-9.3Z"
        stroke="#382D27"
        strokeWidth="1.5"
      />
      <path
        d="M14 4.2h16"
        stroke="#B85F3D"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.75"
      />
      <path
        d="M34 59.8h16"
        stroke="#914E35"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <path d="M17 48V18l6-4v34h-6Z" fill={`url(#${pillarId})`} />
      <path d="M47 16v30l-6 4V16h6Z" fill={`url(#${pillarId})`} />
      <path d="M21.5 16h6L42.5 48h-6L21.5 16Z" fill={`url(#${beamId})`} />
      <path d="M22.3 16.8h4.4l4.6 9.8h-4.4l-4.6-9.8Z" fill="#F2ECE7" fillOpacity="0.22" />
    </svg>
  );
}

export interface BrandLogoProps {
  iconOnly?: boolean;
  showTagline?: boolean;
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
  animateMark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 28,
  md: 36,
  lg: 42,
} as const;

export function BrandLogo({
  iconOnly = false,
  showTagline = false,
  compact = false,
  size,
  animateMark = false,
  className,
}: BrandLogoProps) {
  const markSize = size ? SIZE_MAP[size] : compact ? 30 : 36;

  return (
    <span className={cn('group inline-flex items-center gap-3', className)}>
      <BrandMark
        size={markSize}
        animate={animateMark}
        className="group-hover:scale-[1.03]"
      />

      {!iconOnly ? (
        <span className="flex flex-col leading-none">
          <span className="font-[var(--font-heading)] text-[1rem] font-bold tracking-[0.18em] text-[var(--text-primary)] transition-colors duration-[var(--duration-fast)] group-hover:text-[var(--copper-bright)]">
            {BRAND.name}
          </span>
          {showTagline ? (
            <span className="mt-1 text-[0.6875rem] font-medium tracking-[0.06em] text-[var(--text-secondary)]">
              {BRAND.displayTagline}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}
