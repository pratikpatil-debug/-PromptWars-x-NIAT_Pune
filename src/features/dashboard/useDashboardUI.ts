import { useContext } from 'react';
import { DashboardUIContext, type DashboardUIContextValue } from './dashboardContextValue';

export function useDashboardUI(): DashboardUIContextValue {
  const context = useContext(DashboardUIContext);
  if (!context) {
    throw new Error('useDashboardUI must be used inside DashboardUIProvider.');
  }
  return context;
}
