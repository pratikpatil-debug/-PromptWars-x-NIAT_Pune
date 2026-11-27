import { createContext } from 'react';

export type MotionPreference = 'system' | 'full' | 'reduced';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function resolveMotionPreference(value: string | undefined): MotionPreference {
  if (value === 'full' || value === 'reduced') {
    return value;
  }
  return 'system';
}

export interface MotionContextValue {
  motionPreference: MotionPreference;
  setMotionPreference: (preference: MotionPreference) => void;
  osPrefersReduced: boolean;
  prefersReducedMotion: boolean;
}

export const MotionContext = createContext<MotionContextValue | null>(null);
