import { useEffect, useRef, useState } from 'react';
import { X, ShieldAlert, Eye, EyeOff, CheckSquare, Square } from 'lucide-react';
import {
  getValidationBadgeTone,
  SANITIZATION_MODE_LABELS,
} from '../../lib/sanitizationLabels.ts';
import { trapKeyboardFocusInContainer } from '../../utils/focusTrap.ts';
import type { DetectedEntity } from '../../features/detection/types/detection.ts';
import { applyFullMask, validateFullMaskToken } from '../../features/sanitization/modes/fullMaskEngine.ts';
import { applyPartialMask } from '../../features/sanitization/modes/partialMaskEngine.ts';
import { PSEUDONYM_NAMESPACES } from '../../features/sanitization/placeholders/placeholderRegistry.ts';
import {
  getEntitySelectionState,
  type SelectionBuckets,
} from '../../features/sanitization/selection/entitySelectionManager.ts';
import type {
  PartialMaskPolicyMap,
  SanitizationMode,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';

export interface EntityDetailsDrawerProps {
  entity: DetectedEntity | null;
  selectedMode: SanitizationMode;
  fullMaskToken: string;
  partialPolicies: PartialMaskPolicyMap;
  selectionBuckets: SelectionBuckets;
  onToggleSelection: (entity: DetectedEntity) => void;
  onClose: () => void;
}

export function EntityDetailsDrawer({
  entity,
  selectedMode,
  fullMaskToken,
  partialPolicies,
  selectionBuckets,
  onToggleSelection,
  onClose,
}: EntityDetailsDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const [revealedEntityId, setRevealedEntityId] = useState<string | null>(null);

  const revealRaw = entity !== null && revealedEntityId === entity.id;

  useEffect(() => {
    if (!entity) {
      return;
    }

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      trapKeyboardFocusInContainer(dialogRef.current, event);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [entity, onClose]);

  if (!entity) {
    return null;
  }

  const selectionState = getEntitySelectionState(entity, selectionBuckets);
  const isSelected = selectionState === 'selected';

  const validatedToken = validateFullMaskToken(fullMaskToken).token;
  const fullMaskPreview = applyFullMask(validatedToken);

  let partialMaskPreview: string;
  try {
    partialMaskPreview = applyPartialMask(
      entity.entityType,
      entity.matchedValue,
      partialPolicies[entity.entityType],
      validatedToken,
    );
  } catch {
    partialMaskPreview = '[Invalid Policy]';
  }

  const pseudoPreview = `${PSEUDONYM_NAMESPACES[entity.entityType]}_XX`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="nv-page-fade fixed inset-0 bg-[var(--bg-overlay)]"
        onClick={onClose}
      />

      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="entity-drawer-title"
        className="nv-drawer-enter relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border-primary)] bg-[var(--bg-surface)] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={entity.detectorSource === 'advanced' ? 'warning' : 'accent'}>
                {entity.detectorSource === 'advanced' ? 'Advanced Detector' : 'Essential Detector'}
              </Badge>
              <span className="font-mono text-xs text-[var(--text-secondary)]">
                {entity.id}
              </span>
            </div>
            <h2 id="entity-drawer-title" className="nv-text-section">
              {entity.entityLabel} Details
            </h2>
          </div>

          <Button
            ref={closeButtonRef}
            variant="outline"
            size="sm"
            aria-label="Close entity inspection drawer"
            onClick={onClose}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6">
          {/* Selective Inclusion Control */}
          <div className="nv-surface-subtle flex items-center justify-between gap-3 p-4">
            <div>
              <p className="nv-text-label">Sanitization Inclusion</p>
              <p className="nv-text-meta">
                Current state:{' '}
                <strong className="text-[var(--copper-bright)]">{selectionState}</strong>
              </p>
            </div>
            <Button
              variant={isSelected ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => onToggleSelection(entity)}
            >
              {isSelected ? (
                <>
                  <CheckSquare className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
                  <span>Exclude Match</span>
                </>
              ) : (
                <>
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Include Match</span>
                </>
              )}
            </Button>
          </div>

          {entity.contextInformation ? (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] p-3.5">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--copper-bright)]"
                aria-hidden="true"
              />
              <p className="nv-text-meta">{entity.contextInformation}</p>
            </div>
          ) : null}

          <dl className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-subtle)] pb-2.5">
              <dt className="nv-text-meta">Entity Type</dt>
              <dd className="nv-text-label">{entity.entityLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-subtle)] pb-2.5">
              <dt className="nv-text-meta">UTF-16 Span Offsets</dt>
              <dd className="font-mono text-xs text-[var(--text-primary)]">
                [{entity.startIndex}..{entity.endIndex}] ({entity.length} chars)
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-subtle)] pb-2.5">
              <dt className="nv-text-meta">Line &amp; Column</dt>
              <dd className="font-mono text-xs text-[var(--text-primary)]">
                Line {entity.lineNumber}, Col {entity.columnStart}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-[var(--divider-subtle)] pb-2.5">
              <dt className="nv-text-meta">Duplicate Grouping</dt>
              <dd className="font-mono text-xs text-[var(--copper-bright)]">
                Occurrence {entity.occurrenceIndex} of {entity.occurrenceTotal}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="nv-text-meta">Validation Status</dt>
              <dd>
                <Badge tone={getValidationBadgeTone(entity.validationStatus)}>
                  {entity.validationStatus}
                </Badge>
              </dd>
            </div>
          </dl>

          {/* Replacement Preview Across All 3 Modes */}
          <div className="space-y-2.5">
            <h3 className="nv-text-label">Mode Transformation Preview</h3>
            <div className="space-y-2">
              {[
                { id: 'full_mask' as const, title: SANITIZATION_MODE_LABELS.full_mask, output: fullMaskPreview },
                { id: 'partial_mask' as const, title: SANITIZATION_MODE_LABELS.partial_mask, output: partialMaskPreview },
                { id: 'pseudonymize' as const, title: SANITIZATION_MODE_LABELS.pseudonymize, output: pseudoPreview },
              ].map((item) => {
                const active = item.id === selectedMode;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'rounded-[var(--radius-md)] border p-3',
                      active
                        ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)]'
                        : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="nv-text-label">{item.title}</span>
                      {active ? <Badge tone="accent">Active Mode</Badge> : null}
                    </div>
                    <code className="nv-text-mono mt-1 block text-[var(--status-success-text)]">
                      {item.output}
                    </code>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="nv-text-label">Safe Masked Display</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRevealedEntityId(revealRaw ? null : entity.id)}
              >
                {revealRaw ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide Raw</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
                    <span>Reveal Raw Match</span>
                  </>
                )}
              </Button>
            </div>

            <div className="nv-surface-subtle px-4 py-3 font-mono text-sm break-all text-[var(--text-primary)]">
              {revealRaw ? entity.matchedValue : entity.safeDisplayValue}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--divider-subtle)] bg-[var(--bg-surface-subtle)] px-6 py-4">
          <span className="nv-text-meta font-mono">Press Esc to close</span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close Drawer
          </Button>
        </div>
      </aside>
    </div>
  );
}
