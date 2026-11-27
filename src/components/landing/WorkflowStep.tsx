import { cn } from '../../utils/cn';

export interface WorkflowStepProps {
  step: string;
  title: string;
  description: string;
  active?: boolean;
  className?: string;
}

export function WorkflowStep({
  step,
  title,
  description,
  active = false,
  className,
}: WorkflowStepProps) {
  return (
    <div className={cn('relative flex flex-col gap-4', className)}>
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] border font-mono text-sm font-semibold transition-colors duration-[var(--duration-reveal)]',
            active
              ? 'border-[var(--copper-bright)] bg-[var(--accent-surface)] text-[var(--copper-bright)]'
              : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
          )}
        >
          {step}
        </div>
        <span className="font-mono text-[var(--text-meta-size)] uppercase tracking-widest text-[var(--copper-bright)]">
          STEP {step}
        </span>
      </div>

      <div className="nv-surface nv-transition-interactive flex-1 space-y-2 p-5 hover:-translate-y-0.5 hover:border-[var(--border-strong)]">
        <h3 className="nv-text-subsection">{title}</h3>
        <p className="nv-text-secondary">{description}</p>
      </div>
    </div>
  );
}
