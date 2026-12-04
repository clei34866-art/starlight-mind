interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  world?: 'sky' | 'sea';
  className?: string;
}

export function ProgressBar({
  value,
  max = 100,
  label,
  world = 'sky',
  className = '',
}: ProgressBarProps) {
  const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((value / max) * 100))) : 0;
  return (
    <div className={className}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
          <span>{label}</span>
          <span className="font-mono text-[var(--text-primary)]">
            {value} / {max}
          </span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label ?? '探索进度'}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-2 w-full overflow-hidden rounded-[4px] bg-[var(--bg-hover)]"
      >
        <div
          className="h-full rounded-[4px] transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          style={{
            width: `${pct}%`,
            backgroundColor: world === 'sea' ? 'var(--accent-sea)' : 'var(--accent-sky)',
          }}
        />
      </div>
    </div>
  );
}
