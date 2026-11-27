import { useState } from 'react';
import { Lock, Shield, FileCode2 } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Badge } from '../ui/Badge';

type PresetId = 'support' | 'csv' | 'incident';
type PreviewModeId = 'full_mask' | 'partial_mask' | 'pseudonymize';

interface DeterministicPreset {
  id: PresetId;
  label: string;
  formatLabel: string;
  original: string;
  outputs: Record<PreviewModeId, string>;
  entityCounts: ReadonlyArray<{ category: string; count: number }>;
}

const DEFAULT_PREVIEW_PRESET: DeterministicPreset = {
  id: 'support',
  label: 'Support Escalation',
  formatLabel: 'Raw Text',
  original:
    'Requester: demo@example.test\nCallback: +91 00000 00000\nTax Ref: ABCDE0000F\nNote: Follow up with demo@example.test today.',
  outputs: {
    full_mask:
      'Requester: [REDACTED]\nCallback: [REDACTED]\nTax Ref: [REDACTED]\nNote: Follow up with [REDACTED] today.',
    partial_mask:
      'Requester: d***@example.test\nCallback: +91 ***** 00000\nTax Ref: AB*****00F\nNote: Follow up with d***@example.test today.',
    pseudonymize:
      'Requester: EMAIL_01\nCallback: PHONE_01\nTax Ref: PAN_01\nNote: Follow up with EMAIL_01 today.',
  },
  entityCounts: [
    { category: 'Email', count: 2 },
    { category: 'Phone', count: 1 },
    { category: 'PAN', count: 1 },
  ],
};

const PRESETS: ReadonlyArray<DeterministicPreset> = [
  DEFAULT_PREVIEW_PRESET,
  {
    id: 'csv',
    label: 'Onboarding Export',
    formatLabel: 'CSV Sample',
    original:
      'name,email,aadhaar_ref,card_candidate\n"A. Demo",demo@example.test,0000 0000 0000,0000-0000-0000-0000',
    outputs: {
      full_mask:
        'name,email,aadhaar_ref,card_candidate\n"A. Demo",[REDACTED],[REDACTED],[REDACTED]',
      partial_mask:
        'name,email,aadhaar_ref,card_candidate\n"A. Demo",d***@example.test,XXXX XXXX 0000,XXXX-XXXX-XXXX-0000',
      pseudonymize:
        'name,email,aadhaar_ref,card_candidate\n"A. Demo",EMAIL_01,AADHAAR_01,CARD_01',
    },
    entityCounts: [
      { category: 'Email', count: 1 },
      { category: 'Aadhaar-Format', count: 1 },
      { category: 'Card Candidate', count: 1 },
    ],
  },
  {
    id: 'incident',
    label: 'Incident Note',
    formatLabel: 'TXT Sample',
    original:
      'Source IP: 192.0.2.44\nOperator: ops@example.test\nBackup Contact: 00000 00000',
    outputs: {
      full_mask:
        'Source IP: [REDACTED]\nOperator: [REDACTED]\nBackup Contact: [REDACTED]',
      partial_mask:
        'Source IP: 192.0.X.XX\nOperator: o***@example.test\nBackup Contact: ***** 00000',
      pseudonymize:
        'Source IP: IP_01\nOperator: EMAIL_01\nBackup Contact: PHONE_01',
    },
    entityCounts: [
      { category: 'IPv4', count: 1 },
      { category: 'Email', count: 1 },
      { category: 'Phone', count: 1 },
    ],
  },
];

const MODE_LABELS: ReadonlyArray<{ id: PreviewModeId; label: string }> = [
  { id: 'full_mask', label: 'Full Mask' },
  { id: 'partial_mask', label: 'Partial Mask' },
  { id: 'pseudonymize', label: 'Pseudonymization' },
];

/**
 * Interactive UI preview using deterministic synthetic presets only.
 * Clearly labeled as a non-scanning Stage 3 interface preview.
 */
export function WorkspacePreviewShowcase() {
  const [presetId, setPresetId] = useState<PresetId>('support');
  const [modeId, setModeId] = useState<PreviewModeId>('full_mask');

  const activePreset = PRESETS.find((p) => p.id === presetId) ?? DEFAULT_PREVIEW_PRESET;
  const sanitizedOutput = activePreset.outputs[modeId];

  return (
    <div className="nv-surface-elevated overflow-hidden border-[var(--border-primary)]">
      {/* Top Workbench Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <FileCode2 className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <span className="nv-text-label">Workspace Concept Preview</span>
          <Badge tone="neutral">Deterministic Synthetic Presets</Badge>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2.5 py-1 font-mono text-[var(--text-meta-size)] text-[var(--status-success-text)]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Local Design · Sample Only</span>
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col gap-4 border-b border-[var(--divider-subtle)] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
            Sample Preset:
          </span>
          {PRESETS.map((preset) => {
            const active = preset.id === presetId;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPresetId(preset.id)}
                className={cn(
                  'nv-transition-interactive min-h-9 cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 text-[var(--text-label-size)] font-medium',
                  active
                    ? 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
            Mode:
          </span>
          {MODE_LABELS.map((mode) => {
            const active = mode.id === modeId;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setModeId(mode.id)}
                className={cn(
                  'nv-transition-interactive min-h-9 cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 text-[var(--text-label-size)] font-medium',
                  active
                    ? 'border-[var(--copper-bright)] bg-[var(--copper-bright)] font-semibold text-[var(--text-inverse)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
                )}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Side-by-Side Sample Panels */}
      <div className="grid gap-4 p-5 lg:grid-cols-2">
        <div className="nv-surface-subtle flex flex-col justify-between p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--divider-subtle)] pb-2.5">
            <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--text-secondary)]">
              Original Sample ({activePreset.formatLabel})
            </span>
            <Badge tone="neutral">Synthetic Input</Badge>
          </div>
          <pre
            key={`orig-${activePreset.id}`}
            className="nv-swap-enter min-h-28 overflow-x-auto font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap text-[var(--text-primary)]"
          >
            {activePreset.original}
          </pre>
        </div>

        <div className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[var(--divider-subtle)] pb-2.5">
            <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-wider text-[var(--copper-bright)]">
              Illustrative Sanitized Output
            </span>
            <Badge tone="accent">
              {MODE_LABELS.find((m) => m.id === modeId)?.label}
            </Badge>
          </div>
          <pre
            key={`out-${activePreset.id}-${modeId}`}
            className="nv-output-reveal min-h-28 overflow-x-auto font-mono text-[0.8125rem] leading-relaxed whitespace-pre-wrap text-[var(--status-success-text)]"
          >
            {sanitizedOutput}
          </pre>
        </div>
      </div>

      {/* Entity Category Indicators */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[var(--text-meta-size)] text-[var(--text-secondary)]">
            <Shield className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
            <span>Sample Preset Entities:</span>
          </span>
          {activePreset.entityCounts.map((item) => (
            <span
              key={item.category}
              className="rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2.5 py-0.5 font-mono text-[var(--text-meta-size)] text-[var(--text-primary)]"
            >
              {item.category}: <span className="text-[var(--copper-bright)]">{item.count}</span>
            </span>
          ))}
        </div>

        <span className="nv-text-meta font-mono">
          Live detection &amp; sanitization active inside Workspace
        </span>
      </div>
    </div>
  );
}
