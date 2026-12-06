import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'ledger' | 'folio';
  interactive?: boolean;
  world?: 'sky' | 'sea' | 'neutral';
  children: ReactNode;
}

export function Card({
  variant = 'default',
  interactive = false,
  world: _world = 'neutral',
  className = '',
  children,
  ...props
}: CardProps) {
  if (variant === 'folio') {
    return (
      <div
        className={`folio-card p-6 text-[var(--text-primary)] transition duration-200 ease-[var(--ease-standard)] ${
          interactive ? 'hover:border-[var(--accent-gold)] hover:bg-[var(--surface-folio-hover)]' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }

  if (variant === 'ledger') {
    return (
      <div
        className={`rounded-none border-0 border-t border-t-[var(--border-subtle)] bg-transparent px-0 py-5 text-[var(--text-primary)] transition-colors duration-200 ease-[var(--ease-standard)] ${
          interactive ? 'hover:bg-[var(--bg-hover)]' : ''
        } ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-[var(--text-primary)] backdrop-blur-md transition duration-200 ease-[var(--ease-standard)] ${
        interactive ? 'hover:border-[var(--accent-gold-border)] hover:bg-[var(--surface-folio-hover)]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
