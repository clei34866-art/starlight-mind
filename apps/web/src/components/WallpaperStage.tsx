import { useEffect, useState } from 'react';
import type { VisualConfig } from '@starlight/schema';
import { getIsmArt } from '../utils/artPack';
import { assetUrl } from '../utils/assetUrl';

interface WallpaperStageProps {
  visual: VisualConfig;
  ismId?: string;
  dimmed?: boolean;
  variant?: 'fullscreen' | 'contained';
  mode?: 'default' | 'fullbleed';
  parallax?: boolean;
  className?: string;
}

const LAYER_SHIFT: Record<'far' | 'mid' | 'near', number> = {
  far: 3,
  mid: 7,
  near: 12,
};

export function WallpaperStage({
  visual,
  ismId,
  dimmed = false,
  variant = 'fullscreen',
  mode = 'default',
  parallax = false,
  className = '',
}: WallpaperStageProps) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [idleParallaxReady, setIdleParallaxReady] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!parallax || reducedMotion || dimmed) {
      setIdleParallaxReady(false);
      return;
    }
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setIdleParallaxReady(true), { timeout: 900 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setIdleParallaxReady(true), 400);
    return () => window.clearTimeout(timer);
  }, [parallax, reducedMotion, dimmed, ismId]);

  useEffect(() => {
    if (!idleParallaxReady) return;
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      setOffset({ x: nx, y: ny });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [idleParallaxReady]);

  const ismArt = ismId ? getIsmArt(ismId) : null;
  const staticPosterUrl =
    ismArt?.desktopWallpaperUrl ?? (visual.video?.poster ? assetUrl(visual.video.poster) : null);
  const isNihilism = ismId === 'nihilism';

  const fallbackBg = isNihilism
    ? 'var(--bg-nihilism)'
    : visual.world === 'sea'
      ? 'var(--bg-sea-gradient)'
      : 'var(--bg-sky-gradient)';

  return (
    <div
      className={`pointer-events-none overflow-hidden transition-opacity duration-600 ${
        variant === 'contained' ? 'relative h-full w-full' : 'fixed inset-0 z-0'
      } ${className}`}
      style={{ background: fallbackBg }}
    >
      {/* Static First-Paint Wallpaper (Art-pack v1.5.1 Desktop 2048x1152 WebP) */}
      {staticPosterUrl && (
        <img
          src={staticPosterUrl}
          alt=""
          aria-hidden="true"
          fetchPriority={dimmed ? 'low' : 'high'}
          className="absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-600"
          style={{
            opacity: dimmed ? 0.24 : 0.94,
          }}
        />
      )}

      {/* Optional Multi-layer Desktop Parallax (strictly reads assets-manifest.json layers array — nihilism has 2 layers only!) */}
      {idleParallaxReady &&
        ismArt &&
        ismArt.parallaxLayers.length > 0 &&
        ismArt.parallaxLayers.map(({ layer, desktopUrl }) => {
          const shift = LAYER_SHIFT[layer];
          return (
            <img
              key={`${ismArt.id}-${layer}`}
              src={desktopUrl}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="absolute -inset-4 h-[calc(100%+32px)] w-[calc(100%+32px)] object-cover object-right transition-transform duration-300 ease-[var(--ease-standard)]"
              style={{
                transform: `translate3d(${(-offset.x * shift).toFixed(1)}px, ${(-offset.y * shift * 0.65).toFixed(1)}px, 0)`,
              }}
            />
          );
        })}

      {/* Unified Engraving + Film Grain Overlay (DESIGN.md §4.2: bridges painterly wallpaper to copperplate foreground) */}
      <div className="wallpaper-engraving-overlay" aria-hidden="true" />
      <div className="wallpaper-grain-overlay" aria-hidden="true" />

      {/* Left Dark-Zone Safe Scrim for High-Contrast Typography (DESIGN.md §5) */}
      {dimmed ? (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              visual.world === 'sea'
                ? 'radial-gradient(circle at 52% 50%, rgba(3, 15, 21, 0.58) 0%, rgba(3, 15, 21, 0.90) 84%)'
                : 'radial-gradient(circle at 52% 50%, rgba(7, 11, 26, 0.58) 0%, rgba(7, 11, 26, 0.90) 84%)',
          }}
        />
      ) : (
        <>
          <div className="safe-zone-desktop" aria-hidden="true" />
          {mode === 'fullbleed' && (
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-32"
              style={{
                background:
                  'linear-gradient(180deg, transparent 0%, var(--bg-canvas) 100%)',
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
