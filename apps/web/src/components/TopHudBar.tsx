import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CircleHelp, Menu, Search } from 'lucide-react';
import type { WorldId } from '@starlight/schema';
import { dataProvider } from '../data/provider';
import { getLogoAssets } from '../utils/artPack';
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
  const { pathname, search } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const navItems = [
    {
      label: '全景星海',
      to: '/universe',
      active: pathname === '/universe',
      onHover: () => {
        void dataProvider.getUniverse();
        void import('../pages/UniversePage');
      },
    },
    {
      label: '3D 思想装置',
      to: '/lab?mode=installations',
      active: pathname === '/lab' && search.includes('mode=installations'),
      onHover: () => {
        void import('../pages/LabPage');
      },
    },
    {
      label: '经典实验',
      to: '/lab?mode=classics',
      active: pathname === '/lab' && search.includes('mode=classics'),
      onHover: () => {
        void import('../pages/LabPage');
      },
    },
    {
      label: '思想测评',
      to: '/lab',
      active: pathname === '/lab' && !search.includes('mode=installations') && !search.includes('mode=classics'),
      onHover: () => {
        void import('../pages/LabPage');
      },
    },
  ];

  const inferredWorld: WorldId =
    activeWorld ?? (pathname.startsWith('/sea') ? 'sea' : 'sky');
  const isSea = inferredWorld === 'sea';
  const logos = getLogoAssets();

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
      {/* 桌面统一顶栏（项目书 §5.2 & §6.1）：单金强调色、art-pack 星浪站标、非胶囊 8px 圆角 */}
      <header
        data-testid="observatory-bar"
        className={`fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-4 px-6 transition-[background-color,border-color,backdrop-filter] duration-200 md:px-10 ${
          scrolled
            ? 'border-b border-[var(--accent-gold-border)]/60 bg-[#050916]/82 backdrop-blur-xl'
            : 'border-b border-transparent bg-transparent'
        }`}
      >
        {/* 左侧：星浪站标 + 双界水线切换 */}
        <div className="flex shrink-0 items-center gap-3.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex h-9 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] px-1.5 text-left transition hover:bg-[var(--gold-veil)]"
          >
            <img
              src={logos.mark}
              alt=""
              aria-hidden="true"
              className="h-6 w-6 shrink-0 select-none"
              draggable={false}
            />
            <span className="font-serif-display text-[17px] font-semibold tracking-[0.14em] text-[var(--text-primary)]">
              星空心灵
            </span>
          </button>

          <span
            className="hidden h-4 w-px bg-[var(--border-subtle)] md:inline-block"
            aria-hidden="true"
          />

          <button
            type="button"
            data-testid="horizon-world-switcher"
            onClick={handleToggleWorld}
            title="切换哲学星空 / 心理学深海（快捷键 Shift+↑ / Shift+↓）"
            aria-label={
              isSea
                ? '当前心理学深海，点击升空前往哲学星空'
                : '当前哲学星空，点击下潜前往心理学深海'
            }
            className="group hidden h-9 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] border border-transparent px-3 text-[14px] transition hover:border-[var(--border-subtle)] hover:bg-[var(--gold-veil)] md:inline-flex"
          >
            {/* 双界底色微型水线标志（两界靠底色区分，单金点缀） */}
            <span
              aria-hidden="true"
              className="relative flex h-4 w-8 flex-col overflow-hidden rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)]"
            >
              <span
                className="relative flex-1 transition-opacity"
                style={{
                  backgroundColor: 'var(--bg-sky-light)',
                  opacity: !isSea ? 1 : 0.45,
                }}
              >
                <span className="absolute left-2 top-0.5 h-1 w-1 bg-[var(--gold-bright)]" />
                <span className="absolute right-1.5 top-1 h-0.5 w-0.5 bg-[var(--accent-gold)]" />
              </span>
              <span className="h-px w-full bg-[var(--accent-gold-light)]/80" />
              <span
                className="relative flex-1 transition-opacity"
                style={{
                  backgroundColor: 'var(--bg-sea-light)',
                  opacity: isSea ? 1 : 0.45,
                }}
              >
                <span className="absolute bottom-0.5 left-3.5 h-1 w-1 rounded-full border border-[var(--accent-gold-light)]" />
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5">
              <span
                className={
                  mode === 'cover'
                    ? 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    : !isSea
                      ? 'font-medium text-[var(--accent-gold-light)]'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                }
              >
                星空
              </span>
              <span className="text-[14px] text-[var(--text-muted)]" aria-hidden="true">
                ⇅
              </span>
              <span
                className={
                  mode === 'cover'
                    ? 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    : isSea
                      ? 'font-medium text-[var(--accent-gold-light)]'
                      : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'
                }
              >
                深海
              </span>
            </span>
          </button>
        </div>

        {/* 中央：桌面端主导航（直达 3D 星海 / 6 思想装置 / 经典实验 / 坐标测评） */}
        <nav
          data-testid="top-primary-nav"
          aria-label="主导航"
          className="hidden items-center gap-1 lg:flex"
        >
          {navItems.map((item) => (
            <button
              key={item.to}
              type="button"
              onMouseEnter={item.onHover}
              onClick={() => navigate(item.to)}
              className={`relative cursor-pointer rounded-[var(--radius-control)] px-3 py-1.5 text-[14px] transition ${
                item.active
                  ? 'font-medium text-[var(--accent-gold-light)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{item.label}</span>
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 -bottom-0.5 h-[1.5px] bg-[var(--accent-gold)]"
                />
              )}
            </button>
          ))}
        </nav>

        {/* 右侧：搜索 + 快捷键 (?) + 全站目录 */}
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <button
            type="button"
            data-testid="open-search-btn"
            aria-label="打开全站搜索"
            onClick={onOpenSearch}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--surface-folio)]/70 px-3.5 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
          >
            <Search className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>搜索</span>
            <kbd className="num ml-0.5 hidden text-[14px] text-[var(--text-muted)] md:inline">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            data-testid="open-shortcuts-btn"
            aria-label="打开快捷键一览"
            title="键盘快捷键（?）"
            onClick={() => window.dispatchEvent(new CustomEvent('starlight:open-shortcuts'))}
            className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-transparent text-[var(--text-secondary)] transition hover:border-[var(--border-subtle)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)] md:inline-flex"
          >
            <CircleHelp className="h-4 w-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            data-testid="nav-menu-btn"
            aria-label="打开全站目录"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-transparent px-3 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--border-subtle)] hover:bg-[var(--gold-veil)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Menu className="h-4 w-4" strokeWidth={1.5} />
            <span className="hidden sm:inline">目录</span>
          </button>
        </div>
      </header>

      <AtlasMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
