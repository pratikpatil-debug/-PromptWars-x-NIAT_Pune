import type { KeyboardEvent, PointerEvent } from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface ResizablePanelHandleProps {
  valuePercent: number;
  minPercent?: number;
  maxPercent?: number;
  isDragging?: boolean;
  onPointerDragStart: (event: PointerEvent<HTMLDivElement>) => void;
  onAdjustPercent: (nextPercent: number) => void;
  onResetPercent: () => void;
}

export function ResizablePanelHandle({
  valuePercent,
  minPercent = 30,
  maxPercent = 70,
  isDragging = false,
  onPointerDragStart,
  onAdjustPercent,
  onResetPercent,
}: ResizablePanelHandleProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 8 : 4;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onAdjustPercent(Math.max(minPercent, valuePercent - step));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onAdjustPercent(Math.min(maxPercent, valuePercent + step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onAdjustPercent(minPercent);
    } else if (event.key === 'End') {
      event.preventDefault();
      onAdjustPercent(maxPercent);
    }
  };

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize original and sanitized editor panels"
      aria-valuemin={minPercent}
      aria-valuemax={maxPercent}
      aria-valuenow={Math.round(valuePercent)}
      title="Drag or use Left/Right arrows to resize panels (double-click to reset 50/50)"
      onPointerDown={onPointerDragStart}
      onKeyDown={handleKeyDown}
      onDoubleClick={onResetPercent}
      className={cn(
        'group relative hidden w-3.5 shrink-0 cursor-col-resize items-center justify-center select-none touch-none md:flex',
        'focus-visible:outline-2 focus-visible:outline-[var(--focus-ring-color)] focus-visible:outline-offset-0 rounded-[var(--radius-sm)]',
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'h-full w-[2px] rounded-full transition-colors duration-[var(--duration-fast)]',
          isDragging
            ? 'bg-[var(--copper-bright)]'
            : 'bg-[var(--border-primary)] group-hover:bg-[var(--copper-bright)]',
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'absolute flex h-8 w-5 items-center justify-center rounded-[var(--radius-sm)] border transition-colors duration-[var(--duration-fast)]',
          isDragging
            ? 'border-[var(--copper-bright)] bg-[var(--bg-surface-elevated)] text-[var(--copper-bright)]'
            : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] group-hover:border-[var(--copper-bright)] group-hover:text-[var(--copper-bright)]',
        )}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </div>
    </div>
  );
}
