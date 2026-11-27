import { cn } from '../../utils/cn';

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: 'left' | 'center';
  headingId?: string;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  headingId,
  className,
}: SectionHeadingProps) {
  const centered = align === 'center';

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        centered
          ? 'mx-auto max-w-2xl items-center text-center'
          : 'max-w-2xl items-start text-left',
        className,
      )}
    >
      {eyebrow ? (
        <span className="inline-flex items-center gap-2 font-mono text-[var(--text-meta-size)] font-medium uppercase tracking-[0.14em] text-[var(--copper-bright)]">
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--copper-bright)]"
            aria-hidden="true"
          />
          {eyebrow}
        </span>
      ) : null}
      <h2 id={headingId} className="nv-text-page">
        {title}
      </h2>
      {description ? <p className="nv-text-body-lg">{description}</p> : null}
    </div>
  );
}
