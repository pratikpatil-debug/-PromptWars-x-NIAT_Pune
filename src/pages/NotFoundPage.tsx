import { ArrowLeft, Compass } from 'lucide-react';
import { BRAND, ROUTES } from '../lib/constants';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { BrandLogo } from '../components/common/BrandLogo';
import { LinkButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] px-4 py-12">
      <Card variant="elevated" className="w-full max-w-md space-y-6 p-8 text-center">
        <div className="flex justify-center">
          <BrandLogo compact showTagline />
        </div>
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--accent-secondary)]"
          aria-hidden="true"
        >
          <Compass className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <Badge tone="neutral">404 · {BRAND.name}</Badge>
          <h1 className="nv-text-page pt-1">Route Not Found</h1>
          <p className="nv-text-secondary">
            The requested address does not exist in this application. You can return to the
            overview page or open the workspace shell.
          </p>
        </div>

        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <LinkButton to={ROUTES.home} variant="outline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Landing Page</span>
          </LinkButton>
          <LinkButton to={ROUTES.dashboard}>
            <span>Open Workspace</span>
          </LinkButton>
        </div>
      </Card>
    </main>
  );
}
