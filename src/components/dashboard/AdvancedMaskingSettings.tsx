import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, RotateCcw, Sliders, Tag, X } from 'lucide-react';
import type { DetectionEntityType } from '../../features/detection/types/detection.ts';
import { validateFullMaskToken } from '../../features/sanitization/modes/fullMaskEngine.ts';
import { applyPartialMask } from '../../features/sanitization/modes/partialMaskEngine.ts';
import { validatePartialPolicy } from '../../features/sanitization/policies/maskingPolicyRegistry.ts';
import type {
  CustomTermRule,
  EntityPartialPolicy,
  PartialMaskPolicyMap,
  SanitizationMode,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

export interface AdvancedMaskingSettingsProps {
  mode: SanitizationMode;
  fullMaskToken: string;
  onChangeFullMaskToken: (token: string) => void;
  partialPolicies: PartialMaskPolicyMap;
  onUpdatePartialPolicy: (
    entityType: DetectionEntityType | 'manual',
    patch: Partial<EntityPartialPolicy>,
  ) => void;
  onResetPolicies: () => void;
  customTerms: ReadonlyArray<CustomTermRule>;
  onAddCustomTerm: (term: string, caseSensitive: boolean, wholeWord: boolean) => void;
  onRemoveCustomTerm: (id: string) => void;
  hideCustomTerms?: boolean;
}

const SAMPLE_PREVIEW_INPUTS: Partial<Record<DetectionEntityType, string>> = {
  email: 'demo@example.test',
  phone: '9876543210',
  ip: '192.168.1.25',
  pan: 'ABCDE1234F',
  aadhaar: '1234 5678 9012',
  credit_card: '1234-5678-9012-3456',
  upi_id: 'demo.user@okaxis',
  pin_code: '411045',
};

const ADJUSTABLE_CATEGORIES: ReadonlyArray<{
  id: DetectionEntityType;
  label: string;
}> = [
  { id: 'email', label: 'Email' },
  { id: 'phone', label: 'Phone' },
  { id: 'aadhaar', label: 'Aadhaar' },
  { id: 'credit_card', label: 'Credit Card' },
  { id: 'pan', label: 'PAN' },
  { id: 'ip', label: 'IP Address' },
  { id: 'upi_id', label: 'UPI ID' },
  { id: 'pin_code', label: 'PIN Code' },
];

export function AdvancedMaskingSettings({
  mode,
  fullMaskToken,
  onChangeFullMaskToken,
  partialPolicies,
  onUpdatePartialPolicy,
  onResetPolicies,
  customTerms,
  onAddCustomTerm,
  onRemoveCustomTerm,
  hideCustomTerms = false,
}: AdvancedMaskingSettingsProps) {
  const [expanded, setExpanded] = useState(false);
  const [termInput, setTermInput] = useState('');
  const [termCaseSensitive, setTermCaseSensitive] = useState(true);
  const [termWholeWord, setTermWholeWord] = useState(false);
  const [selectedPolicyTab, setSelectedPolicyTab] = useState<DetectionEntityType>('email');

  const tokenValidation = validateFullMaskToken(fullMaskToken);
  const activePolicy = partialPolicies[selectedPolicyTab];
  const policyValidation = validatePartialPolicy(activePolicy);

  let previewOutput = '';
  if (policyValidation.valid) {
    try {
      previewOutput = applyPartialMask(
        selectedPolicyTab,
        SAMPLE_PREVIEW_INPUTS[selectedPolicyTab] ?? 'SAMPLE1234',
        activePolicy,
        tokenValidation.valid ? tokenValidation.token : '[REDACTED]',
      );
    } catch {
      previewOutput = '[Invalid Policy]';
    }
  }

  const handleAddTerm = () => {
    if (termInput.trim().length === 0) {
      return;
    }
    onAddCustomTerm(termInput, termCaseSensitive, termWholeWord);
    setTermInput('');
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Sliders className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
          <span className="nv-text-label">Manual Terms &amp; Advanced Masking Settings</span>
          {customTerms.length > 0 ? (
            <Badge tone="accent">{customTerms.length} Custom Term(s)</Badge>
          ) : (
            <Badge tone="neutral">Optional</Badge>
          )}
        </div>

        <Button
          variant="outline"
          size="sm"
          aria-expanded={expanded}
          aria-controls="advanced-masking-settings-panel"
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{expanded ? 'Hide Advanced Settings' : 'Configure Policies & Terms'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </Button>
      </div>

      {expanded ? (
        <div
          id="advanced-masking-settings-panel"
          className="nv-swap-enter grid gap-6 border-t border-[var(--divider-subtle)] pt-4 lg:grid-cols-12"
        >
          {!hideCustomTerms ? (
            <div className="space-y-4 lg:col-span-5">
            <div className="space-y-1">
              <h4 className="nv-text-label flex items-center gap-2">
                <Tag className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
                <span>Custom Sensitive Terms (In-Memory)</span>
              </h4>
              <p className="nv-text-meta">
                Add literal terms to redact alongside detected PII. Exact case-sensitive match is
                default; no unrestricted regex patterns are executed.
              </p>
            </div>

            <div className="flex gap-2">
              <label htmlFor="custom-term-input" className="sr-only">
                Custom sensitive term
              </label>
              <input
                id="custom-term-input"
                type="text"
                value={termInput}
                onChange={(event) => setTermInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    handleAddTerm();
                  }
                }}
                placeholder="Enter exact sensitive phrase..."
                className="min-h-9 flex-1 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[var(--text-label-size)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <Button
                variant="secondary"
                size="sm"
                disabled={termInput.trim().length === 0}
                onClick={handleAddTerm}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add</span>
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={termCaseSensitive}
                onClick={() => setTermCaseSensitive((prev) => !prev)}
                className={cn(
                  'min-h-8 cursor-pointer rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono text-[0.6875rem]',
                  termCaseSensitive
                    ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
                )}
              >
                Case-Sensitive: {termCaseSensitive ? 'On' : 'Off'}
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={termWholeWord}
                onClick={() => setTermWholeWord((prev) => !prev)}
                className={cn(
                  'min-h-8 cursor-pointer rounded-[var(--radius-sm)] border px-2.5 py-1 font-mono text-[0.6875rem]',
                  termWholeWord
                    ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]',
                )}
              >
                Whole-Word: {termWholeWord ? 'On' : 'Off'}
              </button>
            </div>

            {customTerms.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {customTerms.map((rule) => (
                  <li
                    key={rule.id}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 font-mono text-xs text-[var(--text-primary)]"
                  >
                    <span>{rule.term}</span>
                    <span className="text-[0.625rem] text-[var(--text-secondary)]">
                      {rule.caseSensitive ? 'Exact' : 'i'}
                      {rule.wholeWord ? '·Word' : ''}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove custom term ${rule.term}`}
                      onClick={() => onRemoveCustomTerm(rule.id)}
                      className="cursor-pointer rounded p-0.5 text-[var(--text-secondary)] hover:text-[var(--status-danger-text)]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            </div>
          ) : null}

          {/* Right: Full Mask Token & Entity Partial Policies */}
          <div
            className={cn(
              'space-y-4',
              hideCustomTerms
                ? 'lg:col-span-12'
                : 'border-t border-[var(--divider-subtle)] pt-4 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="nv-text-label">
                Masking Policy Safeguards ({mode === 'full_mask' ? 'Full Mask' : 'Partial Mask'})
              </h4>
              <Button variant="ghost" size="sm" onClick={onResetPolicies}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Safe Defaults</span>
              </Button>
            </div>

            {/* Full Mask Token */}
            <div className="nv-surface-subtle space-y-2 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="full-mask-token-input" className="nv-text-label">
                  Full Mask Replacement Label
                </label>
                <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                  Default: [REDACTED]
                </span>
              </div>
              <input
                id="full-mask-token-input"
                type="text"
                value={fullMaskToken}
                onChange={(event) => onChangeFullMaskToken(event.target.value)}
                className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-1 font-mono text-xs text-[var(--text-primary)]"
              />
              {!tokenValidation.valid ? (
                <p className="font-mono text-xs text-[var(--status-danger-text)]">
                  {tokenValidation.error}
                </p>
              ) : null}
            </div>

            {/* Category Partial Policy Editor */}
            <div className="nv-surface-subtle space-y-3 p-3.5">
              <div className="flex flex-wrap gap-1.5">
                {ADJUSTABLE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedPolicyTab(cat.id)}
                    className={cn(
                      'min-h-8 cursor-pointer rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-medium',
                      selectedPolicyTab === cat.id
                        ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                        : 'border-[var(--border-secondary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                    )}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <p className="nv-text-meta">{activePolicy.description}</p>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="policy-mask-char" className="nv-text-meta block pb-1">
                    Mask Symbol
                  </label>
                  <select
                    id="policy-mask-char"
                    value={activePolicy.maskChar}
                    onChange={(event) =>
                      onUpdatePartialPolicy(selectedPolicyTab, {
                        maskChar: event.target.value === 'X' ? 'X' : '*',
                      })
                    }
                    className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="*">* (Asterisk)</option>
                    <option value="X">X (Redaction X)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="policy-suffix-count" className="nv-text-meta block pb-1">
                    Visible Suffix Chars
                  </label>
                  <input
                    id="policy-suffix-count"
                    type="number"
                    min={0}
                    max={4}
                    value={activePolicy.visibleSuffix}
                    onChange={(event) =>
                      onUpdatePartialPolicy(selectedPolicyTab, {
                        visibleSuffix: Number(event.target.value),
                      })
                    }
                    className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div className="flex flex-col justify-end gap-1.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(activePolicy.useFullMaskOverride)}
                    onClick={() =>
                      onUpdatePartialPolicy(selectedPolicyTab, {
                        useFullMaskOverride: !activePolicy.useFullMaskOverride,
                      })
                    }
                    className={cn(
                      'min-h-9 cursor-pointer rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium',
                      activePolicy.useFullMaskOverride
                        ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                        : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                    )}
                  >
                    Full Mask Override: {activePolicy.useFullMaskOverride ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {(selectedPolicyTab === 'email' || selectedPolicyTab === 'upi_id') ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="nv-text-meta">
                    Preserving domain/provider names can reveal organization or bank affiliation.
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(activePolicy.hideDomain)}
                    onClick={() =>
                      onUpdatePartialPolicy(selectedPolicyTab, {
                        hideDomain: !activePolicy.hideDomain,
                      })
                    }
                    className={cn(
                      'min-h-8 cursor-pointer rounded-[var(--radius-sm)] border px-2.5 font-mono text-xs',
                      activePolicy.hideDomain
                        ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                        : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                    )}
                  >
                    Hide Domain/Provider: {activePolicy.hideDomain ? 'Strict' : 'Visible Hint'}
                  </button>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--divider-subtle)] pt-2.5 font-mono text-xs">
                <span className="text-[var(--text-secondary)]">
                  Sample: {SAMPLE_PREVIEW_INPUTS[selectedPolicyTab] ?? 'SAMPLE1234'}
                </span>
                {policyValidation.valid ? (
                  <span className="text-[var(--status-success-text)]">→ {previewOutput}</span>
                ) : (
                  <span className="text-[var(--status-danger-text)]">{policyValidation.error}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
