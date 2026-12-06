import type { ReactNode } from 'react';
import { getUiDecorAssets } from '../../utils/artPack';

interface CornerFrameProps {
  children: ReactNode;
  className?: string;
  cornerSize?: number;
  seaSurface?: boolean;
  testId?: string;
}

/**
 * Art-Pack v1.5.1 典籍四角花卡片容器
 * 复用 tokens.css 的 `.folio-card` 与 `ui/corner-flourish.svg`（四角 0/90/180/270° 旋转复用）。
 */
export function CornerFrame({
  children,
  className = '',
  cornerSize = 26,
  seaSurface = false,
  testId,
}: CornerFrameProps) {
  const { cornerFlourish } = getUiDecorAssets();
  const sizeStyle = { width: cornerSize, height: cornerSize };

  return (
    <div
      data-testid={testId}
      className={`folio-card relative overflow-hidden rounded-[var(--radius-card)] p-6 ${className}`}
      style={seaSurface ? { background: 'var(--surface-folio-sea)' } : undefined}
    >
      <img
        src={cornerFlourish}
        alt=""
        aria-hidden="true"
        style={sizeStyle}
        className="pointer-events-none absolute left-2 top-2 select-none"
        draggable={false}
      />
      <img
        src={cornerFlourish}
        alt=""
        aria-hidden="true"
        style={sizeStyle}
        className="pointer-events-none absolute right-2 top-2 rotate-90 select-none"
        draggable={false}
      />
      <img
        src={cornerFlourish}
        alt=""
        aria-hidden="true"
        style={sizeStyle}
        className="pointer-events-none absolute bottom-2 right-2 rotate-180 select-none"
        draggable={false}
      />
      <img
        src={cornerFlourish}
        alt=""
        aria-hidden="true"
        style={sizeStyle}
        className="pointer-events-none absolute bottom-2 left-2 -rotate-90 select-none"
        draggable={false}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
