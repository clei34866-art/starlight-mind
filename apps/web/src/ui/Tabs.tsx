import type { KeyboardEvent } from 'react';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

interface TabsProps<T extends string> {
  items: ReadonlyArray<TabItem<T>>;
  value: T;
  onChange: (value: T) => void;
  world?: 'sky' | 'sea';
  ariaLabel?: string;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  world = 'sky',
  ariaLabel = '分类选项卡',
  className = '',
}: TabsProps<T>) {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((i) => i.id === value);
    if (idx < 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChange(items[(idx + 1) % items.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChange(items[(idx - 1 + items.length) % items.length].id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={`inline-flex flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        const activeClass =
          world === 'sea'
            ? 'bg-[var(--accent-sea-soft)] text-[var(--text-primary)] border-[var(--accent-sea-border)]'
            : 'bg-[var(--accent-sky-soft)] text-[var(--text-primary)] border-[var(--accent-sky-border)]';

        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 text-[13px] transition duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent-sky)] ${
              active
                ? activeClass
                : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span>{item.label}</span>
            {item.count !== undefined && (
              <span className="font-mono text-[12px] text-[var(--text-muted)]">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
