import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, X } from 'lucide-react';
import { IconButton } from './IconButton';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  world?: 'sky' | 'sea';
  desktopWidthPx?: number;
  topOffsetClass?: string;
  headerActions?: ReactNode;
  headerExtra?: ReactNode;
  testId?: string;
  scrollKey?: string;
  children: ReactNode;
}

export function Drawer({
  open,
  onClose,
  title,
  world = 'sky',
  desktopWidthPx = 468,
  headerActions,
  headerExtra,
  testId = 'ui-drawer',
  scrollKey,
  children,
}: DrawerProps) {
  const [canScrollDown, setCanScrollDown] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 10);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    checkScroll();

    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    const raf = requestAnimationFrame(checkScroll);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [open, scrollKey, checkScroll]);

  if (!open) return null;

  const drawerBg = world === 'sea' ? 'var(--bg-sea-abyss)' : 'var(--bg-sky-obsidian)';

  return (
    <aside
      data-testid={testId}
      role="dialog"
      aria-modal="false"
      aria-label="节点详情抽屉"
      className="fixed inset-x-0 bottom-0 z-40 flex h-[78vh] flex-col overflow-hidden rounded-t-[var(--radius-drawer)] border border-[var(--accent-gold-border)] shadow-2xl backdrop-blur-xl transition-[width,transform] duration-300 ease-[var(--ease-standard)] md:inset-x-auto md:bottom-0 md:right-0 md:top-0 md:h-auto md:rounded-none md:rounded-l-[var(--radius-drawer)] md:border-y-0 md:border-r-0"
      style={{
        backgroundColor: `color-mix(in srgb, ${drawerBg} 94%, transparent)`,
        width: typeof window !== 'undefined' && window.innerWidth >= 768 ? desktopWidthPx : undefined,
      }}
    >
      {(title || headerExtra || headerActions) && (
        <div className="shrink-0 border-b border-[var(--border-subtle)] px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{title}</div>
            <div className="flex shrink-0 items-center gap-1.5">
              {headerActions}
              <IconButton
                aria-label="关闭抽屉"
                size="sm"
                data-testid="close-drawer-btn"
                onClick={onClose}
                className="border-transparent"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </IconButton>
            </div>
          </div>
          {headerExtra && <div className="mt-3">{headerExtra}</div>}
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          data-testid="drawer-scroll-body"
          onScroll={checkScroll}
          className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-4 [scrollbar-gutter:stable]"
        >
          {children}
        </div>

        {canScrollDown && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center pb-3 pt-6"
            style={{
              background: `linear-gradient(180deg, transparent 0%, ${drawerBg} 75%)`,
            }}
          >
            <button
              type="button"
              data-testid="drawer-scroll-more-btn"
              onClick={() => {
                scrollRef.current?.scrollBy({ top: 260, behavior: 'smooth' });
              }}
              className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)] px-4 text-[14px] text-[var(--text-secondary)] shadow-md transition hover:text-[var(--text-primary)]"
            >
              <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>向下滚动查看更多</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
