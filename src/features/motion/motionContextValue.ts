import { createContext } from 'react';

export type MotionPreference = 'system' | 'full' | 'reduced';

export interface MotionContextValue {
  motionPreference: MotionPreference;
  setMotionPreference: (preference: MotionPreference) => void;
  osPrefersReduced: boolean;
  prefersReducedMotion: boolean;
}

export const MotionContext = createContext<MotionContextValue | null>(null);
