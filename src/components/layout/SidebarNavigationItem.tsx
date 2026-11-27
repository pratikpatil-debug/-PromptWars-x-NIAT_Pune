import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { cn } from '../../utils/cn';

export interface SidebarNavigationItemProps {
  to: string;
  label: string;
  icon: ReactNode;
  expanded: boolean;
  end?: boolean;
  onSelect?: () => void;
}

export function SidebarNavigationItem({
  to,
  label,
  icon,
  expanded,
  end = false,
  onSelect,
}: SidebarNavigationItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onSelect}
      aria-label={!expanded ? label : undefined}
      title={!expanded ? label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex min-h-11 items-center rounded-[var(--radius-md)] border transition-[background-color,border-color,color] duration-[var(--duration-nav)] ease-[var(--ease-standard)]',
          expanded ? 'gap-3 px-3 py-2.5 justify-start' : 'justify-center px-2 py-2.5',
          isActive
            ? 'border-[var(--border-strong)] bg-[var(--accent-surface)] text-[var(--text-primary)]'
            : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-secondary)] hover:bg-[var(--bg-surface-elevated)] hover:text-[var(--text-primary)]',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-[var(--copper-bright)] transition-transform duration-[var(--duration-nav)] ease-[var(--ease-standard)]',
              isActive ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0',
            )}
          />

          <span
            className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center transition-colors duration-[var(--duration-fast)]',
              isActive
                ? 'text-[var(--copper-bright)]'
                : 'text-[var(--text-secondary)] group-hover:text-[var(--copper-bright)]',
            )}
          >
            {icon}
          </span>

          <span
            className={cn(
              'overflow-hidden whitespace-nowrap text-[var(--text-secondary-size)] font-medium transition-[opacity,max-width] duration-[var(--duration-sidebar)] ease-[var(--ease-standard)]',
              expanded ? 'max-w-[160px] opacity-100' : 'max-w-0 opacity-0',
            )}
          >
            {label}
          </span>

          {!expanded ? (
            <span
              role="tooltip"
              className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden whitespace-nowrap rounded-[var(--radius-sm)] border border-[var(--border-primary)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 font-mono text-[var(--text-meta-size)] text-[var(--text-primary)] opacity-0 shadow-[var(--shadow-surface)] transition-[opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] -translate-x-1 lg:block lg:group-hover:visible lg:group-hover:translate-x-0 lg:group-hover:opacity-100 lg:group-focus-visible:visible lg:group-focus-visible:translate-x-0 lg:group-focus-visible:opacity-100"
            >
              {label}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}
