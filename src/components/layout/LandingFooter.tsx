import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { BRAND, ROUTES } from '../../lib/constants';
import { BrandLogo } from '../common/BrandLogo';
import { LinkButton } from '../ui/Button';
import { Container } from './Container';

export function LandingFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] py-12">
      <Container>
        <div className="grid gap-10 md:grid-cols-12 md:items-start">
          <div className="space-y-3 md:col-span-5">
            <Link
              to={ROUTES.home}
              aria-label={`${BRAND.name} home`}
              className="inline-flex rounded-[var(--radius-sm)]"
            >
              <BrandLogo showTagline compact />
            </Link>
            <p className="nv-text-secondary max-w-md">{BRAND.shortDescription}</p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 md:justify-items-end"
          >
            <div className="flex flex-col gap-2.5">
              <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
                Platform
              </span>
              <a
                href="#overview"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                Overview
              </a>
              <a
                href="#features"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                How It Works
              </a>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
                Architecture
              </span>
              <a
                href="#privacy"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                Privacy
              </a>
              <a
                href="#modes"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                Redaction Modes
              </a>
              <a
                href="#preview"
                className="nv-text-secondary nv-transition-interactive hover:text-[var(--text-primary)]"
              >
                Product Preview
              </a>
            </div>

            <div className="col-span-2 flex flex-col gap-3 sm:col-span-1">
              <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
                Workspace
              </span>
              <LinkButton to={ROUTES.dashboard} variant="outline" size="sm">
                <span>Open Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </LinkButton>
            </div>
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-[var(--divider-subtle)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="nv-text-meta">
            © {currentYear} {BRAND.name}. {BRAND.tagline}
          </p>
          <p className="nv-text-meta font-mono">
            Browser-Local PII Redaction · Zero External Uploads
          </p>
        </div>
      </Container>
    </footer>
  );
}
