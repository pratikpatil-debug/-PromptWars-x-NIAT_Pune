import {
  ArrowRight,
  Shield,
  Lock,
  ScanSearch,
  EyeOff,
  Fingerprint,
  FileSpreadsheet,
  Columns2,
  Cpu,
  CheckCircle2,
  Eye,
  AlertTriangle,
  ArrowDownRight,
} from 'lucide-react';
import {
  BRAND,
  ROUTES,
  SENSITIVE_ENTITY_TYPES,
  TRUST_PRINCIPLES,
  WORKFLOW_STEPS,
} from '../lib/constants';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useInView } from '../hooks/useInView';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { cn } from '../utils/cn';
import { HeroPrivacyVisual } from '../components/common/HeroPrivacyVisual';
import { ProductPreview } from '../components/common/ProductPreview';
import { ScrollReveal } from '../components/common/ScrollReveal';
import { FeaturePresentation } from '../components/landing/FeaturePresentation';
import { RedactionModeSelector } from '../components/landing/RedactionModeSelector';
import { TrustItem } from '../components/landing/TrustItem';
import { WorkflowStep } from '../components/landing/WorkflowStep';
import { WorkspacePreviewShowcase } from '../components/landing/WorkspacePreviewShowcase';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { AnchorButton, LinkButton } from '../components/ui/Button';
import { SectionHeading } from '../components/ui/SectionHeading';

const TRUST_ICONS = [
  <Shield className="h-4 w-4" aria-hidden="true" />,
  <Cpu className="h-4 w-4" aria-hidden="true" />,
  <Eye className="h-4 w-4" aria-hidden="true" />,
  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
];

