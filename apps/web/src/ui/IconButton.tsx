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
  const dim = size === 'sm' ? 'h-9 w-9 min-h-[36px] min-w-[36px]' : 'h-11 w-11 min-h-[44px] min-w-[44px]';
  return (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center justify-center rounded-[8px] border transition duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sky)] disabled:cursor-not-allowed disabled:opacity-45 ${
        active
          ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
      } ${dim} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
