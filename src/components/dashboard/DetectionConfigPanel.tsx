import { type KeyboardEvent, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Shield, SlidersHorizontal, Sparkles } from 'lucide-react';
import {
  ADVANCED_DETECTOR_DESCRIPTORS,
  MANDATORY_DETECTOR_DESCRIPTORS,
} from '../../features/detection/engine/detectorRegistry.ts';
import type {
  AdvancedEntityType,
  DetectionPreset,
} from '../../features/detection/types/detection.ts';
import { cn } from '../../utils/cn.ts';
import { Badge } from '../ui/Badge.tsx';
import { Button } from '../ui/Button.tsx';
import { Card } from '../ui/Card.tsx';

export interface DetectionConfigPanelProps {
  preset: DetectionPreset;
  onSelectPreset: (preset: DetectionPreset) => void;
  enabledAdvancedCategories: ReadonlyArray<AdvancedEntityType>;
  onToggleAdvancedCategory: (category: AdvancedEntityType) => void;
  onSetAllAdvanced: (enabled: boolean) => void;
  autoScanEnabled: boolean;
  onToggleAutoScan: (enabled: boolean) => void;
}

export function DetectionConfigPanel({
  preset,
  onSelectPreset,
  enabledAdvancedCategories,
  onToggleAdvancedCategory,
  onSetAllAdvanced,
  autoScanEnabled,
  onToggleAutoScan,
}: DetectionConfigPanelProps) {
  const [advancedOpen, setAdvancedOpen] = useState(preset === 'advanced_india');
  const essentialRadioRef = useRef<HTMLButtonElement | null>(null);
  const advancedRadioRef = useRef<HTMLButtonElement | null>(null);

  const handlePresetClick = (nextPreset: DetectionPreset) => {
    onSelectPreset(nextPreset);
    if (nextPreset === 'advanced_india') {
      setAdvancedOpen(true);
    }
  };

  const handlePresetKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key !== 'ArrowRight' &&
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowLeft' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }
    event.preventDefault();
    const targetPreset: DetectionPreset =
      event.key === 'Home'
        ? 'essential_pii'
        : event.key === 'End'
          ? 'advanced_india'
          : preset === 'essential_pii'
            ? 'advanced_india'
            : 'essential_pii';
    handlePresetClick(targetPreset);
    if (targetPreset === 'essential_pii') {
      essentialRadioRef.current?.focus();
    } else {
      advancedRadioRef.current?.focus();
    }
  };

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Preset Selector */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Shield className="h-4 w-4 text-[var(--copper-bright)]" aria-hidden="true" />
            <span className="nv-text-label">Detection Preset</span>
            <Badge tone="accent">
              {preset === 'essential_pii'
                ? '6 Mandatory Detectors'
                : `6 Mandatory + ${enabledAdvancedCategories.length} Advanced`}
            </Badge>
          </div>

          <div
            role="radiogroup"
            aria-label="PII detection preset"
            className="flex flex-wrap gap-2"
          >
            <button
              ref={essentialRadioRef}
              type="button"
              role="radio"
              aria-checked={preset === 'essential_pii'}
              tabIndex={preset === 'essential_pii' ? 0 : -1}
              onClick={() => handlePresetClick('essential_pii')}
              onKeyDown={handlePresetKeyDown}
              className={cn(
                'nv-transition-interactive min-h-10 cursor-pointer rounded-[var(--radius-md)] border px-3.5 py-2 text-left',
                preset === 'essential_pii'
                  ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
                  : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
              )}
            >
              <span className="block text-[var(--text-label-size)] font-semibold">
                Preset 1 · Essential PII
              </span>
              <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                Email, Phone, IP, PAN, Aadhaar, Credit Card
              </span>
            </button>

            <button
              ref={advancedRadioRef}
              type="button"
              role="radio"
              aria-checked={preset === 'advanced_india'}
              tabIndex={preset === 'advanced_india' ? 0 : -1}
              onClick={() => handlePresetClick('advanced_india')}
              onKeyDown={handlePresetKeyDown}
              className={cn(
                'nv-transition-interactive min-h-10 cursor-pointer rounded-[var(--radius-md)] border px-3.5 py-2 text-left',
                preset === 'advanced_india'
                  ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
                  : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
              )}
            >
              <span className="block text-[var(--text-label-size)] font-semibold">
                Preset 2 · Advanced India
              </span>
              <span className="font-mono text-[0.6875rem] text-[var(--text-secondary)]">
                Unlocks UPI, IFSC, Bank, Passport, DL, Vehicle, PIN, DOB, Address, Name
              </span>
            </button>
          </div>
        </div>

        {/* Right Controls: Live Preview (Default On) & Advanced Panel Collapse */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={autoScanEnabled}
            onClick={() => onToggleAutoScan(!autoScanEnabled)}
            className={cn(
              'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border px-3 py-1.5 text-[var(--text-meta-size)] font-medium',
              autoScanEnabled
                ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                : 'border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
            )}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Live Preview: {autoScanEnabled ? 'On' : 'Off'}</span>
          </button>

          <Button
            variant="outline"
            size="sm"
            aria-expanded={advancedOpen}
            aria-controls="advanced-detection-panel"
            onClick={() => setAdvancedOpen((prev) => !prev)}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--copper-bright)]" aria-hidden="true" />
            <span>ADVANCED DETECTION</span>
            {advancedOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {/* Collapsible Advanced Detection Section */}
      {advancedOpen ? (
        <div
          id="advanced-detection-panel"
          className="nv-swap-enter space-y-4 border-t border-[var(--divider-subtle)] pt-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="nv-text-label uppercase tracking-wider text-[var(--copper-bright)]">
                  ADVANCED DETECTION
                </h3>
                <Badge tone="warning">Candidate &amp; Heuristic Modules</Badge>
              </div>
              <p className="nv-text-meta">
                Optional contextual and heuristic detectors for Indian identifiers. Uncertain matches
                are marked as candidate or heuristic results for manual review.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {preset !== 'advanced_india' ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => onSelectPreset('advanced_india')}
                >
                  Enable Preset 2
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSetAllAdvanced(true)}
              >
                Select All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSetAllAdvanced(false)}
              >
                Disable All
              </Button>
            </div>
          </div>

          {/* Mandatory Summary Pill Line */}
          <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] px-3 py-2">
            <span className="font-mono text-[0.6875rem] uppercase tracking-wider text-[var(--status-success-text)]">
              Always Active (Essential):
            </span>
            {MANDATORY_DETECTOR_DESCRIPTORS.map((item) => (
              <span
                key={item.id}
                className="rounded border border-[var(--status-success-border)] bg-[var(--status-success-bg)] px-2 py-0.5 font-mono text-[0.6875rem] text-[var(--status-success-text)]"
              >
                {item.label}
              </span>
            ))}
          </div>

          {/* 10 Optional Advanced Category Switches */}
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
            {ADVANCED_DETECTOR_DESCRIPTORS.map((descriptor) => {
              const checked = enabledAdvancedCategories.includes(descriptor.id);
              const activeInPreset = preset === 'advanced_india' && checked;
              return (
                <button
                  key={descriptor.id}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => {
                    if (preset !== 'advanced_india') {
                      onSelectPreset('advanced_india');
                    }
                    onToggleAdvancedCategory(descriptor.id);
                  }}
                  className={cn(
                    'nv-transition-interactive flex cursor-pointer flex-col justify-between gap-2 rounded-[var(--radius-md)] border p-3 text-left',
                    activeInPreset
                      ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)]'
                      : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] hover:border-[var(--border-primary)]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="nv-text-label">{descriptor.label}</span>
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 font-mono text-[0.625rem] uppercase',
                        activeInPreset
                          ? 'bg-[var(--copper-bright)] font-semibold text-[var(--text-inverse)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      {activeInPreset ? 'On' : 'Off'}
                    </span>
                  </div>
                  <p className="nv-text-meta line-clamp-2">{descriptor.summary}</p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
