import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  size?: 'sm' | 'md';
  active?: boolean;
  children: ReactNode;
}

export function IconButton({
  size = 'md',
  active = false,
  className = '',
  children,
  ...props
}: IconButtonProps) {
  const dim = size === 'sm' ? 'h-9 w-9 min-h-[36px] min-w-[36px]' : 'h-10 w-10 min-h-[40px] min-w-[40px]';
  return (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] border transition duration-200 ease-[var(--ease-standard)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
          : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
      } ${dim} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
