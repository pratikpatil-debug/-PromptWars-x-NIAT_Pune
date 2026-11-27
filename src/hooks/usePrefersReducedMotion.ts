import { useContext, useEffect, useState } from 'react';
import {
  MotionContext,
  type MotionContextValue,
  type MotionPreference,
} from '../features/motion/motionContextValue.ts';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function evaluateFallbackReducedMotion(): { osReduced: boolean; effectiveReduced: boolean; pref: MotionPreference } {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return { osReduced: false, effectiveReduced: false, pref: 'system' };
  }
  const osReduced = window.matchMedia(REDUCED_MOTION_QUERY).matches;
  const datasetMotion = document.documentElement.dataset.motion as MotionPreference | undefined;
  const pref: MotionPreference =
    datasetMotion === 'full' || datasetMotion === 'reduced' ? datasetMotion : 'system';
  const effectiveReduced =
    pref === 'reduced' ||
    document.documentElement.dataset.reducedMotion === 'true' ||
    (pref === 'system' && osReduced);
  return { osReduced, effectiveReduced, pref };
}

export function useMotionState(): MotionContextValue {
  const ctx = useContext(MotionContext);
  const [fallback, setFallback] = useState(evaluateFallbackReducedMotion);

  useEffect(() => {
    if (ctx || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const syncPreference = () => setFallback(evaluateFallbackReducedMotion());

    mediaQuery.addEventListener('change', syncPreference);
    const observer = new MutationObserver(syncPreference);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion', 'data-reduced-motion'],
    });

    return () => {
      mediaQuery.removeEventListener('change', syncPreference);
      observer.disconnect();
    };
  }, [ctx]);

  if (ctx) {
    return ctx;
  }

  return {
    motionPreference: fallback.pref,
    setMotionPreference: (preference: MotionPreference) => {
      document.documentElement.dataset.motion = preference;
      const osReduced = readOsReduced();
      const reduced = preference === 'reduced' || (preference === 'system' && osReduced);
      document.documentElement.dataset.reducedMotion = reduced ? 'true' : 'false';
      setFallback({ osReduced, effectiveReduced: reduced, pref: preference });
    },
    osPrefersReduced: fallback.osReduced,
    prefersReducedMotion: fallback.effectiveReduced,
  };
}

function readOsReduced(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export function usePrefersReducedMotion(): boolean {
  return useMotionState().prefersReducedMotion;
}
