import type { ReactNode } from 'react';
import { useInView } from '../../hooks/useInView';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { cn } from '../../utils/cn';

export interface ScrollRevealProps {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}

/**
 * GPU-accelerated intersection reveal wrapper using opacity and small transform only.
 * Immediately renders settled state when prefers-reduced-motion is active.
 */
export function ScrollReveal({
  children,
  delayMs = 0,
  className,
}: ScrollRevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const prefersReducedMotion = usePrefersReducedMotion();
  const visible = prefersReducedMotion || inView;

  return (
    <div
      ref={ref}
      style={
        prefersReducedMotion || delayMs === 0
          ? undefined
          : { transitionDelay: `${delayMs}ms` }
      }
      className={cn(
        prefersReducedMotion
          ? 'opacity-100 translate-y-0'
          : 'transition-[opacity,transform] duration-[var(--duration-reveal)] ease-[var(--ease-standard)]',
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3.5',
        className,
      )}
    >
      {children}
    </div>
  );
}
