import type { KeyboardEvent } from 'react';
import { PLANNED_REDACTION_MODES } from '../../lib/constants.ts';
import { SANITIZATION_PRESETS } from '../../features/sanitization/engine/sanitizationEngine.ts';
import type {
  SanitizationMode,
  SanitizationPresetId,
} from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';

export interface WorkspaceModeSelectorProps {
  selectedMode: SanitizationMode;
  onSelectMode: (mode: SanitizationMode) => void;
  selectedPreset: SanitizationPresetId | null;
  onSelectPreset: (presetId: SanitizationPresetId) => void;
}

const DEFAULT_REDACTION_MODE = {
  id: 'full_mask' as const,
  title: 'Full Mask',
  description: 'Replaces each matched entity with an explicit [REDACTED] marker.',
  example: '[REDACTED]',
};

export function WorkspaceModeSelector({
  selectedMode,
  onSelectMode,
  selectedPreset,
  onSelectPreset,
}: WorkspaceModeSelectorProps) {
  const activeOption =
    PLANNED_REDACTION_MODES.find((m) => m.id === selectedMode) ?? DEFAULT_REDACTION_MODE;
  const activePresetMeta = SANITIZATION_PRESETS.find((p) => p.id === selectedPreset);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }

    event.preventDefault();
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (index + offset + PLANNED_REDACTION_MODES.length) % PLANNED_REDACTION_MODES.length;
    const next = PLANNED_REDACTION_MODES[nextIdx];
    if (next) {
      onSelectMode(next.id);
    }
  };

  return (
    <div className="nv-surface space-y-4 p-4 sm:p-5">
      {/* Three Convenience Presets */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--divider-subtle)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-[var(--text-secondary)]">
            Quick Presets:
          </span>
          {SANITIZATION_PRESETS.map((preset) => {
            const active = preset.id === selectedPreset;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectPreset(preset.id)}
                className={cn(
                  'nv-transition-interactive min-h-9 cursor-pointer rounded-[var(--radius-sm)] border px-3 py-1.5 text-xs font-medium',
                  active
                    ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
                )}
              >
                {preset.title}
              </button>
            );
          })}
        </div>

        <p className="nv-text-meta max-w-md">
          {activePresetMeta
            ? activePresetMeta.disclaimer
            : 'Custom mode active — output updates live as you adjust modes or selections.'}
        </p>
      </div>

      {/* Three Real Redaction Modes */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="radiogroup"
          aria-label="Sanitization mode selector"
          className="grid gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap"
        >
          {PLANNED_REDACTION_MODES.map((mode, index) => {
            const isSelected = mode.id === selectedMode;
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onSelectMode(mode.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className={cn(
                  'nv-transition-interactive flex min-h-11 cursor-pointer flex-col items-start justify-center rounded-[var(--radius-md)] border px-4 py-2 text-left',
                  isSelected
                    ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                    : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
                )}
              >
                <span className="text-[var(--text-label-size)] font-semibold">{mode.title}</span>
                <span className="font-mono text-[0.6875rem] text-[var(--copper-bright)]">
                  Example: {mode.example}
                </span>
              </button>
            );
          })}
        </div>

        <div
          key={activeOption.id}
          className="nv-swap-enter flex max-w-md flex-col gap-1 border-t border-[var(--divider-subtle)] pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5"
        >
          <div className="flex items-center gap-2">
            <span className="nv-text-label">{activeOption.title}</span>
            <Badge tone="success">Engine Active</Badge>
          </div>
          <p className="nv-text-meta">{activeOption.description}</p>
        </div>
      </div>
    </div>
  );
}
