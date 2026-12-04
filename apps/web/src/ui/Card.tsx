import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  world?: 'sky' | 'sea' | 'neutral';
  children: ReactNode;
}

export function Card({
  interactive = false,
  world = 'neutral',
  className = '',
  children,
  ...props
}: CardProps) {
  const borderAccent =
    world === 'sky'
      ? 'border-[var(--accent-sky-border)]'
      : world === 'sea'
        ? 'border-[var(--accent-sea-border)]'
        : 'border-[var(--border-subtle)]';

  return (
    <div
      className={`rounded-[16px] border bg-[var(--bg-panel)] p-6 text-[var(--text-primary)] transition duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${borderAccent} ${
        interactive ? 'hover:bg-[var(--bg-hover)]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
