import type { HTMLAttributes, ReactNode } from 'react';

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'sky' | 'sea' | 'success' | 'warning' | 'error';
  children: ReactNode;
}

const TONE_MAP: Record<NonNullable<TagProps['tone']>, string> = {
  neutral: 'border-[var(--border-subtle)] bg-[var(--bg-hover)] text-[var(--text-secondary)]',
  sky: 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)]',
  sea: 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--text-primary)]',
  success: 'border-[var(--status-success)]/40 bg-[var(--status-success)]/12 text-[var(--status-success)]',
  warning: 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/12 text-[var(--status-warning)]',
  error: 'border-[var(--status-error)]/40 bg-[var(--status-error)]/12 text-[var(--status-error)]',
};

export function Tag({ tone = 'neutral', className = '', children, ...props }: TagProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--radius-tag)] border px-2 py-0.5 text-[14px] leading-snug ${TONE_MAP[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
