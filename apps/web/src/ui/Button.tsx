import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'text';
  world?: 'sky' | 'sea' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 px-3.5 text-[14px] gap-1.5',
  md: 'h-10 px-4 text-[15px] gap-2',
  lg: 'h-11 px-6 text-[15px] font-medium gap-2',
};

export function Button({
  variant = 'secondary',
  world: _world = 'sky',
  size = 'md',
  leftIcon,
  rightIcon,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const accentStyle =
    variant === 'primary'
      ? 'bg-[var(--accent-gold)] text-[var(--text-on-accent)] border border-transparent font-medium hover:bg-[var(--accent-gold-light)] glow-cta-hover'
      : variant === 'secondary'
        ? 'bg-[var(--gold-veil)] text-[var(--text-primary)] border border-[var(--accent-gold-border)] hover:border-[var(--accent-gold)] hover:bg-[var(--bg-hover)]'
        : 'bg-transparent text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]';

  return (
    <button
      type="button"
      className={`inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-[var(--ease-standard)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${SIZE_CLASSES[size]} ${accentStyle} ${className}`}
      {...props}
    >
      {leftIcon}
      <span>{children}</span>
      {rightIcon}
    </button>
  );
}
