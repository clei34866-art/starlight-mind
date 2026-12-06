import { useState } from 'react';
import { resolveFigurePortrait } from '../../utils/artPack';

interface PortraitFrameProps {
  slug: string;
  ismId: string;
  name: string;
  enName?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Art-Pack v1.5.1 2:3 思想家铜版画肖像框（ui/portrait-frame.svg + 800×1200 WebP 懒加载）
 * 在世人物与待补肖像自动降级为 ui/card-fallback-bg.svg + 主义徽章 + 姓名首字（DESIGN.md 第八章）。
 */
export function PortraitFrame({
  slug,
  ismId,
  name,
  enName,
  className = '',
  compact = false,
}: PortraitFrameProps) {
  const resolved = resolveFigurePortrait(slug, ismId, name);
  const [imgFailed, setImgFailed] = useState(false);

  const showFallback = resolved.kind === 'fallback' || imgFailed;

  return (
    <figure
      data-testid={`portrait-frame-${slug}`}
      data-portrait-mode={showFallback ? 'fallback' : 'copperplate'}
      className={`relative aspect-[2/3] overflow-hidden rounded-[var(--radius-card)] bg-[var(--bg-sky-obsidian)] shadow-[var(--surface-shadow)] ${
        compact ? 'w-[120px] shrink-0' : 'w-[168px] shrink-0'
      } ${className}`}
    >
      {!showFallback && resolved.kind === 'portrait' ? (
        <img
          src={resolved.url}
          alt={`${name} 铜版画肖像`}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div
          className={`relative flex h-full w-full flex-col items-center justify-between text-center ${
            compact ? 'px-2.5 py-3.5' : 'px-3 py-5'
          }`}
        >
          <img
            src={resolved.kind === 'fallback' ? resolved.fallbackBgUrl : resolved.frameUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90"
            draggable={false}
          />
          {resolved.kind === 'fallback' && resolved.emblemUrl && (
            <img
              src={resolved.emblemUrl}
              alt=""
              aria-hidden="true"
              className={`relative z-10 opacity-85 ${compact ? 'h-7 w-7' : 'h-9 w-9'}`}
              draggable={false}
            />
          )}
          <div className="relative z-10 flex flex-1 flex-col items-center justify-center">
            <span
              className={`font-serif-display font-normal leading-none text-[var(--accent-gold-light)] ${
                compact ? 'text-[36px]' : 'text-[48px]'
              }`}
              aria-hidden="true"
            >
              {resolved.kind === 'fallback' ? resolved.initial : name.trim().slice(0, 1)}
            </span>
            <span className="mt-1.5 line-clamp-2 text-[14px] font-medium leading-tight text-[var(--text-primary)]">
              {name}
            </span>
            {enName && !compact && (
              <span className="mt-0.5 line-clamp-1 text-[14px] text-[var(--text-muted)]">
                {enName}
              </span>
            )}
          </div>
          <span className="relative z-10 text-[14px] text-[var(--text-muted)]">
            {resolved.kind === 'fallback' && resolved.reason === 'living'
              ? compact
                ? '在世学者'
                : '在世学者 · 徽章卡'
              : compact
                ? '待补肖像'
                : '徽章首字卡'}
          </span>
        </div>
      )}

      {/* 2:3 铜版画双线外框叠层 */}
      <img
        src={resolved.frameUrl}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full select-none"
        draggable={false}
      />
    </figure>
  );
}
