import { useEmblemDraw } from './useEmblemDraw';

interface EmblemDrawProps {
  /** 'mark' for brand mark-star-wave, or one of the 6 ism ids */
  ismId: string;
  /** >= 160px automatically loads -hero.svg fine-line version (§6.1) */
  size?: number;
  duration?: number;
  stagger?: number;
  delay?: number;
  playKey?: string | number;
  className?: string;
  label?: string;
}

/**
 * Art-Pack v1.5.1 行内 SVG 徽章描线组件
 * 加载中或无法内联时回退为 <img>，保证永不白屏。
 */
export function EmblemDraw({
  ismId,
  size = 160,
  duration = 950,
  stagger = 160,
  delay = 120,
  playKey,
  className = '',
  label,
}: EmblemDrawProps) {
  const { containerRef, svgMarkup, emblemUrl } = useEmblemDraw({
    ismId,
    size,
    duration,
    stagger,
    delay,
    playKey,
  });

  if (!svgMarkup) {
    if (!emblemUrl) return null;
    return (
      <div
        className={`inline-flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
        aria-hidden={label ? undefined : true}
        aria-label={label}
        role={label ? 'img' : undefined}
      >
        <img
          src={emblemUrl}
          alt={label ?? ''}
          width={size}
          height={size}
          className="h-full w-full object-contain select-none"
          draggable={false}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid={`emblem-draw-${ismId}`}
      className={`inline-flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
