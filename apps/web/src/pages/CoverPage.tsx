import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Compass, FlaskConical, Sparkles } from 'lucide-react';
import type { Manifest } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { Button, Tooltip } from '../ui';
import { assetUrl } from '../utils/assetUrl';

interface CoverPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const FALLBACK_SKY = [
  {
    id: 'stoicism',
    title: '斯多葛主义',
    summary: '在风暴之中守住内在判断主权，区分可控与不可控。',
    estimatedMinutes: 25,
  },
  {
    id: 'existentialism',
    title: '存在主义',
    summary: '存在先于本质：人在无预设剧本的世界亲手定义自己。',
    estimatedMinutes: 30,
  },
  {
    id: 'nihilism',
    title: '虚无主义',
    summary: '凝视旧意义退场之后的虚空，重估一切价值的起点。',
    estimatedMinutes: 25,
  },
];

const FALLBACK_SEA = [
  {
    id: 'behaviorism',
    title: '行为主义',
    depthLabel: '0–50m 浅滩',
    summary: '从刺激、反应与强化程序拆解可观测的习惯回路。',
    estimatedMinutes: 20,
  },
  {
    id: 'positive-psychology',
    title: '积极心理学',
    depthLabel: '50–200m 阳光层',
    summary: '研究心流、品格优势与让人蓬勃生长的实证条件。',
    estimatedMinutes: 25,
  },
  {
    id: 'psychoanalysis',
    title: '精神分析',
    depthLabel: '1000m+ 深海',
    summary: '潜入意识水面之下，辨认潜意识冲突、梦与防御机制。',
    estimatedMinutes: 30,
  },
];

