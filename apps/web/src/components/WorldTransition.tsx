import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { WorldId } from '@starlight/schema';

interface TransitionState {
  active: boolean;
  targetWorld: WorldId;
  reduced: boolean;
  stage: 'enter' | 'flash' | 'exit';
}

export function WorldTransition() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  const [state, setState] = useState<TransitionState | null>(null);
  const timersRef = useRef<number[]>([]);
  const activeRef = useRef(false);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    const startTransition = (targetWorld: WorldId, destination: string) => {
      if (activeRef.current) return;
      activeRef.current = true;
      clearTimers();

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        setState({ active: true, targetWorld, reduced: true, stage: 'flash' });
        timersRef.current.push(
          window.setTimeout(() => {
            navigate(destination);
          }, 100),
          window.setTimeout(() => {
            setState(null);
            activeRef.current = false;
          }, 220),
        );
        return;
      }

      setState({ active: true, targetWorld, reduced: false, stage: 'enter' });
      timersRef.current.push(
        window.setTimeout(() => {
          setState({ active: true, targetWorld, reduced: false, stage: 'flash' });
          navigate(destination);
        }, 430),
        window.setTimeout(() => {
          setState({ active: true, targetWorld, reduced: false, stage: 'exit' });
        }, 620),
        window.setTimeout(() => {
          setState(null);
          activeRef.current = false;
        }, 920),
      );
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

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  if (!state?.active) return null;

  const goingToSea = state.targetWorld === 'sea';

  if (state.reduced) {
    return (
      <div
        data-testid="world-transition-overlay"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[70] transition-opacity duration-200"
        style={{ backgroundColor: goingToSea ? '#020d14' : '#05070f' }}
      />
    );
  }

  // Horizon crosses screen vertically: diving to sea sweeps bottom->top; ascending sweeps top->bottom
  const horizonTop =
    state.stage === 'enter'
      ? goingToSea
        ? '102%'
        : '-2%'
      : state.stage === 'flash'
        ? '50%'
        : goingToSea
          ? '-8%'
          : '108%';

  return (
    <div
      data-testid="world-transition-overlay"
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[70] overflow-hidden transition-opacity duration-300 ${
        state.stage === 'exit' ? 'opacity-0' : 'opacity-100'
      }`}
      style={{
        background: goingToSea
          ? 'linear-gradient(180deg, #05070f 0%, #03131e 50%, #020d14 100%)'
          : 'linear-gradient(180deg, #05070f 0%, #0a1024 50%, #020d14 100%)',
      }}
    >
      {/* Refracting Horizon Waterline */}
      <div
        className="absolute inset-x-0 transition-[top] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ top: horizonTop }}
      >
        <div
          className="h-px w-full transition-opacity duration-150"
          style={{
            background: goingToSea
              ? 'linear-gradient(90deg, transparent 0%, rgba(111,214,210,0.9) 35%, rgba(255,255,255,0.95) 50%, rgba(111,214,210,0.9) 65%, transparent 100%)'
              : 'linear-gradient(90deg, transparent 0%, rgba(242,196,109,0.9) 35%, rgba(255,255,255,0.95) 50%, rgba(242,196,109,0.9) 65%, transparent 100%)',
            boxShadow:
              state.stage === 'flash'
                ? goingToSea
                  ? '0 0 42px 8px rgba(111,214,210,0.55)'
                  : '0 0 42px 8px rgba(242,196,109,0.55)'
                : '0 0 18px 2px rgba(255,255,255,0.28)',
          }}
        />
        <div
          className="h-14 w-full"
          style={{
            background: goingToSea
              ? 'linear-gradient(180deg, rgba(111,214,210,0.16) 0%, transparent 100%)'
              : 'linear-gradient(180deg, rgba(242,196,109,0.16) 0%, transparent 100%)',
          }}
        />
      </div>

      {/* Subtle observatory label during crossing */}
      <div className="label-mono absolute inset-x-0 bottom-10 text-center text-[var(--text-muted)]">
        {goingToSea ? 'DIVING · PSYCHOLOGY SEA' : 'ASCENDING · PHILOSOPHY SKY'}
      </div>
    </div>
  );
}
