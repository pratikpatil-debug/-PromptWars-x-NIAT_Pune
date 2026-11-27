import { createBrowserRouter } from 'react-router';
import { ROUTES } from '../lib/constants';
import { MarketingLayout } from '../layouts/MarketingLayout';
import { RootLayout } from '../layouts/RootLayout';
import { LandingPage } from '../pages/LandingPage';
import { NotFoundPage } from '../pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <NotFoundPage />,
    children: [
      {
        element: <MarketingLayout />,
        children: [
          {
            path: ROUTES.home,
            element: <LandingPage />,
          },
        ],
      },
      {
        lazy: async () => {
          const { DashboardLayout } = await import('../layouts/DashboardLayout');
          return { Component: DashboardLayout };
        },
        children: [
          {
            path: ROUTES.dashboard,
            lazy: async () => {
              const { DashboardPage } = await import('../pages/DashboardPage');
              return { Component: DashboardPage };
            },
          },
          {
            path: ROUTES.sanitize,
            lazy: async () => {
              const { SanitizationPage } = await import('../pages/SanitizationPage');
              return { Component: SanitizationPage };
            },
          },
          {
            path: ROUTES.activity,
            lazy: async () => {
              const { ActivityPage } = await import('../pages/ActivityPage');
              return { Component: ActivityPage };
            },
          },
          {
            path: ROUTES.settings,
            lazy: async () => {
              const { SettingsPage } = await import('../pages/SettingsPage');
              return { Component: SettingsPage };
            },
          },
        ],
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
