import type { HTMLAttributes, ReactNode } from 'react';

export interface TagProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'sky' | 'sea' | 'success' | 'warning' | 'error';
  children: ReactNode;
}

const TONE_MAP: Record<NonNullable<TagProps['tone']>, string> = {
  neutral: 'border-[var(--border-subtle)] bg-[var(--bg-hover)] text-[var(--text-secondary)]',
  sky: 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] text-[var(--text-primary)]',
  sea: 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] text-[var(--text-primary)]',
  success: 'border-emerald-400/35 bg-emerald-500/12 text-[var(--status-success)]',
  warning: 'border-amber-400/35 bg-amber-500/12 text-[var(--status-warning)]',
  error: 'border-red-400/35 bg-red-500/12 text-[var(--status-error)]',
};

export function Tag({ tone = 'neutral', className = '', children, ...props }: TagProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[13px] leading-snug ${TONE_MAP[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
