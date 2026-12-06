import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  Compass,
  Film,
  FlaskConical,
  GitCompare,
  History,
  Moon,
  Quote,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type { ThemeMode } from '@starlight/design-tokens';
import { ambientAudio } from '../audio/ambientAudio';
import { useUserStore } from '../store/useUserStore';

interface AtlasMenuProps {
  open: boolean;
  onClose: () => void;
}

const SKY_ISMS = [
  { id: 'existentialism', title: '存在主义', en: 'EXISTENTIALISM', sub: '存在先于本质 · 自由、荒诞与本真性' },
  { id: 'stoicism', title: '斯多葛主义', en: 'STOICISM', sub: '控制二分法 · 德性与内心安宁' },
  { id: 'nihilism', title: '虚无主义', en: 'NIHILISM', sub: '价值重估 · 从意义的崩塌走向创造' },
];

const SEA_ISMS = [
  { id: 'psychoanalysis', title: '精神分析', en: 'PSYCHOANALYSIS', sub: '潜意识冰山 · 梦、防御机制与欲望' },
  { id: 'positive-psychology', title: '积极心理学', en: 'POSITIVE PSYCHOLOGY', sub: '心流、PERMA 幸福与优势品格' },
  { id: 'behaviorism', title: '行为主义', en: 'BEHAVIORISM', sub: '条件反射、强化机制与习惯塑形' },
];

const INSTRUMENT_TOOLS = [
  { to: '/universe', label: '全景 3D 星海', en: '3D UNIVERSE', icon: Compass },
  { to: '/lab', label: '思想实验', en: 'THOUGHT LAB', icon: FlaskConical },
  { to: '/my-stars', label: '我的星座', en: 'CONSTELLATION', icon: Sparkles },
  { to: '/timeline', label: '人物时间轴', en: 'TIMELINE', icon: History },
  { to: '/cinema', label: '主义影单', en: 'CINEMA', icon: Film },
  { to: '/books', label: '原典书架', en: 'LIBRARY', icon: BookOpen },
  { to: '/compare', label: '概念对照', en: 'COMPARE', icon: GitCompare },
  { to: '/quiz', label: '测验与闪卡', en: 'QUIZ & SRS', icon: Trophy },
  { to: '/quotes', label: '思想名句', en: 'QUOTES', icon: Quote },
  { to: '/glossary', label: '术语词典', en: 'GLOSSARY', icon: BookMarked },
];

export function AtlasMenu({ open, onClose }: AtlasMenuProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const theme = useUserStore((s) => s.theme);
  const setTheme = useUserStore((s) => s.setTheme);
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  const handleSoundToggle = () => {
    const next = !ambientSoundEnabled;
    toggleAmbientSound();
    ambientAudio.setEnabled(next);
  };

  const themes: { id: ThemeMode; label: string }[] = [
    { id: 'auto', label: '跟随双界' },
    { id: 'sky', label: '星空紫蓝' },
    { id: 'sea', label: '深海青绿' },
    { id: 'nihilism', label: '虚无深空' },
  ];

  return (
    <div
      data-testid="atlas-menu-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="星空心灵全站目录"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[var(--bg-canvas)]/96 text-[var(--text-primary)] backdrop-blur-2xl"
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-6 py-5 md:px-10">
        <button
          type="button"
          onClick={() => go('/')}
          className="inline-flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="h-2 w-2 rounded-full bg-[var(--star)] glow-star" />
          <span className="font-serif-display text-[17px] font-semibold tracking-wider text-[var(--text-primary)]">
            星空心灵
          </span>
          <span className="label-mono ml-2 hidden text-[var(--text-muted)] sm:inline">
            INDEX · OBSERVATORY CATALOG
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭目录"
          data-testid="atlas-menu-close-btn"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="hairline mx-auto max-w-[1280px]" />

      {/* Three-column Editorial Directory */}
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 gap-10 px-6 py-10 md:grid-cols-3 md:gap-12 md:px-10 md:py-14">
        {/* Column 1: Sky Philosophy */}
        <section>
          <div className="mb-6 flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[var(--star)]" strokeWidth={1.5} />
            <span className="label-mono text-[var(--star)]">01 · PHILOSOPHY SKY</span>
          </div>
          <h2 className="font-serif-display mb-6 text-[24px] font-semibold text-[var(--text-primary)]">
            哲学星空
          </h2>
          <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {SKY_ISMS.map((item) => {
              const active = pathname.includes(`/sky/${item.id}`);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(`/sky/${item.id}`)}
                  className="group flex w-full cursor-pointer flex-col py-5 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-serif-display text-[22px] font-semibold transition ${
                        active
                          ? 'text-[var(--star)]'
                          : 'text-[var(--text-primary)] group-hover:text-[var(--star)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="label-mono text-[var(--text-muted)]">{item.en}</span>
                  </div>
                  <span className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{item.sub}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 2: Sea Psychology */}
        <section>
          <div className="mb-6 flex items-center gap-2">
            <Waves className="h-3.5 w-3.5 text-[var(--accent-sea)]" strokeWidth={1.5} />
            <span className="label-mono text-[var(--accent-sea)]">02 · PSYCHOLOGY SEA</span>
          </div>
          <h2 className="font-serif-display mb-6 text-[24px] font-semibold text-[var(--text-primary)]">
            心理学深海
          </h2>
          <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {SEA_ISMS.map((item) => {
              const active = pathname.includes(`/sea/${item.id}`);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(`/sea/${item.id}`)}
                  className="group flex w-full cursor-pointer flex-col py-5 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      className={`font-serif-display text-[22px] font-semibold transition ${
                        active
                          ? 'text-[var(--accent-sea)]'
                          : 'text-[var(--text-primary)] group-hover:text-[var(--accent-sea)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="label-mono text-[var(--text-muted)]">{item.en}</span>
                  </div>
                  <span className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{item.sub}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 3: Instruments & Tools */}
        <section>
          <div className="mb-6 flex items-center gap-2">
            <Compass className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span className="label-mono text-[var(--text-muted)]">03 · INSTRUMENTS</span>
          </div>
          <h2 className="font-serif-display mb-6 text-[24px] font-semibold text-[var(--text-primary)]">
            观测工具与专题
          </h2>
          <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {INSTRUMENT_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = pathname === tool.to;
              return (
                <button
                  key={tool.to}
                  type="button"
                  onClick={() => go(tool.to)}
                  className="group flex w-full cursor-pointer items-center justify-between py-3 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? 'text-[var(--star)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span
                      className={`text-[15px] ${
                        active ? 'text-[var(--star)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {tool.label}
                    </span>
                  </span>
                  <span className="label-mono text-[var(--text-muted)]">{tool.en}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Preferences Strip */}
      <div className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-5 md:px-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-[14px] text-[var(--text-muted)]">底色主题</span>
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`menu-theme-${t.id}`}
                onClick={() => setTheme(t.id)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] px-3.5 text-[14px] transition ${
                  theme === t.id
                    ? 'bg-[var(--accent-gold)] font-medium text-[var(--text-on-accent)]'
                    : 'border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.id === 'auto' ? (
                  <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              data-testid="sound-toggle-btn"
              onClick={handleSoundToggle}
              className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-4 text-[14px] transition ${
                ambientSoundEnabled
                  ? 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              {ambientSoundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>{ambientSoundEnabled ? '氛围声：开启' : '氛围声：静音'}</span>
            </button>

            <button
              type="button"
              onClick={() => go('/')}
              className="cursor-pointer text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              返回封面
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
