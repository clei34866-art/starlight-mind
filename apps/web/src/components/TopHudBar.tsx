import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Compass,
  Film,
  FlaskConical,
  GitCompare,
  History,
  Menu,
  Moon,
  Quote,
  Search,
  Sparkles,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import type { WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';
import { ambientAudio } from '../audio/ambientAudio';
import { useUserStore } from '../store/useUserStore';
import { Button, IconButton, Kbd } from '../ui';

interface TopHudBarProps {
  mode: 'cover' | 'hero' | 'universe' | 'lab' | 'subpage';
  activeWorld?: WorldId;
  onOpenSearch: () => void;
}

const EXPLORE_LINKS = [
  { to: '/books', label: '原典书架', icon: BookOpen },
  { to: '/compare', label: '概念与主义对照', icon: GitCompare },
  { to: '/timeline', label: '人物时间线与谱系', icon: History },
  { to: '/cinema', label: '主义影单与场景', icon: Film },
  { to: '/quiz', label: '自测与间隔闪卡', icon: Trophy },
  { to: '/quotes', label: '思想名句墙', icon: Quote },
  { to: '/glossary', label: '核心术语词典', icon: BookMarked },
  { to: '/my-stars', label: '个人星图与导出', icon: Sparkles },
];

export function TopHudBar({ mode, activeWorld, onOpenSearch }: TopHudBarProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);
  const theme = useUserStore((s) => s.theme);
  const setTheme = useUserStore((s) => s.setTheme);

  const [menuOpen, setMenuOpen] = useState(false);

  const handleSoundToggle = () => {
    const next = !ambientSoundEnabled;
    toggleAmbientSound();
    ambientAudio.setEnabled(next);
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['sky', 'sea', 'paper'];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]);
  };

  return (
    <header
      className={`pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 px-4 py-3 md:px-8 md:py-4 ${
        mode !== 'cover'
          ? 'bg-gradient-to-b from-[var(--bg-canvas)]/92 via-[var(--bg-canvas)]/72 to-transparent'
          : ''
      }`}
    >
      {/* Left Navigation Cluster */}
      <div className="pointer-events-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
        {mode === 'cover' ? (
          <div className="flex items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 px-3 py-1.5 text-[13px] text-[var(--text-primary)] backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
            <span className="font-serif-display font-semibold tracking-wide">星空心灵</span>
          </div>
        ) : (
          <>
            <Button
              variant="secondary"
              world="neutral"
              size="sm"
              aria-label="返回封面"
              leftIcon={<ArrowLeft className="h-4 w-4" strokeWidth={1.5} />}
              onClick={() => navigate('/')}
            >
              <span className="hidden sm:inline">封面</span>
            </Button>

            <div className="hidden items-center rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-1 backdrop-blur-md sm:inline-flex">
              <button
                type="button"
                onClick={() => navigate('/sky/existentialism')}
                className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2.5 text-[13px] transition ${
                  activeWorld === 'sky'
                    ? 'bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-sky)]" strokeWidth={1.5} />
                <span>星空·哲学</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/sea/psychoanalysis')}
                className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2.5 text-[13px] transition ${
                  activeWorld === 'sea'
                    ? 'bg-[var(--accent-sea-soft)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Waves className="h-3.5 w-3.5 text-[var(--accent-sea)]" strokeWidth={1.5} />
                <span>深海·心理</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right Action Cluster */}
      <div className="pointer-events-auto relative flex shrink-0 items-center gap-2 whitespace-nowrap">
        <div className="hidden items-center gap-2 lg:flex">
          <Button
            variant={mode === 'universe' ? 'primary' : 'secondary'}
            world="sky"
            size="sm"
            data-testid="hud-universe-btn"
            leftIcon={<Compass className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => navigate('/universe')}
          >
            全景 3D
          </Button>
          <Button
            variant={mode === 'lab' ? 'primary' : 'secondary'}
            world="sea"
            size="sm"
            data-testid="hud-lab-btn"
            leftIcon={<FlaskConical className="h-4 w-4" strokeWidth={1.5} />}
            onClick={() => navigate('/lab')}
          >
            思想实验
          </Button>
        </div>

        {/* Desktop Search Pill */}
        <Button
          variant="secondary"
          world="neutral"
          size="sm"
          data-testid="open-search-btn"
          aria-label="打开站内搜索"
          onClick={onOpenSearch}
          leftIcon={<Search className="h-4 w-4" strokeWidth={1.5} />}
        >
          <span className="hidden sm:inline">搜索</span>
          <Kbd className="hidden md:inline-flex">Ctrl+K</Kbd>
        </Button>

        {/* Theme Switcher */}
        <IconButton
          aria-label={`切换主题皮肤（当前：${theme === 'paper' ? '纸质阅读' : theme === 'sea' ? '深海' : '星空'}）`}
          size="sm"
          data-testid="theme-toggle-btn"
          onClick={cycleTheme}
          title={theme === 'paper' ? '当前：纸质浅色主题' : theme === 'sea' ? '当前：深海主题' : '当前：星空主题'}
        >
          {theme === 'paper' ? (
            <Sun className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </IconButton>

        {/* Single Audio Mute Switch */}
        <IconButton
          aria-label={ambientSoundEnabled ? '静音氛围声' : '开启氛围声'}
          size="sm"
          active={ambientSoundEnabled}
          data-testid="sound-toggle-btn"
          aria-pressed={ambientSoundEnabled}
          onClick={handleSoundToggle}
        >
          {ambientSoundEnabled ? (
            <Volume2 className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
          ) : (
            <VolumeX className="h-4 w-4" strokeWidth={1.5} />
          )}
        </IconButton>

        {/* Explore Hub / Mobile Drawer Trigger */}
        <IconButton
          aria-label="打开全站学习工具导航"
          size="sm"
          active={menuOpen}
          data-testid="nav-menu-btn"
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
        </IconButton>

        {/* Dropdown Navigation Hub */}
        {menuOpen && (
          <nav
            aria-label="学习工具与全站导航"
            className="absolute right-0 top-12 z-50 w-64 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-1 border-b border-[var(--border-subtle)] px-2.5 pb-2 pt-1 text-[13px] font-medium text-[var(--text-secondary)]">
              学习工具与专题模块
            </div>
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/universe');
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] lg:hidden"
              >
                <Compass className="h-4 w-4 text-[var(--accent-sky)]" strokeWidth={1.5} />
                <span>全景 3D 星海</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/lab');
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] lg:hidden"
              >
                <FlaskConical className="h-4 w-4 text-[var(--accent-sea)]" strokeWidth={1.5} />
                <span>做个思想小实验</span>
              </button>
              {EXPLORE_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.to;
                return (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate(item.to);
                    }}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[14px] transition ${
                      active
                        ? 'bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
