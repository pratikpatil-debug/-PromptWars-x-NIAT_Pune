import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ROUTES } from '../lib/constants';
import { DashboardHeader } from '../components/layout/DashboardHeader';
import { DashboardSidebar } from '../components/layout/DashboardSidebar';
import { PageTransition } from '../components/motion/MotionPrimitives';
import { DashboardUIProvider } from '../features/dashboard/DashboardUIProvider';
import { useDashboardUI } from '../features/dashboard/useDashboardUI';

interface RouteMeta {
  title: string;
  description: string;
  breadcrumb: string;
}

const DEFAULT_ROUTE_META: RouteMeta = {
  title: 'Hybrid Overview',
  description: 'Monitor workspace status and launch quick sanitization workflows',
  breadcrumb: 'Overview',
};

const ROUTE_META: Record<string, RouteMeta> = {
  [ROUTES.dashboard]: DEFAULT_ROUTE_META,
  [ROUTES.sanitize]: {
    title: 'Sanitization Workspace',
    description: 'Review, classify and sanitize sensitive information locally',
    breadcrumb: 'Sanitization',
  },
  [ROUTES.activity]: {
    title: 'Activity & History',
    description: 'Privacy-preserving session timeline and export tracking',
    breadcrumb: 'Activity',
  },
  [ROUTES.settings]: {
    title: 'Workspace Settings',
    description: 'Privacy boundaries, Industrial Ember interface, and accessibility controls',
    breadcrumb: 'Settings',
  },
};

function DashboardShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { sidebarExpanded, toggleSidebar } = useDashboardUI();
  const location = useLocation();

  const meta = ROUTE_META[location.pathname] ?? DEFAULT_ROUTE_META;

  useEffect(() => {
    if (!mobileNavOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavOpen]);

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--copper-bright)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--text-inverse)]"
      >
        Skip to workspace content
      </a>

      <DashboardSidebar
        expanded={sidebarExpanded}
        onToggleExpanded={toggleSidebar}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          title={meta.title}
          description={meta.description}
          breadcrumbLabel={meta.breadcrumb}
          sidebarExpanded={sidebarExpanded}
          onToggleSidebar={toggleSidebar}
          mobileNavOpen={mobileNavOpen}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />

        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <PageTransition
            routeKey={location.pathname}
            className="mx-auto w-full max-w-[var(--dashboard-max)]"
          >
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}

export function DashboardLayout() {
  return (
    <DashboardUIProvider>
      <DashboardShell />
    </DashboardUIProvider>
  );
}
