import { useCallback, useEffect, useRef, useState } from 'react';
import { getEmblemUrl, getLogoAssets } from '../../utils/artPack';

const svgTextCache = new Map<string, string>();
const svgPendingCache = new Map<string, Promise<string>>();

function fetchSvgText(url: string): Promise<string> {
  const cached = svgTextCache.get(url);
  if (cached) return Promise.resolve(cached);
  const pending = svgPendingCache.get(url);
  if (pending) return pending;

  const p = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    })
    .then((text) => {
      svgTextCache.set(url, text);
      svgPendingCache.delete(url);
      return text;
    })
    .catch((err) => {
      svgPendingCache.delete(url);
      throw err;
    });
  svgPendingCache.set(url, p);
  return p;
}

function isFilledCircle(el: Element): boolean {
  const fill = el.getAttribute('fill');
  return Boolean(fill && fill !== 'none');
}

function measureStrokeLength(el: Element): number {
  const geom = el as SVGGeometryElement;
  if (typeof geom.getTotalLength === 'function') {
    try {
      const len = geom.getTotalLength();
      if (len && Number.isFinite(len)) return len;
    } catch {
      // Fallback below
    }
  }
  if (el.tagName.toLowerCase() === 'circle') {
    const r = Number.parseFloat(el.getAttribute('r') || '0') || 0;
    return 2 * Math.PI * r;
  }
  return 0;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

export interface UseEmblemDrawOptions {
  /** 'mark' for brand mark-star-wave, or one of the 6 ism ids */
  ismId: string;
  /** Render width/height in px. >= 160 automatically uses -hero.svg per §6.1 */
  size: number;
  duration?: number;
  stagger?: number;
  delay?: number;
  /** Change this key to replay animation (e.g. route change) */
  playKey?: string | number;
  autoPlay?: boolean;
}

/**
 * Art-Pack v1.5.1 徽章描线动画 Hook（移植自 demos/emblem-draw.js）
 * - 所有 SVG 路径严格经由 artPack.ts 读取 assets-manifest.json
 * - 运行时以 getTotalLength() 测量每条路径长度并执行 stroke-dashoffset 描线
 * - 遵循 prefers-reduced-motion 直接显示完成态
 */
export function useEmblemDraw({
  ismId,
  size,
  duration = 950,
  stagger = 160,
  delay = 120,
  playKey,
  autoPlay = true,
}: UseEmblemDrawOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [drawn, setDrawn] = useState(false);

  const emblemUrl = (() => {
    if (ismId === 'mark') {
      const logos = getLogoAssets();
      return size >= 160 ? logos.markHero : logos.mark;
    }
    return getEmblemUrl(ismId, size);
  })();

  useEffect(() => {
    if (!emblemUrl) {
      setSvgMarkup(null);
      return;
    }
    let cancelled = false;
    void fetchSvgText(emblemUrl)
      .then((markup) => {
        if (!cancelled) setSvgMarkup(markup);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup(null);
      });
    return () => {
      cancelled = true;
    };
  }, [emblemUrl]);

  const replay = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const svg = container.querySelector('svg');
    if (!svg) return;

    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.style.width = `${size}px`;
    svg.style.height = `${size}px`;
    svg.classList.add('emblem-draw');

    const allEls = Array.from(svg.querySelectorAll('path, circle'));
    const paths = allEls.filter(
      (el) => el.tagName.toLowerCase() === 'path' || !isFilledCircle(el),
    ) as SVGElement[];
    const dots = allEls.filter(
      (el) => el.tagName.toLowerCase() === 'circle' && isFilledCircle(el),
    ) as SVGElement[];

    if (prefersReducedMotion()) {
      svg.classList.add('no-transition', 'is-drawn');
      paths.forEach((p) => {
        p.classList.add('draw-path');
        p.style.strokeDasharray = 'none';
        p.style.strokeDashoffset = '0';
      });
      dots.forEach((c) => {
        c.classList.add('draw-dot');
        c.style.opacity = '1';
      });
      setDrawn(true);
      return;
    }

    // Prepare / reset to hidden stroke state
    svg.classList.add('no-transition');
    svg.classList.remove('is-drawn');
    setDrawn(false);

    paths.forEach((p) => {
      const len = measureStrokeLength(p);
      p.dataset.drawLength = String(len);
      p.style.strokeDasharray = String(len);
      p.style.strokeDashoffset = String(len);
      p.style.setProperty('--path-delay', '0ms');
      p.classList.add('draw-path');
    });
    dots.forEach((c) => {
      c.style.opacity = '';
      c.style.setProperty('--dot-delay', '0ms');
      c.classList.add('draw-dot');
    });

    // Force layout flush before re-enabling transitions
    void svg.getBoundingClientRect();
    svg.classList.remove('no-transition');

    const total = delay + paths.length * stagger + duration;
    paths.forEach((p, idx) => {
      p.style.setProperty('--path-delay', `${delay + idx * stagger}ms`);
      p.style.transitionDuration = `${duration}ms`;
    });
    dots.forEach((c) => {
      c.style.setProperty('--dot-delay', `${Math.max(0, total - 320)}ms`);
    });

    void svg.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      paths.forEach((p) => {
        p.style.strokeDashoffset = '0';
      });
      svg.classList.add('is-drawn');
      setDrawn(true);
    });

    return () => cancelAnimationFrame(raf);
  }, [delay, duration, size, stagger]);

  useEffect(() => {
    if (!svgMarkup || !autoPlay) return;
    const cancel = replay();
    return () => {
      if (typeof cancel === 'function') cancel();
    };
  }, [svgMarkup, autoPlay, playKey, replay]);

  return {
    containerRef,
    svgMarkup,
    emblemUrl,
    drawn,
    replay,
  };
}
