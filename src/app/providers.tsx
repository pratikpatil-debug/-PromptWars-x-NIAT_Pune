import type { ReactNode } from 'react';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { MotionProvider } from '../features/motion/MotionProvider';

export interface AppProvidersProps {
  children: ReactNode;
}

/**
 * Root application providers wrapping application error boundaries and global
 * 3-state motion preferences (zero external telemetry SDKs or storage persistence).
 */
export function AppProviders({ children }: AppProvidersProps) {
  return (
    <ErrorBoundary>
      <MotionProvider>{children}</MotionProvider>
    </ErrorBoundary>
  );
}
