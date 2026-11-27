import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { MotionContext, type MotionPreference } from './motionContextValue.ts';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readOsReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export interface MotionProviderProps {
  children: ReactNode;
}

/**
 * Root application motion controller supporting three explicit states:
 * - system: respects OS/browser prefers-reduced-motion setting
 * - full: enables designed transitions & animations even if OS prefers reduced
 * - reduced: suppresses non-essential animations cleanly
 */
export function MotionProvider({ children }: MotionProviderProps) {
  const [motionPreference, setMotionPreference] = useState<MotionPreference>('system');
  const [osPrefersReduced, setOsPrefersReduced] = useState<boolean>(readOsReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const syncOs = () => setOsPrefersReduced(mediaQuery.matches);
    syncOs();

    mediaQuery.addEventListener('change', syncOs);
    return () => {
      mediaQuery.removeEventListener('change', syncOs);
    };
  }, []);

  const prefersReducedMotion =
    motionPreference === 'reduced' || (motionPreference === 'system' && osPrefersReduced);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = motionPreference;
    root.dataset.reducedMotion = prefersReducedMotion ? 'true' : 'false';
  }, [motionPreference, prefersReducedMotion]);

  const value = useMemo(
    () => ({
      motionPreference,
      setMotionPreference,
      osPrefersReduced,
      prefersReducedMotion,
    }),
    [motionPreference, osPrefersReduced, prefersReducedMotion],
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}