export function LandingPage() {
  useDocumentTitle();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { ref: workflowRef, inView: workflowInView } = useInView<HTMLDivElement>({
    threshold: 0.2,
    once: true,
  });
  const workflowActive = prefersReducedMotion || workflowInView;

  return (
    <div className="relative">
      {/* SECTION B — HERO EXPERIENCE */}
      <section className="nv-ambient-grid relative overflow-hidden border-b border-[var(--border-secondary)] py-14 sm:py-20 lg:py-24">
        <div
          className="nv-glow-drift pointer-events-none absolute -top-24 left-1/3 h-72 w-[min(85vw,38rem)] -translate-x-1/2 rounded-full bg-[var(--accent-glow)] blur-3xl"
          aria-hidden="true"
        />

        <Container className="relative">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-6 lg:col-span-6">
              <div
                className="nv-hero-enter flex flex-wrap items-center gap-2.5"
                style={{ animationDelay: '0ms' }}
              >
                <Badge tone="accent">{BRAND.name}</Badge>
                <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-[0.12em] text-[var(--text-secondary)]">
                  PRIVACY-FIRST BY DESIGN. BUILT FOR SENSITIVE INFORMATION.
                </span>
              </div>

              <div className="nv-hero-enter space-y-3" style={{ animationDelay: '90ms' }}>
                <p className="font-mono text-[var(--text-label-size)] font-semibold tracking-[0.2em] text-[var(--copper-bright)]">
                  {BRAND.supportingHeadline}
                </p>
                <h1 className="nv-text-display">{BRAND.tagline}</h1>
              </div>

              <p
                className="nv-hero-enter nv-text-body-lg max-w-xl"
                style={{ animationDelay: '180ms' }}
              >
                {BRAND.shortDescription}
              </p>

              <div
                className="nv-hero-enter flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center"
                style={{ animationDelay: '260ms' }}
              >
                <LinkButton to={ROUTES.dashboard} size="lg">
                  <span>OPEN WORKSPACE</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>

                <AnchorButton href="#how-it-works" variant="outline" size="lg">
                  <span>EXPLORE HOW IT WORKS</span>
                </AnchorButton>
              </div>

              <div
                className="nv-hero-enter flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--divider-subtle)] pt-5"
                style={{ animationDelay: '340ms' }}
              >
                <span className="inline-flex items-center gap-2 font-mono text-[var(--text-meta-size)] text-[var(--status-success-text)]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Browser-Local Processing Design</span>
                </span>
                <span className="font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
                  Client-Side Privacy Engine · Live Local Sandbox
                </span>
              </div>
            </div>

            <div className="nv-hero-enter lg:col-span-6" style={{ animationDelay: '160ms' }}>
              <ProductPreview />
            </div>
          </div>
        </Container>
      </section>

      {/* SECTION C — PRIVACY TRUST STRIP */}
      <section aria-label="Core privacy principles" className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface)]">
        <Container>
          <div className="grid gap-px border-x border-[var(--divider-subtle)] bg-[var(--divider-subtle)] md:grid-cols-2 lg:grid-cols-4">
            {TRUST_PRINCIPLES.map((principle, idx) => (
              <ScrollReveal key={principle.id} delayMs={idx * 70} className="bg-[var(--bg-surface)]">
                <TrustItem
                  icon={TRUST_ICONS[idx] ?? <Shield className="h-4 w-4" aria-hidden="true" />}
                  label={principle.label}
                  detail={principle.detail}
                  className="h-full bg-[var(--bg-surface)]"
                />
              </ScrollReveal>
            ))}
          </div>
        </Container>
      </section>

      {/* SECTION D — PROBLEM AND SOLUTION */}
      <section
        id="overview"
        aria-labelledby="problem-solution-heading"
        className="border-b border-[var(--border-secondary)] py-16 sm:py-24"
      >
        <Container className="space-y-12">
          <ScrollReveal>
            <SectionHeading
              headingId="problem-solution-heading"
              eyebrow="Problem & Solution"
              title="SENSITIVE DATA SHOULD NOT TRAVEL UNPROTECTED."
              description="Everyday documents, support logs, spreadsheets, and prompts frequently carry personal identifiers that linger in tools and conversations long after sharing."
            />
          </ScrollReveal>

          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            {/* Problem Column */}
            <ScrollReveal className="lg:col-span-6" delayMs={60}>
              <div className="flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-6 sm:p-7">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
                    <span className="inline-flex items-center gap-2 font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--status-warning-text)]">
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                      <span>The Exposure Risk</span>
                    </span>
                    <Badge tone="warning">Unmasked Input</Badge>
                  </div>

                  <p className="nv-text-body">
                    Raw text and exported spreadsheets often contain mixed personal identifiers that
                    should not be shared verbatim outside trusted boundaries:
                  </p>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SENSITIVE_ENTITY_TYPES.map((entity) => (
                      <div
                        key={entity.id}
                        className="rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface)] px-3.5 py-2.5"
                      >
                        <p className="nv-text-label">{entity.label}</p>
                        <code className="nv-text-mono mt-0.5 block text-[0.75rem] text-[var(--status-warning-text)]">
                          {entity.sampleFormat}
                        </code>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="nv-text-meta mt-5 border-t border-[var(--divider-subtle)] pt-4">
                  Manual find-and-replace misses variations, breaks spreadsheet structure, and lacks
                  consistent placeholders.
                </p>
              </div>
            </ScrollReveal>

            {/* Solution Column */}
            <ScrollReveal className="lg:col-span-6" delayMs={140}>
              <div className="flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-6 shadow-[var(--shadow-elevated)] sm:p-7">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--divider-subtle)] pb-4">
                    <span className="inline-flex items-center gap-2 font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
                      <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
                      <span>The NULVYRA Solution Concept</span>
                    </span>
                    <Badge tone="accent">Local First</Badge>
                  </div>

                  <h3 className="nv-text-section">
                    Structured Detection &amp; Controlled Sanitization Before Sharing
                  </h3>

                  <p className="nv-text-body">
                    NULVYRA is designed to inspect raw text, TXT files, and CSV tables directly inside
                    your browser, highlight candidate entities, and let you choose the right
                    sanitization mode before exporting.
                  </p>

                  <div className="space-y-2.5">
                    <div className="nv-surface-subtle flex items-center justify-between gap-3 px-4 py-3">
                      <span className="nv-text-label">Remove identifiers completely</span>
                      <code className="font-mono text-xs text-[var(--status-success-text)]">
                        [REDACTED]
                      </code>
                    </div>
                    <div className="nv-surface-subtle flex items-center justify-between gap-3 px-4 py-3">
                      <span className="nv-text-label">Preserve minimal context</span>
                      <code className="font-mono text-xs text-[var(--status-success-text)]">
                        d***@example.test
                      </code>
                    </div>
                    <div className="nv-surface-subtle flex items-center justify-between gap-3 px-4 py-3">
                      <span className="nv-text-label">Keep entity consistency</span>
                      <code className="font-mono text-xs text-[var(--status-success-text)]">
                        EMAIL_01
                      </code>
                    </div>
                  </div>
                </div>

                <p className="nv-text-meta mt-5 border-t border-[var(--divider-subtle)] pt-4">
                  Designed for transparent human review prior to sharing—without claiming automated
                  100% perfection.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </Container>
      </section>

      {/* SECTION E — FEATURE SHOWCASE (VARIED BENTO GRID) */}
      <section
        id="features"
        aria-labelledby="features-heading"
        className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] py-16 sm:py-24"
      >
        <Container className="space-y-12">
          <ScrollReveal>
            <SectionHeading
              headingId="features-heading"
              eyebrow="Feature Architecture"
              title="Purpose-Built Capabilities for Sanitization Workflows"
              description="Six specialized modules working together locally in your browser without external server calls."
            />
          </ScrollReveal>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Feature 01 — Wide */}
            <ScrollReveal className="lg:col-span-7" delayMs={40}>
              <FeaturePresentation
                indexLabel="Feature 01"
                subtitle="PII Detection"
                title="KNOW WHAT'S SENSITIVE."
                description="Rule-based classification across email addresses, phone numbers, IPv4 addresses, Indian PAN, Aadhaar-format identifiers, and card candidates with Luhn validation."
                icon={<ScanSearch className="h-5 w-5" />}
                className="h-full"
                visual={
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                      <span>TARGET CATEGORIES</span>
                      <span className="text-[var(--copper-bright)]">6 DETECTORS</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {['EMAIL', 'PHONE', 'IPv4', 'PAN', 'AADHAAR', 'CARD + LUHN'].map((pill) => (
                        <span
                          key={pill}
                          className="rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 py-1 font-mono text-[0.7rem] text-[var(--text-primary)]"
                        >
                          {pill}
                        </span>
                      ))}
                    </div>
                  </div>
                }
              />
            </ScrollReveal>

            {/* Feature 02 — Compact */}
            <ScrollReveal className="lg:col-span-5" delayMs={100}>
              <FeaturePresentation
                indexLabel="Feature 02"
                subtitle="Full Mask"
                title="REMOVE WHAT MATTERS."
                description="Strip sensitive tokens completely with explicit [REDACTED] markers when zero original characters should remain visible."
                icon={<EyeOff className="h-5 w-5" />}
                className="h-full"
                visual={
                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                      <span>Input</span>
                      <span className="truncate">demo@example.test</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[var(--divider-subtle)] pt-2">
                      <span className="text-[var(--copper-bright)]">Output</span>
                      <span className="rounded bg-[var(--status-success-bg)] px-2 py-0.5 text-[var(--status-success-text)]">
                        [REDACTED]
                      </span>
                    </div>
                  </div>
                }
              />
            </ScrollReveal>

            {/* Feature 03 — Third */}
            <ScrollReveal className="lg:col-span-4" delayMs={60}>
              <FeaturePresentation
                indexLabel="Feature 03"
                subtitle="Partial Mask"
                title="KEEP ONLY WHAT'S NEEDED."
                description="Apply category-aware masking rules that hide sensitive digits or local names while preserving domain or trailing structure."
                icon={<Shield className="h-5 w-5" />}
                className="h-full"
                visual={
                  <div className="space-y-1.5 font-mono text-xs">
                    <div className="text-[var(--text-secondary)]">demo@example.test</div>
                    <div className="text-[var(--status-success-text)]">→ d***@example.test</div>
                  </div>
                }
              />
            </ScrollReveal>

            {/* Feature 04 — Third */}
            <ScrollReveal className="lg:col-span-4" delayMs={120}>
              <FeaturePresentation
                indexLabel="Feature 04"
                subtitle="Consistent Pseudonymization"
                title="CONSISTENT IDENTITY MAPPING."
                description="Map repeated occurrences of the same entity to deterministic placeholders within an operation so relationships stay readable."
                icon={<Fingerprint className="h-5 w-5" />}
                className="h-full"
                visual={
                  <div className="space-y-1.5 font-mono text-xs">
                    <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                      <span>Occurrence 1 &amp; 2</span>
                      <span className="text-[var(--copper-bright)]">Linked</span>
                    </div>
                    <div className="text-[var(--status-success-text)]">
                      EMAIL_01 ↔ EMAIL_01
                    </div>
                  </div>
                }
              />
            </ScrollReveal>

            {/* Feature 05 — Third */}
            <ScrollReveal className="lg:col-span-4" delayMs={180}>
              <FeaturePresentation
                indexLabel="Feature 05"
                subtitle="Document Sanitization"
                title="DOCUMENTS, SAFELY PROCESSED."
                description="Local browser upload and sanitized export for plain-text TXT documents and structured CSV tables without breaking quotes or rows."
                icon={<FileSpreadsheet className="h-5 w-5" />}
                className="h-full"
                visual={
                  <div className="grid grid-cols-2 gap-2 font-mono text-[0.7rem]">
                    <div className="rounded border border-[var(--border-secondary)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[var(--text-primary)]">
                      .TXT UTF-8
                    </div>
                    <div className="rounded border border-[var(--border-secondary)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[var(--text-primary)]">
                      .CSV Cell-Safe
                    </div>
                  </div>
                }
              />
            </ScrollReveal>

            {/* Feature 06 — Full-width Horizontal */}
            <ScrollReveal className="lg:col-span-12" delayMs={80}>
              <FeaturePresentation
                indexLabel="Feature 06"
                subtitle="Live Comparison"
                title="SEE EVERY CHANGE."
                description="Inspect original and sanitized output side by side with category highlights and real entity counts before downloading sanitized files."
                icon={<Columns2 className="h-5 w-5" />}
                horizontal
                visual={
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded border border-[var(--border-secondary)] bg-[var(--bg-surface)] p-3 font-mono text-xs">
                      <div className="text-[0.65rem] uppercase tracking-wider text-[var(--text-secondary)]">
                        Original Pane
                      </div>
                      <div className="mt-1.5 text-[var(--status-warning-text)]">
                        Contact: demo@example.test
                      </div>
                    </div>
                    <div className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 font-mono text-xs">
                      <div className="text-[0.65rem] uppercase tracking-wider text-[var(--copper-bright)]">
                        Sanitized Pane
                      </div>
                      <div className="mt-1.5 text-[var(--status-success-text)]">
                        Contact: [REDACTED]
                      </div>
                    </div>
                  </div>
                }
              />
            </ScrollReveal>
          </div>
        </Container>
      </section>

      {/* SECTION F — HOW IT WORKS */}
      <section
        id="how-it-works"
        aria-labelledby="how-it-works-heading"
        className="border-b border-[var(--border-secondary)] py-16 sm:py-24"
      >
        <Container className="space-y-12">
          <ScrollReveal>
            <SectionHeading
              headingId="how-it-works-heading"
              eyebrow="Workflow"
              title="Three Steps From Raw Input to Reviewed Output"
              description="Designed so you control every detection category and redaction mode before downloading or sharing sanitized data."
            />
          </ScrollReveal>

          <div ref={workflowRef} className="relative">
            {/* Desktop Horizontal Connector Track */}
            <div
              className="pointer-events-none absolute top-[22px] right-[16%] left-[22px] hidden h-[2px] bg-[var(--border-secondary)] lg:block"
              aria-hidden="true"
            >
              <div
                className={cn(
                  'h-full origin-left bg-gradient-to-r from-[var(--copper-bright)] via-[var(--copper-primary)] to-[var(--copper-dark)] transition-transform duration-700 ease-[var(--ease-standard)]',
                  workflowActive ? 'scale-x-100' : 'scale-x-0',
                )}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              {WORKFLOW_STEPS.map((step, index) => (
                <ScrollReveal key={step.step} delayMs={index * 110}>
                  <WorkflowStep
                    step={step.step}
                    title={step.title}
                    description={step.description}
                    active={workflowActive}
                    className="h-full"
                  />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* SECTION G — REDACTION MODE SHOWCASE */}
      <section
        id="modes"
        aria-labelledby="modes-heading"
        className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] py-16 sm:py-24"
      >
        <Container className="space-y-10">
          <ScrollReveal>
            <SectionHeading
              headingId="modes-heading"
              eyebrow="Sanitization Modes"
              title="Three Distinct Redaction Strategies"
              description="Switch between illustrative modes below to compare how NULVYRA handles full removal, partial masking, and repeated-entity pseudonymization."
            />
          </ScrollReveal>

          <ScrollReveal delayMs={80}>
            <RedactionModeSelector />
          </ScrollReveal>
        </Container>
      </section>

      {/* SECTION H — INTERACTIVE PRODUCT PREVIEW */}
      <section
        id="preview"
        aria-labelledby="preview-heading"
        className="border-b border-[var(--border-secondary)] py-16 sm:py-24"
      >
        <Container className="space-y-10">
          <ScrollReveal>
            <SectionHeading
              headingId="preview-heading"
              eyebrow="Interactive Preview"
              title="Explore the Planned Sanitization Workbench"
              description="Inspect deterministic synthetic examples across raw text, CSV exports, and incident notes. Live parsing and scanning will be implemented in later stages."
            />
          </ScrollReveal>

          <ScrollReveal delayMs={80}>
            <WorkspacePreviewShowcase />
          </ScrollReveal>
        </Container>
      </section>

      {/* SECTION I — PRIVACY-FIRST ARCHITECTURE */}
      <section
        id="privacy"
        aria-labelledby="privacy-heading"
        className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] py-16 sm:py-24"
      >
        <Container>
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <ScrollReveal className="space-y-6 lg:col-span-6">
              <SectionHeading
                headingId="privacy-heading"
                eyebrow="Privacy-First Architecture"
                title="YOUR DATA DESERVES A SAFER WORKFLOW."
                description="NULVYRA is engineered so sensitive text remains inside your browser session rather than traveling to remote processing APIs."
              />

              <ul className="space-y-3">
                {[
                  'Client-side processing design with isolated frontend engine boundaries.',
                  'No unnecessary remote data processing, backend endpoints, or tracking scripts.',
                  'No external AI API processing of pasted text or uploaded files.',
                  'Explicit user review of sanitized output prior to file download.',
                  'Minimal data retention — raw input text is not stored automatically.',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-[var(--status-success-text)]"
                      aria-hidden="true"
                    />
                    <span className="nv-text-body">{point}</span>
                  </li>
                ))}
              </ul>

              <p className="nv-text-meta border-l-2 border-[var(--border-primary)] pl-4">
                Privacy Architecture: NULVYRA executes PII detection, masking, document parsing, and
                export generation entirely inside local browser memory — with zero backend uploads,
                zero tracking telemetry, and no external AI APIs.
              </p>
            </ScrollReveal>

            <ScrollReveal className="lg:col-span-6" delayMs={100}>
              <HeroPrivacyVisual />
            </ScrollReveal>
          </div>
        </Container>
      </section>

      {/* SECTION J — FINAL CTA */}
      <section aria-labelledby="final-cta-heading" className="py-16 sm:py-24">
        <Container>
          <ScrollReveal>
            <div className="nv-surface-elevated relative overflow-hidden border-[var(--border-strong)] p-8 sm:p-12">
              <div
                className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--copper-bright)] to-transparent"
                aria-hidden="true"
              />

              <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-3">
                  <span className="font-mono text-[var(--text-meta-size)] font-medium uppercase tracking-[0.16em] text-[var(--copper-bright)]">
                    {BRAND.name} · {BRAND.tagline}
                  </span>
                  <h2 id="final-cta-heading" className="nv-text-page">
                    READY TO TAKE CONTROL OF YOUR DATA?
                  </h2>
                  <p className="nv-text-body-lg">
                    Bring your sensitive content into a privacy-first sanitization workflow.
                  </p>
                </div>

                <LinkButton to={ROUTES.dashboard} size="lg" className="shrink-0">
                  <span>OPEN NULVYRA WORKSPACE</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </LinkButton>
              </div>
            </div>
          </ScrollReveal>
        </Container>
      </section>
    </div>
  );
}
