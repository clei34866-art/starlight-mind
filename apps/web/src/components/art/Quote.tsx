import type { ReactNode } from 'react';
import { getUiDecorAssets } from '../../utils/artPack';

interface QuoteProps {
  text: string;
  citation?: string;
  meta?: ReactNode;
  className?: string;
  testId?: string;
}

/**
 * Art-Pack v1.5.1 古籍版画引文组件（ui/quote-mark.svg 实心古籍引号）
 */
export function Quote({ text, citation, meta, className = '', testId }: QuoteProps) {
  const { quoteMark } = getUiDecorAssets();

  return (
    <blockquote
      data-testid={testId}
      className={`folio-card relative rounded-[var(--radius-card)] px-6 py-5 ${className}`}
    >
      <img
        src={quoteMark}
        alt=""
        aria-hidden="true"
        className="mb-2 h-6 w-7 select-none opacity-90"
        draggable={false}
      />
      <p className="font-serif-display text-[17px] leading-[1.75] text-[var(--text-primary)]">
        {text}
      </p>
      {(citation || meta) && (
        <footer className="mt-3 space-y-1 text-[14px] text-[var(--text-muted)]">
          {citation && <div>—— {citation}</div>}
          {meta && <div className="text-[14px] text-[var(--text-muted)]">{meta}</div>}
        </footer>
      )}
    </blockquote>
  );
}
