import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  Box,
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
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';
import { getEmblemUrl, getLogoAssets } from '../utils/artPack';

interface AtlasMenuProps {
  open: boolean;
  onClose: () => void;
}

const SKY_ISMS = [
  { id: 'existentialism', title: '存在主义', sub: '存在先于本质 · 自由、荒诞与本真性' },
  { id: 'stoicism', title: '斯多葛主义', sub: '控制二分法 · 德性与内心安宁' },
  { id: 'nihilism', title: '虚无主义', sub: '价值重估 · 从意义的崩塌走向创造' },
];

const SEA_ISMS = [
  { id: 'psychoanalysis', title: '精神分析', sub: '潜意识冰山 · 梦、防御机制与欲望' },
  { id: 'positive-psychology', title: '积极心理学', sub: '心流、PERMA 幸福与优势品格' },
  { id: 'behaviorism', title: '行为主义', sub: '条件反射、强化机制与习惯塑形' },
];

const INSTRUMENT_TOOLS = [
  { to: '/universe', label: '全景星海', hint: '双界星桥与索引', icon: Compass },
  { to: '/lab', label: '思想实验', hint: '六站直觉坐标测评', icon: FlaskConical },
  { to: '/lab?mode=installations', label: '6 座 3D 思想装置', hint: '六大主义交互式 3D 铜版画装置', icon: Box },
  { to: '/lab?mode=classics', label: '3D 经典实验', hint: '巴甫洛夫 · 米尔格拉姆 · 霍桑', icon: FlaskConical },
  { to: '/my-stars', label: '我的星座', hint: '已点亮星轨与设置', icon: Sparkles },
  { to: '/timeline', label: '人物时间轴', hint: '思想家脉络谱系', icon: History },
  { to: '/cinema', label: '主义影单', hint: '24 部影片与场景解读', icon: Film },
  { to: '/books', label: '原典书架', hint: '核心著作与导读', icon: BookOpen },
  { to: '/compare', label: '概念对照', hint: '双节点并排比较', icon: GitCompare },
  { to: '/quiz', label: '测验与闪卡', hint: '自测与复习卡片', icon: Trophy },
  { to: '/quotes', label: '思想名句', hint: '原话摘录与出处', icon: Quote },
  { to: '/glossary', label: '术语词典', hint: '核心词条速查', icon: BookMarked },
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

  const logos = getLogoAssets();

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
      {/* Top Bar with art-pack logo.svg */}
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-6 py-5 md:px-10">
        <button
          type="button"
          onClick={() => go('/')}
          className="inline-flex cursor-pointer items-center gap-3.5 text-left"
        >
          <img
            src={logos.full}
            alt="星空心灵"
            className="h-11 w-auto select-none"
            draggable={false}
          />
          <span className="hidden border-l border-[var(--border-subtle)] pl-3.5 text-[14px] text-[var(--text-muted)] sm:inline">
            全站思想索引目录
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭目录"
          data-testid="atlas-menu-close-btn"
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="hairline mx-auto max-w-[1280px]" />

      {/* Three-column Editorial Directory */}
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 gap-10 px-6 py-10 md:grid-cols-3 md:gap-12 md:px-10 md:py-12">
        {/* Column 1: Sky Philosophy */}
        <section>
          <div className="mb-3 flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>第一域 · 哲学</span>
          </div>
          <h2 className="font-serif-display mb-6 text-[24px] font-semibold text-[var(--text-primary)]">
            哲学星空
          </h2>
          <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {SKY_ISMS.map((item) => {
              const active = pathname.includes(`/sky/${item.id}`);
              const emblem = getEmblemUrl(item.id, 28);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(`/sky/${item.id}`)}
                  className="group flex w-full cursor-pointer items-start gap-3.5 py-5 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  {emblem && (
                    <img
                      src={emblem}
                      alt=""
                      aria-hidden="true"
                      className="mt-1 h-7 w-7 shrink-0 opacity-85"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <span
                      className={`font-serif-display block text-[20px] font-semibold transition ${
                        active
                          ? 'text-[var(--accent-gold-light)]'
                          : 'text-[var(--text-primary)] group-hover:text-[var(--accent-gold-light)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="mt-1.5 block text-[14px] text-[var(--text-secondary)]">
                      {item.sub}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 2: Sea Psychology */}
        <section>
          <div className="mb-3 flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
            <Waves className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>第二域 · 心理学</span>
          </div>
          <h2 className="font-serif-display mb-6 text-[24px] font-semibold text-[var(--text-primary)]">
            心理学深海
          </h2>
          <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
            {SEA_ISMS.map((item) => {
              const active = pathname.includes(`/sea/${item.id}`);
              const emblem = getEmblemUrl(item.id, 28);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(`/sea/${item.id}`)}
                  className="group flex w-full cursor-pointer items-start gap-3.5 py-5 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  {emblem && (
                    <img
                      src={emblem}
                      alt=""
                      aria-hidden="true"
                      className="mt-1 h-7 w-7 shrink-0 opacity-85"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <span
                      className={`font-serif-display block text-[20px] font-semibold transition ${
                        active
                          ? 'text-[var(--accent-gold-light)]'
                          : 'text-[var(--text-primary)] group-hover:text-[var(--accent-gold-light)]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="mt-1.5 block text-[14px] text-[var(--text-secondary)]">
                      {item.sub}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 3: Instruments & Tools */}
        <section>
          <div className="mb-3 flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
            <Compass className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>专题与工具</span>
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
                  onMouseEnter={() => {
                    if (tool.to === '/universe') {
                      void dataProvider.getUniverse();
                      void import('../pages/UniversePage');
                    } else if (tool.to.startsWith('/lab')) {
                      void import('../pages/LabPage');
                    }
                  }}
                  onClick={() => go(tool.to)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-3 py-3 text-left transition hover:bg-[var(--bg-hover)]"
                >
                  <span className="inline-flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        active
                          ? 'text-[var(--accent-gold)]'
                          : 'text-[var(--text-muted)] group-hover:text-[var(--accent-gold-light)]'
                      }`}
                      strokeWidth={1.5}
                    />
                    <span
                      className={`text-[15px] ${
                        active ? 'font-medium text-[var(--accent-gold-light)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {tool.label}
                    </span>
                  </span>
                  <span className="text-[14px] text-[var(--text-muted)]">{tool.hint}</span>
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
