import { Menu, ArrowLeft, Lock, PanelLeftOpen, PanelLeftClose } from 'lucide-react';
import { ROUTES } from '../../lib/constants';
import { Badge } from '../ui/Badge';
import { Button, LinkButton } from '../ui/Button';

export interface DashboardHeaderProps {
  title: string;
  description: string;
  breadcrumbLabel: string;
  sidebarExpanded: boolean;
  onToggleSidebar: () => void;
  mobileNavOpen: boolean;
  onOpenMobileNav: () => void;
}

export function DashboardHeader({
  title,
  description,
  breadcrumbLabel,
  sidebarExpanded,
  onToggleSidebar,
  mobileNavOpen,
  onOpenMobileNav,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--border-secondary)] bg-[var(--bg-canvas)]/95 px-4 py-3.5 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="lg:hidden"
            aria-expanded={mobileNavOpen}
            aria-controls="dashboard-mobile-sidebar"
            aria-label="Open workspace navigation"
            onClick={onOpenMobileNav}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="hidden lg:inline-flex">
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={sidebarExpanded}
              aria-label={sidebarExpanded ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
              onClick={onToggleSidebar}
            >
              {sidebarExpanded ? (
                <PanelLeftClose className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              ) : (
                <PanelLeftOpen className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              )}
            </Button>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                Workspace
              </span>
              <span className="text-[var(--text-secondary)]" aria-hidden="true">
                /
              </span>
              <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-[var(--copper-bright)]">
                {breadcrumbLabel}
              </span>
            </div>
            <h1 className="nv-text-section truncate">{title}</h1>
            <p className="nv-text-meta hidden truncate sm:block">{description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden sm:inline-flex">
            <Badge tone="success">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Browser-Local Design</span>
            </Badge>
          </div>

          <LinkButton to={ROUTES.home} variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Overview Site</span>
          </LinkButton>
        </div>
      </div>
    </header>
  );
}
