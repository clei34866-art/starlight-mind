import { Search, X } from 'lucide-react';
import type { InputHTMLAttributes } from 'react';
import { Kbd } from './Kbd';

interface SearchBoxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  shortcut?: string;
}

export function SearchBox({
  value,
  onChange,
  shortcut,
  placeholder = '搜索主义、概念、人物或著作…',
  className = '',
  ...props
}: SearchBoxProps) {
  return (
    <div
      className={`flex h-11 items-center gap-2.5 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 text-[var(--text-primary)] focus-within:border-[var(--accent-sky-border)] ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.5} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-[15px] text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
        {...props}
      />
      {value && (
        <button
          type="button"
          aria-label="清空搜索"
          onClick={() => onChange('')}
          className="cursor-pointer rounded-[4px] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}
      {shortcut && <Kbd>{shortcut}</Kbd>}
    </div>
  );
}
