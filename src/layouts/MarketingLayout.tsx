import { Outlet, useLocation } from 'react-router';
import { LandingFooter } from '../components/layout/LandingFooter';
import { LandingNavbar } from '../components/layout/LandingNavbar';
import { PageTransition } from '../components/motion/MotionPrimitives';

export function MarketingLayout() {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--copper-bright)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--text-inverse)]"
      >
        Skip to main content
      </a>
      <LandingNavbar />
      <main id="main-content" className="flex-1">
        <PageTransition routeKey={location.pathname}>
          <Outlet />
        </PageTransition>
      </main>
      <LandingFooter />
    </div>
  );
}
