import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { ROUTES } from '../../lib/constants';
import { cn } from '../../utils/cn';
import { BrandLogo } from '../common/BrandLogo';
import { LinkButton } from '../ui/Button';

export interface NavAnchorItem {
  id: string;
  label: string;
  href: string;
}

export interface MobileNavigationProps {
  open: boolean;
  items: ReadonlyArray<NavAnchorItem>;
  activeSectionId: string | null;
  onClose: () => void;
}

export function MobileNavigation({
  open,
  items,
  activeSectionId,
  onClose,
}: MobileNavigationProps) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <div
      id="landing-mobile-nav"
      aria-hidden={!open}
      className={cn(
        'grid overflow-hidden transition-[grid-template-rows,opacity] duration-[var(--duration-nav)] ease-[var(--ease-standard)] md:hidden',
        open ? 'grid-rows-[1fr] opacity-100' : 'pointer-events-none grid-rows-[0fr] opacity-0',
      )}
    >
      <nav
        aria-label="Mobile navigation"
        className="min-h-0 overflow-hidden border-t border-[var(--border-secondary)]"
      >
        <div className="flex flex-col gap-1.5 py-4">
          <div className="mb-2 border-b border-[var(--divider-subtle)] px-1 pb-3">
            <BrandLogo compact showTagline />
          </div>
          {items.map((item) => {
            const isActive = activeSectionId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                tabIndex={open ? 0 : -1}
                onClick={onClose}
                className={cn(
                  'nv-transition-interactive flex min-h-11 items-center justify-between rounded-[var(--radius-md)] border px-3.5 text-[var(--text-body-size)] font-medium',
                  isActive
                    ? 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
                )}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--copper-bright)]"
                    aria-hidden="true"
                  />
                ) : null}
              </a>
            );
          })}

          <div className="pt-2">
            <LinkButton
              to={ROUTES.dashboard}
              size="md"
              tabIndex={open ? 0 : -1}
              className="w-full"
              onClick={onClose}
            >
              <span>Open Workspace</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </LinkButton>
          </div>
        </div>
      </nav>
    </div>
  );
}
