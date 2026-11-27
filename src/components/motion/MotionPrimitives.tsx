import { useEffect, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion.ts';
import { cn } from '../../utils/cn.ts';
import { ScrollReveal } from '../common/ScrollReveal.tsx';

export interface PageTransitionProps {
  children: ReactNode;
  routeKey?: string;
  className?: string;
}

/**
 * Coordinates smooth route entrance without white/black flashes or layout shifts.
 */
export function PageTransition({ children, routeKey, className }: PageTransitionProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  return (
    <div
      key={routeKey}
      className={cn(prefersReducedMotion ? '' : 'nv-page-enter', className)}
    >
      {children}
    </div>
  );
}

export interface MotionSectionProps {
  children: ReactNode;
  delayMs?: number;
  className?: string;
}

export function MotionSection({ children, delayMs = 0, className }: MotionSectionProps) {
  return (
    <ScrollReveal delayMs={delayMs} className={className}>
      {children}
    </ScrollReveal>
  );
}

export interface StaggerContainerProps {
  children: ReactNode;
  className?: string;
}

export function StaggerContainer({ children, className }: StaggerContainerProps) {
  return <div className={className}>{children}</div>;
}

export interface StaggerItemProps {
  children: ReactNode;
  index?: number;
  baseDelayMs?: number;
  stepMs?: number;
  className?: string;
}

export function StaggerItem({
  children,
  index = 0,
  baseDelayMs = 0,
  stepMs = 70,
  className,
}: StaggerItemProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const cappedDelay = Math.min(baseDelayMs + index * stepMs, 420);

  return (
    <div
      style={prefersReducedMotion ? undefined : { animationDelay: `${cappedDelay}ms` }}
      className={cn(prefersReducedMotion ? '' : 'nv-hero-enter', className)}
    >
      {children}
    </div>
  );
}

export interface AnimatedStatusProps {
  children: ReactNode;
  statusKey?: string | number;
  className?: string;
}

export function AnimatedStatus({ children, statusKey, className }: AnimatedStatusProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  return (
    <div
      key={statusKey}
      className={cn(prefersReducedMotion ? '' : 'nv-swap-enter', className)}
    >
      {children}
    </div>
  );
}

export interface AnimatedOutputProps {
  children: ReactNode;
  outputKey: string | number;
  className?: string;
}

/**
 * Re-triggers crisp entrance glow + vertical settle whenever output updates.
 */
export function AnimatedOutput({ children, outputKey, className }: AnimatedOutputProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  return (
    <div
      key={outputKey}
      className={cn(prefersReducedMotion ? '' : 'nv-output-reveal', className)}
    >
      {children}
    </div>
  );
}

export interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
  className?: string;
}

/**
 * Smoothly counts real positive integer metrics on mount/update; settles instantly under reduced motion.
 */
export function AnimatedNumber({ value, durationMs = 420, className }: AnimatedNumberProps) {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (prefersReducedMotion || value <= 0) {
      return;
    }

    let rafId = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [durationMs, prefersReducedMotion, value]);

  const renderedValue = prefersReducedMotion || value <= 0 ? value : displayValue;
  return className ? <span className={className}>{renderedValue}</span> : <>{renderedValue}</>;
}
