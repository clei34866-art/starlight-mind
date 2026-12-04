import { useEffect, useRef, useState } from 'react';
import type { VisualConfig } from '@starlight/schema';
import { assetUrl } from '../utils/assetUrl';

interface WallpaperStageProps {
  visual: VisualConfig;
  dimmed?: boolean;
  variant?: 'fullscreen' | 'contained';
  mode?: 'default' | 'fullbleed';
  className?: string;
}

export function WallpaperStage({
  visual,
  dimmed = false,
  variant = 'fullscreen',
  mode = 'default',
  className = '',
}: WallpaperStageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [idleAllowed, setIdleAllowed] = useState(mode === 'fullbleed');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [desktopWide, setDesktopWide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);

    const onResize = () => setDesktopWide(window.innerWidth >= 768);
    window.addEventListener('resize', onResize);

    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    setVideoReady(false);
    if (mode === 'fullbleed') {
      setIdleAllowed(true);
      return;
    }
    setIdleAllowed(false);
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setIdleAllowed(true), { timeout: 900 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setIdleAllowed(true), 600);
    return () => window.clearTimeout(timer);
  }, [visual.video?.mp4, mode]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !idleAllowed) return;

    const syncPlayback = () => {
      if (document.hidden || reducedMotion) {
        v.pause();
      } else {
        void v.play().catch(() => {});
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => document.removeEventListener('visibilitychange', syncPlayback);
  }, [reducedMotion, idleAllowed, visual.video?.mp4]);

  const fallbackGradient =
    visual.world === 'sea'
      ? `radial-gradient(ellipse 80% 70% at 72% 28%, ${visual.palette.secondary}, #020d14 78%)`
      : `radial-gradient(ellipse 75% 65% at 74% 30%, ${visual.palette.secondary}, #05070f 78%)`;

  const baseFilter = visual.videoFilter ?? 'contrast(1.04) brightness(0.92)';
  const dimmedFilter = `${visual.videoFilter ? `${visual.videoFilter} ` : ''}brightness(0.72) saturate(0.85) blur(1.5px)`;

  const shouldMountVideo = Boolean(visual.video && idleAllowed && !reducedMotion && desktopWide);
  const fullbleedVeil =
    visual.world === 'sea'
      ? 'linear-gradient(90deg, rgba(2,13,20,0.82) 0%, rgba(2,13,20,0.56) 46%, rgba(2,13,20,0.34) 100%), linear-gradient(180deg, rgba(2,13,20,0.52) 0%, rgba(2,13,20,0.38) 54%, rgba(2,13,20,0.92) 86%, var(--bg-canvas) 100%)'
      : 'linear-gradient(90deg, rgba(5,7,15,0.84) 0%, rgba(5,7,15,0.56) 46%, rgba(5,7,15,0.34) 100%), linear-gradient(180deg, rgba(5,7,15,0.50) 0%, rgba(5,7,15,0.36) 54%, rgba(5,7,15,0.92) 86%, var(--bg-canvas) 100%)';

  return (
    <div
      className={`pointer-events-none overflow-hidden transition-opacity duration-600 ${
        variant === 'contained' ? 'relative h-full w-full' : 'fixed inset-0 z-0'
      } ${className}`}
      style={{ background: fallbackGradient }}
    >
      {visual.video && (
        <>
          <img
            src={assetUrl(visual.video.poster)}
            alt={visual.video.caption ?? '背景氛围底图'}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-600"
            style={{
              opacity: dimmed ? 0.22 : mode === 'fullbleed' ? 0.88 : 0.94,
              filter: dimmed ? dimmedFilter : baseFilter,
            }}
          />
          {shouldMountVideo && (
            <video
              ref={videoRef}
              key={visual.video.mp4}
              src={assetUrl(visual.video.mp4)}
              poster={assetUrl(visual.video.poster)}
              muted
              autoPlay
              loop
              playsInline
              preload="metadata"
              onCanPlay={() => setVideoReady(true)}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-600"
              style={{
                opacity: videoReady ? (dimmed ? 0.24 : mode === 'fullbleed' ? 0.92 : 0.96) : 0,
                filter: dimmed ? dimmedFilter : baseFilter,
              }}
            />
          )}
        </>
      )}

      <div
        className="absolute inset-0 transition-opacity duration-600"
        style={{
          background: dimmed
            ? 'radial-gradient(circle at 52% 50%, rgba(5, 7, 15, 0.62) 0%, rgba(4, 6, 12, 0.94) 84%)'
            : mode === 'fullbleed'
              ? fullbleedVeil
              : `${visual.scrim}, linear-gradient(180deg, rgba(5,7,15,0.52) 0%, rgba(5,7,15,0) 22%, rgba(5,7,15,0) 76%, rgba(5,7,15,0.58) 100%)`,
        }}
      />
    </div>
  );
}
