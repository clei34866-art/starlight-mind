import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { WorldId } from '@starlight/schema';
import { hasWebGLSupport } from '../utils/webglSupport';
import {
  computeDiveMeta,
  createDiveParticles,
  easeInOutCubic,
  renderDiveFrame,
  type DiveFrameMeta,
  type DiveParticle,
} from './art';

const LazyDiveTransition3D = lazy(() => import('../three/dive/DiveTransition3D'));

interface ActiveDive {
  targetWorld: WorldId;
  reduced: boolean;
  fromP: number;
  toP: number;
}

const DIVE_DURATION_MS = 1450;

/**
 * 路由驱动的双界下潜 / 上浮转场（项目书 §6.1）
 * 复用 art-pack v1.5.1 `dive-transition` 纯渲染函数 render(p)：
 * - 星空紫蓝（#0A0F24→#1B2350）↔ 深海青绿（#04141C→#0B3D44），1.2s easeInOutCubic
 * - 70 颗金色四角星在穿越水线时化作上浮气泡
 * - 开启「减少动态效果」时降级为快速淡入淡出
 */
export function WorldTransition() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(0);
  const particlesRef = useRef<DiveParticle[]>(createDiveParticles(70));
  const activeRef = useRef(false);
  const rafRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const [dive, setDive] = useState<ActiveDive | null>(null);
  const [meta, setMeta] = useState<DiveFrameMeta>(() => computeDiveMeta(0));
  const [overlayOpacity, setOverlayOpacity] = useState(0);
  const [use3D, setUse3D] = useState(() => hasWebGLSupport());

  const clearScheduled = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    const startTransition = (targetWorld: WorldId, destination: string) => {
      if (activeRef.current) return;
      activeRef.current = true;
      clearScheduled();

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const toP = targetWorld === 'sea' ? 1 : 0;
      const fromP = targetWorld === 'sea' ? 0 : 1;

      if (reduced) {
        setDive({ targetWorld, reduced: true, fromP: toP, toP });
        setMeta(computeDiveMeta(toP));
        setOverlayOpacity(1);
        timersRef.current.push(
          window.setTimeout(() => {
            navigate(destination);
          }, 90),
          window.setTimeout(() => {
            setOverlayOpacity(0);
          }, 160),
          window.setTimeout(() => {
            setDive(null);
            activeRef.current = false;
          }, 280),
        );
        return;
      }

      setDive({ targetWorld, reduced: false, fromP, toP });
      progressRef.current = fromP;
      setMeta(computeDiveMeta(fromP));
      setOverlayOpacity(1);

      let navigated = false;
      const startTime = performance.now();

      const tick = (now: number) => {
        const rawT = Math.min(1, (now - startTime) / DIVE_DURATION_MS);
        const eased = easeInOutCubic(rawT);
        const p = fromP + (toP - fromP) * eased;
        progressRef.current = p;

        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const w = window.innerWidth;
            const h = window.innerHeight;
            if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
              canvas.width = Math.floor(w * dpr);
              canvas.height = Math.floor(h * dpr);
              canvas.style.width = `${w}px`;
              canvas.style.height = `${h}px`;
            }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const nextMeta = renderDiveFrame(ctx, p, {
              width: w,
              height: h,
              timeMs: now,
              particles: particlesRef.current,
              reducedMotion: false,
            });
            setMeta(nextMeta);
          }
        } else {
          setMeta(computeDiveMeta(p));
        }

        if (!navigated && rawT >= 0.5) {
          navigated = true;
          navigate(destination);
        }

        if (rawT < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          setOverlayOpacity(0);
          timersRef.current.push(
            window.setTimeout(() => {
              setDive(null);
              activeRef.current = false;
            }, 260),
          );
        }
      };

      rafRef.current = requestAnimationFrame(tick);
    };

    const onCustomTransition = (e: Event) => {
      const ce = e as CustomEvent<{
        targetWorld: WorldId;
        destination: string;
        handled?: boolean;
      }>;
      if (!ce.detail) return;
      ce.detail.handled = true;
      startTransition(ce.detail.targetWorld, ce.detail.destination);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowUp' && !pathnameRef.current.startsWith('/sky')) {
        e.preventDefault();
        startTransition('sky', '/sky/existentialism');
      } else if (e.key === 'ArrowDown' && !pathnameRef.current.startsWith('/sea')) {
        e.preventDefault();
        startTransition('sea', '/sea/psychoanalysis');
      }
    };

    window.addEventListener('starlight:world-transition', onCustomTransition);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('starlight:world-transition', onCustomTransition);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate]);

  useEffect(() => () => clearScheduled(), []);

  if (!dive) return null;

  return (
    <div
      data-testid="world-transition-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden transition-opacity duration-300 ease-[var(--ease-standard)]"
      style={{
        opacity: overlayOpacity,
        background: meta.backgroundCss,
      }}
    >
      {!dive.reduced && (
        use3D ? (
          <Suspense fallback={null}>
            <LazyDiveTransition3D
              progressRef={progressRef}
              direction={dive.targetWorld === 'sea' ? 'dive' : 'rise'}
              onWebGLUnavailable={() => setUse3D(false)}
            />
          </Suspense>
        ) : (
          <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
        )
      )}
      <div
        className="relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center"
        style={{ opacity: meta.titleOpacity }}
      >
        <div className="font-serif-display text-[48px] font-normal tracking-[0.32em] text-[var(--text-primary)] drop-shadow-[0_0_24px_rgba(217,164,65,0.35)]">
          {meta.title}
        </div>
        <div className="mt-5 text-[15px] tracking-[0.22em] text-[var(--text-secondary)]">
          {meta.subtitle}
        </div>
      </div>
    </div>
  );
}
