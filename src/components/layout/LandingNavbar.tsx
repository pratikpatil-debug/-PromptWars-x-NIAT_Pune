import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Menu, X, ArrowRight } from 'lucide-react';
import { BRAND, ROUTES } from '../../lib/constants';
import { cn } from '../../utils/cn';
import { BrandLogo } from '../common/BrandLogo';
import { Button, LinkButton } from '../ui/Button';
import { Container } from './Container';
import { MobileNavigation, type NavAnchorItem } from './MobileNavigation';

const LANDING_NAV_ITEMS: ReadonlyArray<NavAnchorItem> = [
  { id: 'overview', label: 'Overview', href: '#overview' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'how-it-works', label: 'How It Works', href: '#how-it-works' },
  { id: 'privacy', label: 'Privacy', href: '#privacy' },
];

export function LandingNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 18);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    const targets = LANDING_NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );

    if (targets.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSectionId(entry.target.id);
          }
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0.05 },
    );

    for (const target of targets) {
      observer.observe(target);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,border-color,box-shadow] duration-[var(--duration-nav)] ease-[var(--ease-standard)]',
        scrolled
          ? 'border-b border-[var(--border-primary)] bg-[var(--bg-canvas)]/95 shadow-[var(--shadow-sm)]'
          : 'border-b border-[var(--border-secondary)] bg-[var(--bg-canvas)]/90',
      )}
    >
      <Container>
        <div className="flex h-[var(--header-height)] items-center justify-between gap-4">
          <Link
            to={ROUTES.home}
            aria-label={`${BRAND.name} home`}
            className="inline-flex items-center rounded-[var(--radius-sm)] py-1"
          >
            <BrandLogo compact />
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
            {LANDING_NAV_ITEMS.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => setActiveSectionId(item.id)}
                  className={cn(
                    'group relative py-2 text-[var(--text-secondary-size)] font-medium transition-colors duration-[var(--duration-nav)] ease-[var(--ease-standard)]',
                    isActive
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                  )}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute right-0 bottom-0 left-0 h-[2px] origin-left rounded-full bg-[var(--copper-bright)] transition-transform duration-[var(--duration-nav)] ease-[var(--ease-standard)]',
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                    )}
                  />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex">
              <LinkButton to={ROUTES.dashboard} size="sm">
                <span>Open Workspace</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </LinkButton>
            </div>

            <div className="md:hidden">
              <Button
                variant="outline"
                size="sm"
                aria-expanded={mobileMenuOpen}
                aria-controls="landing-mobile-nav"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>
        </div>

        <MobileNavigation
          open={mobileMenuOpen}
          items={LANDING_NAV_ITEMS}
          activeSectionId={activeSectionId}
          onClose={() => setMobileMenuOpen(false)}
        />
      </Container>
    </header>
  );
}
