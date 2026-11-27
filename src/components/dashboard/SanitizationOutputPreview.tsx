import type { ReactNode } from 'react';
import type { ReplacementOperation } from '../../features/sanitization/types/redaction.ts';
import { cn } from '../../utils/cn.ts';

export interface SanitizationOutputPreviewProps {
  sanitizedText: string;
  operations: ReadonlyArray<ReplacementOperation>;
  highlightReplacements: boolean;
}

/**
 * Safely renders sanitized output text with optional React replacement highlights.
 * Never injects HTML via dangerouslySetInnerHTML.
 */
export function SanitizationOutputPreview({
  sanitizedText,
  operations,
  highlightReplacements,
}: SanitizationOutputPreviewProps) {
  if (!highlightReplacements || operations.length === 0) {
    return (
      <pre className="nv-swap-enter min-h-[250px] max-h-[420px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--status-success-border)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-[0.84rem] leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)]">
        {sanitizedText}
      </pre>
    );
  }

  const sortedOps = [...operations].sort((a, b) => a.outputStartIndex - b.outputStartIndex);
  const segments: ReactNode[] = [];
  let cursor = 0;

  for (const op of sortedOps) {
    if (op.outputStartIndex < cursor || op.outputEndIndex > sanitizedText.length) {
      continue;
    }

    if (op.outputStartIndex > cursor) {
      segments.push(
        <span key={`out-txt-${cursor}-${op.outputStartIndex}`}>
          {sanitizedText.slice(cursor, op.outputStartIndex)}
        </span>,
      );
    }

    const tokenText = sanitizedText.slice(op.outputStartIndex, op.outputEndIndex);
    segments.push(
      <mark
        key={op.operationId}
        title={`${op.entityLabel} · ${op.policyNote}`}
        className={cn(
          'rounded-[4px] border px-1 py-0.5 font-mono text-[0.82rem] font-semibold',
          op.modeUsed === 'pseudonymize'
            ? 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
            : 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]',
        )}
      >
        {tokenText}
      </mark>,
    );

    cursor = op.outputEndIndex;
  }

  if (cursor < sanitizedText.length) {
    segments.push(
      <span key={`out-tail-${cursor}`}>{sanitizedText.slice(cursor)}</span>,
    );
  }

  return (
    <div className="nv-swap-enter min-h-[250px] max-h-[420px] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--status-success-border)] bg-[var(--bg-surface-subtle)] p-3.5 font-mono text-[0.84rem] leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)]">
      {segments}
    </div>
  );
}
