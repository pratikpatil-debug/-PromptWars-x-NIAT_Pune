import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  LayoutDashboard,
  Shield,
  History,
  Settings,
  ArrowLeft,
  PanelLeftOpen,
  PanelLeftClose,
  X,
  Lock,
} from 'lucide-react';
import { BRAND, DASHBOARD_NAV_ITEMS, ROUTES } from '../../lib/constants';
import { cn } from '../../utils/cn';
import { trapKeyboardFocusInContainer } from '../../utils/focusTrap';
import { BrandLogo } from '../common/BrandLogo';
import { Button } from '../ui/Button';
import { SidebarNavigationItem } from './SidebarNavigationItem';

const NAV_ICONS: Record<string, ReactNode> = {
  overview: <LayoutDashboard className="h-[18px] w-[18px]" aria-hidden="true" />,
  sanitization: <Shield className="h-[18px] w-[18px]" aria-hidden="true" />,
  activity: <History className="h-[18px] w-[18px]" aria-hidden="true" />,
  settings: <Settings className="h-[18px] w-[18px]" aria-hidden="true" />,
};

export interface DashboardSidebarProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function DashboardSidebar({
  expanded,
  onToggleExpanded,
  mobileOpen,
  onCloseMobile,
}: DashboardSidebarProps) {
  const mobileDialogRef = useRef<HTMLElement | null>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    mobileCloseBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      trapKeyboardFocusInContainer(mobileDialogRef.current, event);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [mobileOpen]);

  const renderSidebarContent = (isExpanded: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between bg-[var(--bg-surface-subtle)] px-3 py-4">
      <div className="space-y-5">
        {/* Brand Row */}
        <div
          className={cn(
            'flex items-center gap-2',
            isExpanded ? 'justify-between px-1.5' : 'justify-center',
          )}
        >
          <Link
            to={ROUTES.home}
            aria-label={`${BRAND.name} landing page`}
            title={!isExpanded ? `${BRAND.name} — Landing Page` : undefined}
            onClick={isMobileDrawer ? onCloseMobile : undefined}
            className="inline-flex items-center overflow-hidden rounded-[var(--radius-sm)]"
          >
            {isExpanded ? (
              <BrandLogo compact />
            ) : (
              <BrandLogo iconOnly />
            )}
          </Link>

          {isMobileDrawer ? (
            <Button
              ref={mobileCloseBtnRef}
              variant="ghost"
              size="sm"
              aria-label="Close workspace navigation"
              onClick={onCloseMobile}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace navigation" className="space-y-1.5">
          {isExpanded ? (
            <p className="px-2.5 pb-1 font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
              Workspace
            </p>
          ) : null}

          {DASHBOARD_NAV_ITEMS.map((item) => (
            <SidebarNavigationItem
              key={item.id}
              to={item.to}
              label={item.label}
              icon={NAV_ICONS[item.id] ?? <LayoutDashboard className="h-[18px] w-[18px]" aria-hidden="true" />}
              expanded={isExpanded}
              end={item.to === ROUTES.dashboard}
              onSelect={isMobileDrawer ? onCloseMobile : undefined}
            />
          ))}
        </nav>
      </div>

      {/* Bottom Controls */}
      <div className="space-y-2 border-t border-[var(--divider-subtle)] pt-3">
        {!isMobileDrawer ? (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
            title={isExpanded ? 'Collapse sidebar' : 'Expand sidebar'}
            onClick={onToggleExpanded}
            className={cn(
              'group relative flex min-h-10 w-full cursor-pointer items-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-[background-color,border-color,color] duration-[var(--duration-button)] ease-[var(--ease-standard)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
              isExpanded ? 'gap-3 px-3 py-2 justify-start' : 'justify-center px-2 py-2',
            )}
          >
            {isExpanded ? (
              <PanelLeftClose className="h-4 w-4 shrink-0 text-[var(--copper-bright)]" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4 shrink-0 text-[var(--copper-bright)]" aria-hidden="true" />
            )}
            <span
              className={cn(
                'overflow-hidden whitespace-nowrap text-[var(--text-label-size)] font-medium transition-[opacity,max-width] duration-[var(--duration-sidebar)] ease-[var(--ease-standard)]',
                isExpanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0',
              )}
            >
              Collapse Sidebar
            </span>
            {!isExpanded ? (
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 font-mono text-[var(--text-meta-size)] text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-surface)] transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] -translate-x-1 lg:block lg:group-hover:visible lg:group-hover:translate-x-0 lg:group-hover:opacity-100 lg:group-focus-visible:visible lg:group-focus-visible:translate-x-0 lg:group-focus-visible:opacity-100"
              >
                Expand Sidebar
              </span>
            ) : null}
          </button>
        ) : null}

        {isExpanded ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-[var(--status-success-text)]" aria-hidden="true" />
              <span className="nv-text-label">Local Browser Scope</span>
            </div>
            <p className="nv-text-meta mt-1">
              No backend or external AI API is connected.
            </p>
          </div>
        ) : (
          <div
            title="Local Browser Scope — No external APIs connected"
            className="flex min-h-10 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--status-success-text)]"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>
        )}

        <Link
          to={ROUTES.home}
          aria-label={!isExpanded ? 'Back to Landing Page' : undefined}
          title={!isExpanded ? 'Back to Landing Page' : undefined}
          onClick={isMobileDrawer ? onCloseMobile : undefined}
          className={cn(
            'group relative flex min-h-10 items-center rounded-[var(--radius-md)] border border-transparent text-[var(--text-secondary)] transition-[background-color,border-color,color] duration-[var(--duration-nav)] ease-[var(--ease-standard)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
            isExpanded ? 'gap-3 px-3 py-2 justify-start' : 'justify-center px-2 py-2',
          )}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span
            className={cn(
              'overflow-hidden whitespace-nowrap text-[var(--text-label-size)] font-medium transition-[opacity,max-width] duration-[var(--duration-sidebar)] ease-[var(--ease-standard)]',
              isExpanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0',
            )}
          >
            Back to Website
          </span>
          {!isExpanded ? (
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 font-mono text-[var(--text-meta-size)] text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-surface)] transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] -translate-x-1 lg:block lg:group-hover:visible lg:group-hover:translate-x-0 lg:group-hover:opacity-100 lg:group-focus-visible:visible lg:group-focus-visible:translate-x-0 lg:group-focus-visible:opacity-100"
            >
              Back to Website
            </span>
          ) : null}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Desktop workspace navigation"
        style={{
          width: expanded ? 'var(--sidebar-width)' : 'var(--sidebar-collapsed-width)',
        }}
        className="relative z-30 hidden shrink-0 border-r border-[var(--border-primary)] transition-[width] duration-[var(--duration-sidebar)] ease-[var(--ease-standard)] lg:block"
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent(expanded, false)}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="fixed inset-0 bg-[var(--bg-overlay)]"
            onClick={onCloseMobile}
          />
          <aside
            ref={mobileDialogRef}
            id="dashboard-mobile-sidebar"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile workspace navigation"
            className="nv-drawer-enter relative z-10 h-full w-[min(86vw,var(--sidebar-width))] border-r border-[var(--border-primary)] shadow-2xl"
          >
            {renderSidebarContent(true, true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
