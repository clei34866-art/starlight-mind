import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import type { WorldId } from '@starlight/schema';
import { AtlasMenu } from './AtlasMenu';

interface TopHudBarProps {
  mode: 'cover' | 'hero' | 'universe' | 'lab' | 'subpage';
  activeWorld?: WorldId;
  onOpenSearch: () => void;
}

export function triggerWorldSwitch(
  targetWorld: WorldId,
  navigate: ReturnType<typeof useNavigate>,
  targetPath?: string,
) {
  const destination =
    targetPath ?? (targetWorld === 'sea' ? '/sea/psychoanalysis' : '/sky/existentialism');
  const detail = { targetWorld, destination, handled: false };
  window.dispatchEvent(new CustomEvent('starlight:world-transition', { detail }));
  if (!detail.handled) {
    navigate(destination);
  }
}

export function TopHudBar({ mode, activeWorld, onOpenSearch }: TopHudBarProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const inferredWorld: WorldId =
    activeWorld ?? (pathname.startsWith('/sea') ? 'sea' : 'sky');
  const isSea = inferredWorld === 'sea';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleToggleWorld = () => {
    const nextWorld: WorldId = isSea ? 'sky' : 'sea';
    triggerWorldSwitch(nextWorld, navigate);
  };

  return (
    <>
      {/* Desktop & Top Observatory Instrument Bar */}
      <header
        data-testid="observatory-bar"
        className={`fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-4 px-5 transition-[background-color,border-color,backdrop-filter] duration-200 md:px-10 ${
          scrolled
            ? 'border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/76 backdrop-blur-md'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        {/* Left: Brand + Mini-Horizon World Switcher (N2) */}
        <div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex h-9 cursor-pointer items-center gap-2 text-left transition hover:opacity-90"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isSea ? 'bg-[var(--accent-sea)] glow-sea-star' : 'bg-[var(--star)] glow-star'
              }`}
            />
            <span className="font-serif-display text-[16px] font-semibold tracking-[0.08em] text-[var(--text-primary)]">
              星空心灵
            </span>
          </button>

          <span className="hidden h-3 w-px bg-[var(--border-subtle)] md:inline-block" aria-hidden="true" />

          {/* Mini-Horizon World Switcher */}
          <button
            type="button"
            data-testid="horizon-world-switcher"
            onClick={handleToggleWorld}
            title="切换哲学星空 / 心理学深海（快捷键 Shift+↑ / Shift+↓）"
            aria-label={isSea ? '当前心理学深海，点击升空前往哲学星空' : '当前哲学星空，点击下潜前往心理学深海'}
            className="group hidden h-9 cursor-pointer items-center gap-2.5 rounded-full px-2.5 text-[13px] transition hover:bg-[var(--bg-hover)] md:inline-flex"
          >
            {/* Mini horizon glyph: gold sky top + 1px luminous horizon + cyan sea bottom */}
            <span
              aria-hidden="true"
              className="relative flex h-4 w-8 flex-col overflow-hidden rounded-[3px] border border-[var(--border-subtle)]"
            >
              <span
                className={`relative flex-1 transition-opacity ${
                  !isSea ? 'bg-[#f2c46d]/30 opacity-100' : 'bg-[#f2c46d]/10 opacity-45'
                }`}
              >
                <span className="absolute left-2 top-0.5 h-1 w-1 rounded-full bg-[#f2c46d]" />
                <span className="absolute right-1.5 top-1 h-0.5 w-0.5 rounded-full bg-[#f2c46d]" />
              </span>
              <span className="h-px w-full bg-white/75" />
              <span
                className={`relative flex-1 transition-opacity ${
                  isSea ? 'bg-[#6fd6d2]/32 opacity-100' : 'bg-[#6fd6d2]/10 opacity-45'
                }`}
              >
                <span className="absolute bottom-0.5 left-3.5 h-1 w-1 rounded-full border border-[#6fd6d2]/90" />
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span
                className={
                  mode === 'cover'
                    ? 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    : !isSea
                      ? 'font-medium text-[var(--star)]'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                }
              >
                星空
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">⇅</span>
              <span
                className={
                  mode === 'cover'
                    ? 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    : isSea
                      ? 'font-medium text-[var(--accent-sea)]'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                }
              >
                深海
              </span>
            </span>
          </button>
        </div>

        {/* Right: Search + Directory Menu */}
        <div className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap md:flex">
          <button
            type="button"
            data-testid="open-search-btn"
            aria-label="打开观测台搜索"
            onClick={onOpenSearch}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>搜索</span>
            <kbd className="num ml-0.5 text-[11px] text-[var(--text-muted)]">⌘K</kbd>
          </button>

          <button
            type="button"
            data-testid="nav-menu-btn"
            aria-label="打开全站目录与设置"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Menu className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Fixed Instrument Bar (< 768px) */}
      <nav
        aria-label="移动端底部观测栏"
        className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-4 backdrop-blur-xl md:hidden"
      >
        <button
          type="button"
          onClick={handleToggleWorld}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-[13px] text-[var(--text-primary)]"
        >
          <span className={!isSea ? 'text-[var(--star)]' : 'text-[var(--text-muted)]'}>星空</span>
          <span className="text-[11px] text-[var(--text-muted)]">⇅</span>
          <span className={isSea ? 'text-[var(--accent-sea)]' : 'text-[var(--text-muted)]'}>深海</span>
        </button>

        <span className="h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

        <button
          type="button"
          aria-label="打开搜索"
          onClick={onOpenSearch}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Search className="h-4 w-4" strokeWidth={1.5} />
          <span>搜索</span>
        </button>

        <span className="h-4 w-px bg-[var(--border-subtle)]" aria-hidden="true" />

        <button
          type="button"
          aria-label="打开目录菜单"
          onClick={() => setMenuOpen(true)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
          <span>目录</span>
        </button>
      </nav>

      <AtlasMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