export function CoverPage({ manifest, onOpenSearch }: CoverPageProps) {
  const navigate = useNavigate();
  const scrollLockRef = useRef(false);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (scrollLockRef.current || Math.abs(e.deltaY) < 28) return;
      scrollLockRef.current = true;
      if (e.deltaY < 0) {
        navigate('/sky/existentialism');
      } else {
        navigate('/sea/psychoanalysis');
      }
      window.setTimeout(() => {
        scrollLockRef.current = false;
      }, 650);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (touchStartYRef.current === null || scrollLockRef.current) return;
      const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
      const delta = endY - touchStartYRef.current;
      touchStartYRef.current = null;
      if (Math.abs(delta) < 56) return;
      scrollLockRef.current = true;
      if (delta > 0) {
        navigate('/sky/existentialism');
      } else {
        navigate('/sea/psychoanalysis');
      }
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [navigate]);

  const skyIsms =
    manifest?.isms.filter((i) => i.world === 'sky') ?? FALLBACK_SKY;
  const seaIsms =
    manifest?.isms.filter((i) => i.world === 'sea') ?? FALLBACK_SEA;

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-[var(--bg-sky)] text-[var(--text-primary)]">
      {/* Upper 50% Backdrop Layer: Sky Hemisphere with Constellation Geometry */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
        style={{
          background:
            'radial-gradient(ellipse 72% 85% at 50% 24%, rgba(228, 179, 99, 0.10), transparent 72%), linear-gradient(180deg, #050814 0%, #070B1A 100%)',
        }}
      >
        {/* Lightweight Constellation SVG aligned to the 3 Philosophy Isms */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 400"
          preserveAspectRatio="none"
          className="pointer-events-none h-full w-full opacity-55"
        >
          <polyline
            points="220,220 290,150 380,185 450,120"
            fill="none"
            stroke="rgba(228, 179, 99, 0.25)"
            strokeWidth="1"
          />
          <polyline
            points="540,140 600,95 660,155"
            fill="none"
            stroke="rgba(228, 179, 99, 0.30)"
            strokeWidth="1"
          />
          <polyline
            points="780,190 870,130 960,175 1030,115"
            fill="none"
            stroke="rgba(203, 184, 255, 0.24)"
            strokeWidth="1"
          />
          {[
            [220, 220],
            [290, 150],
            [380, 185],
            [540, 140],
            [600, 95],
            [660, 155],
            [870, 130],
            [960, 175],
          ].map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={idx % 2 === 0 ? 2.2 : 1.5}
              fill="#e4b363"
              className="animate-twinkle"
            />
          ))}
        </svg>
      </div>

      {/* Lower 50% Backdrop Layer: Sea Hemisphere with Static WebP Poster */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 overflow-hidden"
        style={{
          background: 'linear-gradient(180deg, #061A27 0%, #04131C 58%, #020A10 100%)',
        }}
      >
        <img
          src={assetUrl('/media/wallpapers/psychoanalysis-poster.webp')}
          alt="深海冰山静态底图"
          className="h-full w-full object-cover object-bottom opacity-35 mix-blend-screen"
          style={{
            maskImage: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 36%, rgba(0,0,0,0.65) 100%)',
            WebkitMaskImage:
              'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.85) 36%, rgba(0,0,0,0.65) 100%)',
          }}
        />
      </div>

      {/* Horizon Hairline Backdrop — broken cleanly at center title */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 items-center">
        <div
          className="h-px flex-1"
          style={{
            background:
              'linear-gradient(90deg, rgba(92,225,230,0.04) 0%, rgba(228,179,99,0.45) 85%, transparent 100%)',
          }}
        />
        <div className="w-[clamp(220px,38vw,480px)] shrink-0" />
        <div
          className="h-px flex-1"
          style={{
            background:
              'linear-gradient(270deg, rgba(92,225,230,0.04) 0%, rgba(92,225,230,0.45) 85%, transparent 100%)',
          }}
        />
      </div>

      <TopHudBar mode="cover" onOpenSearch={onOpenSearch} />

      {/* Normal-flow 5-band stacked foreground (zero overlap on desktop & mobile) */}
      <div className="relative z-20 mx-auto flex min-h-screen w-full max-w-[1160px] flex-col items-center justify-between gap-6 px-4 pb-8 pt-20 md:pt-24">
        {/* Band 1: Sky scroll cue */}
        <button
          type="button"
          data-testid="enter-sky-btn"
          onClick={() => navigate('/sky/existentialism')}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] px-3 py-1.5 text-[14px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--accent-sky)]"
        >
          <ArrowUp className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
          <span>向上滚动 · 进入哲学星空</span>
        </button>

        {/* Band 2: 3 Philosophy Isms (Sky) */}
        <div className="flex flex-wrap items-center justify-center gap-4 md:gap-12">
          {skyIsms.map((ism) => (
            <Tooltip
              key={ism.id}
              placement="bottom"
              content={
                <div className="space-y-1">
                  <div className="font-medium text-[var(--accent-sky)]">
                    约 {ism.estimatedMinutes ?? 25} 分钟阅读
                  </div>
                  <div className="text-[var(--text-secondary)]">{ism.summary}</div>
                </div>
              }
            >
              <button
                type="button"
                data-testid={`cover-sky-${ism.id}`}
                onClick={() => navigate(`/sky/${ism.id}`)}
                className="group inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[8px] px-3 py-1.5 text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]/70"
              >
                <span className="h-2 w-2 rounded-full bg-[var(--accent-sky)]" />
                <span className="font-serif-display text-[19px] font-semibold tracking-wide group-hover:text-[var(--accent-sky)] md:text-[20px]">
                  {ism.title}
                </span>
              </button>
            </Tooltip>
          ))}
        </div>

        {/* Band 3: Center Hero Title & CTA Block (guaranteed generous breathing room) */}
        <div className="w-full max-w-2xl py-4 text-center md:py-8">
          {/* Only English eyebrow site-wide per Design System 3.3 */}
          <div className="text-[12px] uppercase tracking-[0.22em] text-[var(--text-secondary)]">
            Philosophy Sky × Psychology Sea
          </div>
          <h1 className="font-serif-display mt-3 pl-[0.18em] text-[48px] font-bold leading-none tracking-[0.18em] text-[var(--text-primary)] md:text-[72px]">
            星空心灵
          </h1>
          <p className="mt-4 text-[15px] text-[var(--text-secondary)] md:text-[17px]">
            哲学在星空，心理学在深海 · 一张可以「走进去」的思想地图
          </p>

          {/* Single Primary CTA + Exploration shortcuts */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              variant="primary"
              world="sky"
              size="lg"
              data-testid="cover-primary-cta"
              leftIcon={<Sparkles className="h-4 w-4" strokeWidth={1.5} />}
              onClick={() => navigate('/sky/existentialism')}
            >
              进入星海
            </Button>
            <Button
              variant="text"
              size="md"
              data-testid="cover-enter-universe"
              leftIcon={<Compass className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />}
              onClick={() => navigate('/universe')}
            >
              全景 3D
            </Button>
            <Button
              variant="text"
              size="md"
              data-testid="cover-enter-lab"
              leftIcon={<FlaskConical className="h-4 w-4 text-[var(--accent-sea)]" strokeWidth={1.5} />}
              onClick={() => navigate('/lab')}
            >
              做个思想小实验
            </Button>
          </div>
        </div>

        {/* Band 4: 3 Psychology Isms (Sea) */}
        <div className="flex flex-wrap items-center justify-center gap-4 md:gap-12">
          {seaIsms.map((ism) => {
            const depthHint =
              'visual' in ism && ism.visual?.depthMeters
                ? ism.visual.depthMeters
                : 'depthLabel' in ism
                  ? ism.depthLabel
                  : '深海心理';
            return (
              <Tooltip
                key={ism.id}
                placement="top"
                content={
                  <div className="space-y-1">
                    <div className="font-medium text-[var(--accent-sea)]">
                      {depthHint} · 约 {ism.estimatedMinutes ?? 25} 分钟阅读
                    </div>
                    <div className="text-[var(--text-secondary)]">{ism.summary}</div>
                  </div>
                }
              >
                <button
                  type="button"
                  data-testid={`cover-sea-${ism.id}`}
                  onClick={() => navigate(`/sea/${ism.id}`)}
                  className="group inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[8px] px-3 py-1.5 text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)]/70"
                >
                  <span className="h-2 w-2 rounded-full bg-[var(--accent-sea)]" />
                  <span className="font-serif-display text-[19px] font-semibold tracking-wide group-hover:text-[var(--accent-sea)] md:text-[20px]">
                    {ism.title}
                  </span>
                </button>
              </Tooltip>
            );
          })}
        </div>

        {/* Band 5: Sea scroll cue */}
        <button
          type="button"
          data-testid="enter-sea-btn"
          onClick={() => navigate('/sea/psychoanalysis')}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] px-3 py-1.5 text-[14px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--accent-sea)]"
        >
          <ArrowDown className="h-4 w-4 text-[var(--accent-sea)]" strokeWidth={1.5} />
          <span>向下潜入 · 心理学深海</span>
        </button>
      </div>
    </main>
  );
}
