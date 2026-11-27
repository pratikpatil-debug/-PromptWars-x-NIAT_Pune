import { ShieldCheck, Lock, EyeOff, FileText } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

/**
 * Architectural diagram card highlighting NULVYRA's client-side browser boundary
 * and non-retention guarantees inside the Privacy-First Architecture section.
 */
export function HeroPrivacyVisual() {
  return (
    <Card
      variant="elevated"
      className="relative overflow-hidden border-[var(--border-primary)] p-5 sm:p-6"
    >
      <div
        className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--status-success)] to-transparent opacity-80"
        aria-hidden="true"
      />

      <div className="relative flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--status-success-text)]" aria-hidden="true" />
            <span className="nv-text-label">Browser Boundary Blueprint</span>
          </div>
          <Badge tone="success">Client-Side Design</Badge>
        </div>

        <div className="grid gap-3">
          <div className="nv-surface-subtle nv-transition-interactive flex items-start gap-3 p-3.5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[var(--copper-bright)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="nv-text-label">1. In-Tab Memory Handling</p>
              <p className="nv-text-meta mt-0.5">
                Text snippets, TXT files, and CSV tables stay confined to active browser memory.
              </p>
            </div>
          </div>

          <div className="nv-surface-subtle nv-transition-interactive flex items-start gap-3 p-3.5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]">
            <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[var(--copper-bright)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="nv-text-label">2. Local Sanitization Modules</p>
              <p className="nv-text-meta mt-0.5">
                Detection, masking, and pseudonymization run in TypeScript modules without remote APIs.
              </p>
            </div>
          </div>

          <div className="nv-surface-subtle nv-transition-interactive flex items-start gap-3 p-3.5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-success-text)]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="nv-text-label">3. No External AI or Cloud Processing</p>
              <p className="nv-text-meta mt-0.5">
                No backend endpoints, remote databases, or tracking pixels receive sensitive text.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] pt-3.5">
          <span className="nv-text-meta font-mono">Scope: Verified Browser-Local Engine</span>
          <Badge tone="neutral">No Storage Retention</Badge>
        </div>
      </div>
    </Card>
  );
}
