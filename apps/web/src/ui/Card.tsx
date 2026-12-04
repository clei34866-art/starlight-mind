import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'ledger';
  interactive?: boolean;
  world?: 'sky' | 'sea' | 'neutral';
  children: ReactNode;
}

export function Card({
  variant = 'default',
  interactive = false,
  world = 'neutral',
  className = '',
  children,
  ...props
}: CardProps) {
  if (variant === 'ledger') {
    const topAccent =
      world === 'sky'
        ? 'border-t-[var(--accent-sky-border)]'
        : world === 'sea'
          ? 'border-t-[var(--accent-sea-border)]'
          : 'border-t-[var(--border-subtle)]';

    return (
      <div
        className={`rounded-none border-0 border-t bg-transparent px-0 py-5 text-[var(--text-primary)] transition-colors duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${topAccent} ${
          interactive ? 'hover:bg-[var(--bg-hover)]' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }

  const borderAccent =
    world === 'sky'
      ? 'border-[var(--accent-sky-border)]'
      : world === 'sea'
        ? 'border-[var(--accent-sea-border)]'
        : 'border-[var(--border-subtle)]';

  return (
    <div
      className={`rounded-[16px] border bg-[var(--bg-panel)] p-6 text-[var(--text-primary)] backdrop-blur-md transition duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${borderAccent} ${
        interactive ? 'hover:bg-[var(--bg-hover)]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
