import { useEffect, useRef, useState } from 'react';
import type { VisualConfig } from '@starlight/schema';
import { assetUrl } from '../utils/assetUrl';

interface WallpaperStageProps {
  visual: VisualConfig;
  dimmed?: boolean;
  variant?: 'fullscreen' | 'contained';
  className?: string;
}

export function WallpaperStage({
  visual,
  dimmed = false,
  variant = 'fullscreen',
  className = '',
}: WallpaperStageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [idleAllowed, setIdleAllowed] = useState(false);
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
  }, [visual.video?.mp4]);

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
      ? `radial-gradient(ellipse 80% 70% at 72% 28%, ${visual.palette.secondary}, ${visual.palette.primary} 74%)`
      : `radial-gradient(ellipse 75% 65% at 70% 35%, ${visual.palette.secondary}, ${visual.palette.primary} 76%)`;

  const baseFilter = visual.videoFilter ?? 'contrast(1.04) brightness(0.95)';
  const dimmedFilter = `${visual.videoFilter ? `${visual.videoFilter} ` : ''}brightness(0.72) saturate(0.85) blur(1.5px)`;

  const shouldMountVideo = Boolean(visual.video && idleAllowed && !reducedMotion && desktopWide);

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
              opacity: dimmed ? 0.22 : 0.94,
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
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
              style={{
                opacity: videoReady ? (dimmed ? 0.24 : 0.96) : 0,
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
            ? 'radial-gradient(circle at 52% 50%, rgba(6, 10, 20, 0.62) 0%, rgba(4, 6, 13, 0.94) 84%)'
            : `${visual.scrim}, linear-gradient(180deg, rgba(5,7,14,0.52) 0%, rgba(5,7,14,0) 22%, rgba(5,7,14,0) 76%, rgba(5,7,14,0.58) 100%)`,
        }}
      />
    </div>
  );
}
