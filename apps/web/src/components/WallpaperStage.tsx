import { useEffect, useRef, useState } from 'react';
import type { VisualConfig } from '@starlight/schema';
import { getIsmArt } from '../utils/artPack';
import { assetUrl } from '../utils/assetUrl';
import { WallpaperAtmosphereCanvas } from './WallpaperAtmosphereCanvas';

interface WallpaperStageProps {
  visual: VisualConfig;
  ismId?: string;
  dimmed?: boolean;
  variant?: 'fullscreen' | 'contained';
  mode?: 'default' | 'fullbleed';
  parallax?: boolean;
  className?: string;
}

/**
 * 项目书 §7 D 组：2.5D 视差近层最大位移 24px，按远/中/近层级平滑递进。
 */
const LAYER_SHIFT: Record<'far' | 'mid' | 'near', number> = {
  far: 6,
  mid: 14,
  near: 24,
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

  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const layerRefs = useRef<Partial<Record<'far' | 'mid' | 'near', HTMLImageElement | null>>>({});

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
      targetRef.current = {
        x: Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2)),
        y: Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2)),
      };
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    let raf = 0;
    let active = true;
    const step = () => {
      if (!active) return;
      if (!document.hidden) {
        const cur = currentRef.current;
        const tgt = targetRef.current;
        cur.x += (tgt.x - cur.x) * 0.08;
        cur.y += (tgt.y - cur.y) * 0.08;

        (['far', 'mid', 'near'] as const).forEach((layer) => {
          const el = layerRefs.current[layer];
          if (!el) return;
          const shift = LAYER_SHIFT[layer];
          const tx = (-cur.x * shift).toFixed(2);
          const ty = (-cur.y * shift * 0.65).toFixed(2);
          el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        });
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
    };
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

      {/* Multi-layer Desktop Inertia Parallax (max 24px shift; strictly reads assets-manifest.json layers array — nihilism 2 layers) */}
      {idleParallaxReady &&
        ismArt &&
        ismArt.parallaxLayers.length > 0 &&
        ismArt.parallaxLayers.map(({ layer, desktopUrl }) => (
          <img
            key={`${ismArt.id}-${layer}`}
            ref={(el) => {
              layerRefs.current[layer] = el;
            }}
            src={desktopUrl}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute -inset-7 h-[calc(100%+56px)] w-[calc(100%+56px)] object-cover object-right will-change-transform"
          />
        ))}

      {/* Per-Ism Atmospheric Particles + Sea-World Top-Down Caustics (§7 D 组) */}
      {!dimmed && idleParallaxReady && !reducedMotion && (
        <WallpaperAtmosphereCanvas ismId={ismId} world={visual.world} />
      )}

      {/* Unified Engraving + Film Grain Overlay (DESIGN.md §4.2) */}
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
