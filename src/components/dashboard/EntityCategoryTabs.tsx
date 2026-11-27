import type { KeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { parseUnionOption } from '../../lib/sanitizationLabels.ts';
import type {
  DetectionEntityType,
  DetectionValidationStatus,
} from '../../features/detection/types/detection.ts';
import { cn } from '../../utils/cn.ts';

export type CategoryFilterValue = 'all' | DetectionEntityType;

export interface CategoryTabOption {
  id: CategoryFilterValue;
  label: string;
  count?: number;
}

export interface EntityCategoryTabsProps {
  tabs: ReadonlyArray<CategoryTabOption>;
  selectedCategory: CategoryFilterValue;
  onSelectCategory: (category: CategoryFilterValue) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  validationFilter: 'all' | DetectionValidationStatus;
  onValidationFilterChange: (value: 'all' | DetectionValidationStatus) => void;
  sourceFilter: 'all' | 'mandatory' | 'advanced';
  onSourceFilterChange: (value: 'all' | 'mandatory' | 'advanced') => void;
}

export function EntityCategoryTabs({
  tabs,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  validationFilter,
  onValidationFilterChange,
  sourceFilter,
  onSourceFilterChange,
}: EntityCategoryTabsProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }
    event.preventDefault();
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (index + offset + tabs.length) % tabs.length;
    const next = tabs[nextIdx];
    if (next) {
      onSelectCategory(next.id);
    }
  };

  return (
    <div className="space-y-3 border-b border-[var(--divider-subtle)] pb-4">
      <div
        role="tablist"
        aria-label="Entity category filters"
        className="flex flex-wrap gap-1.5"
      >
        {tabs.map((tab, index) => {
          const active = tab.id === selectedCategory;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onSelectCategory(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'nv-transition-interactive inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border px-3 py-1.5 text-[var(--text-label-size)] font-medium',
                active
                  ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
                  : 'border-[var(--border-secondary)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:text-[var(--text-primary)]',
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span className="font-mono text-[0.6875rem] opacity-80 tabular-nums">
                  ({tab.count})
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <label htmlFor="results-search-input" className="sr-only">
            Search detected entities
          </label>
          <input
            id="results-search-input"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Filter by category, masked text, line..."
            className="min-h-9 w-full rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] pr-3 pl-8 text-[var(--text-label-size)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-validation" className="nv-text-meta">
              Validation
            </label>
            <select
              id="filter-validation"
              value={validationFilter}
              onChange={(event) =>
                onValidationFilterChange(
                  parseUnionOption(
                    event.target.value,
                    [
                      'all',
                      'CHECKSUM_VALID',
                      'FORMAT_MATCH',
                      'CONTEXTUAL_CANDIDATE',
                      'HEURISTIC_CANDIDATE',
                    ] as const,
                    'all',
                  ),
                )
              }
              className="min-h-9 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[var(--text-label-size)] text-[var(--text-primary)]"
            >
              <option value="all">All Statuses</option>
              <option value="CHECKSUM_VALID">CHECKSUM_VALID</option>
              <option value="FORMAT_MATCH">FORMAT_MATCH</option>
              <option value="CONTEXTUAL_CANDIDATE">CONTEXTUAL_CANDIDATE</option>
              <option value="HEURISTIC_CANDIDATE">HEURISTIC_CANDIDATE</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-source" className="nv-text-meta">
              Source
            </label>
            <select
              id="filter-source"
              value={sourceFilter}
              onChange={(event) =>
                onSourceFilterChange(
                  parseUnionOption(event.target.value, ['all', 'mandatory', 'advanced'] as const, 'all'),
                )
              }
              className="min-h-9 rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[var(--text-label-size)] text-[var(--text-primary)]"
            >
              <option value="all">All Detectors</option>
              <option value="mandatory">Essential (Mandatory)</option>
              <option value="advanced">Advanced India</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
