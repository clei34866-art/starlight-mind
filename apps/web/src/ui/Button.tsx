import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'text';
  world?: 'sky' | 'sea' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-[15px] gap-2',
  lg: 'h-12 px-6 text-[15px] font-medium gap-2.5',
};

export function Button({
  variant = 'secondary',
  world = 'sky',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const accentStyle =
    variant === 'primary'
      ? world === 'sea'
        ? 'bg-[var(--accent-sea)] text-[#04131c] border border-transparent hover:brightness-105 glow-cta-hover'
        : world === 'neutral'
          ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-transparent hover:opacity-95 glow-cta-hover'
          : 'bg-[var(--accent-sky)] text-[#070b1a] border border-transparent hover:brightness-105 glow-cta-hover'
      : variant === 'secondary'
        ? world === 'sea'
          ? 'bg-[var(--accent-sea-soft)] text-[var(--text-primary)] border border-[var(--accent-sea-border)] hover:bg-[var(--bg-hover)]'
          : world === 'neutral'
            ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)]'
            : 'bg-[var(--accent-sky-soft)] text-[var(--text-primary)] border border-[var(--accent-sky-border)] hover:bg-[var(--bg-hover)]'
        : 'bg-transparent text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]/60';

  return (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center justify-center rounded-[8px] font-normal transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-sky)] ${SIZE_CLASSES[size]} ${accentStyle} ${className}`}
      {...props}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  );
}
