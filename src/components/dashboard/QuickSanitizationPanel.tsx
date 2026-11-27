import { useNavigate } from 'react-router';
import {
  ArrowRight,
  FileText,
  FileSpreadsheet,
  Sparkles,
  Type,
  Lock,
} from 'lucide-react';
import { ROUTES } from '../../lib/constants.ts';
import { SYNTHETIC_MULTI_PII_SAMPLE } from '../../features/detection/engine/detectorRegistry.ts';
import { useDashboardUI } from '../../features/dashboard/useDashboardUI.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';
import { LinkButton } from '../ui/Button.tsx';

export function QuickSanitizationPanel() {
  const navigate = useNavigate();
  const {
    setEditorDraftText,
    editorDraftText,
    runDetectionScan,
    setWorkspaceInputTab,
    setPreferredDocTypeHint,
  } = useDashboardUI();

  const handleOpenTextWorkspace = () => {
    setWorkspaceInputTab('text');
    navigate(ROUTES.sanitize);
  };

  const handleOpenDocumentWorkspace = (docKind: 'txt' | 'csv') => {
    setPreferredDocTypeHint(docKind);
    setWorkspaceInputTab('document');
    navigate(ROUTES.sanitize);
  };

  const handleLoadAndOpenSample = () => {
    setWorkspaceInputTab('text');
    setEditorDraftText(SYNTHETIC_MULTI_PII_SAMPLE);
    void runDetectionScan(SYNTHETIC_MULTI_PII_SAMPLE);
    navigate(ROUTES.sanitize);
  };

  return (
    <Card
      variant="elevated"
      className="relative overflow-hidden border-[var(--border-strong)] p-6 sm:p-7"
    >
      <div
        className="pointer-events-none absolute top-0 right-0 left-0 h-[2px] bg-gradient-to-r from-[var(--copper-bright)] via-[var(--copper-primary)] to-transparent"
        aria-hidden="true"
      />

      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">Quick Sanitization</Badge>
              <Badge tone="success">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Local PII Engine Ready</span>
              </Badge>
            </div>
            <h3 className="nv-text-section">Start a Local Detection &amp; Document Scan</h3>
            <p className="nv-text-secondary max-w-2xl">
              Jump straight into raw text splitting, run the synthetic multi-PII lab, or upload local
              TXT and CSV files for detection, redaction, and safe export.
            </p>
          </div>

          <LinkButton to={ROUTES.sanitize} size="md" className="shrink-0">
            <span>Open Full Workspace</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </LinkButton>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={handleOpenTextWorkspace}
            className="nv-transition-interactive group flex min-h-24 cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 text-left hover:-translate-y-0.5 hover:border-[var(--copper-bright)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <div className="flex items-center justify-between gap-2">
              <Type className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <Badge tone="accent">Active</Badge>
            </div>
            <div className="mt-3">
              <p className="nv-text-label">Text Input &amp; Scan</p>
              <p className="nv-text-meta mt-0.5">
                {editorDraftText.length > 0
                  ? `${editorDraftText.length} chars in session draft`
                  : 'Open split editor'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLoadAndOpenSample}
            className="nv-transition-interactive group flex min-h-24 cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 text-left hover:-translate-y-0.5 hover:border-[var(--copper-bright)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <div className="flex items-center justify-between gap-2">
              <Sparkles className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <Badge tone="accent">Synthetic Lab</Badge>
            </div>
            <div className="mt-3">
              <p className="nv-text-label">Scan Sample Text</p>
              <p className="nv-text-meta mt-0.5">Runs local engine on synthetic fixture</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleOpenDocumentWorkspace('txt')}
            className="nv-transition-interactive group flex min-h-24 cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 text-left hover:-translate-y-0.5 hover:border-[var(--copper-bright)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <div className="flex items-center justify-between gap-2">
              <FileText className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <Badge tone="accent">Active</Badge>
            </div>
            <div className="mt-3">
              <p className="nv-text-label">TXT Upload</p>
              <p className="nv-text-meta mt-0.5">Encoding, scan &amp; download</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleOpenDocumentWorkspace('csv')}
            className="nv-transition-interactive group flex min-h-24 cursor-pointer flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 text-left hover:-translate-y-0.5 hover:border-[var(--copper-bright)] hover:bg-[var(--bg-surface-subtle)]"
          >
            <div className="flex items-center justify-between gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
              <Badge tone="accent">Active</Badge>
            </div>
            <div className="mt-3">
              <p className="nv-text-label">CSV Upload</p>
              <p className="nv-text-meta mt-0.5">Column &amp; cell sanitizer</p>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--divider-subtle)] pt-4">
          <p className="nv-text-meta">
            Detection and Full Mask / Partial Mask / Pseudonymization transformations run locally
            inside browser memory.
          </p>
          <Button variant="ghost" size="sm" onClick={handleLoadAndOpenSample}>
            <span>Run Synthetic Sample Scan</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
