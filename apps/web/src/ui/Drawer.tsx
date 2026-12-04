import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ChevronDown, ChevronUp, X } from 'lucide-react';
import { IconButton } from './IconButton';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  world?: 'sky' | 'sea';
  desktopWidthPx?: number;
  topOffsetClass?: string;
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
  topOffsetClass = 'md:top-[76px]',
  headerExtra,
  testId = 'ui-drawer',
  scrollKey,
  children,
}: DrawerProps) {
  const [sheetMode, setSheetMode] = useState<'half' | 'full'>('half');
  const [dragStartY, setDragStartY] = useState<number | null>(null);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 10);
  }, []);

  useEffect(() => {
    if (!open) return;
    setSheetMode('half');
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
  }, [open, scrollKey, sheetMode, checkScroll]);

  if (!open) return null;

  const accentTopBorder =
    world === 'sea' ? 'border-t-2 border-t-[var(--accent-sea)]' : 'border-t-2 border-t-[var(--accent-sky)]';

  return (
    <aside
      data-testid={testId}
      role="dialog"
      aria-modal="false"
      className={`fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-[24px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 shadow-2xl backdrop-blur-2xl transition-[height] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:inset-x-auto md:bottom-4 md:right-4 ${topOffsetClass} md:h-auto md:rounded-[24px] ${accentTopBorder} ${
        sheetMode === 'full' ? 'h-[92vh]' : 'h-[58vh]'
      }`}
      style={{
        width: typeof window !== 'undefined' && window.innerWidth >= 768 ? desktopWidthPx : undefined,
      }}
    >
      {/* Mobile drag / snap bar (hidden on desktop) */}
      <div
        className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2 md:hidden"
        onTouchStart={(e) => setDragStartY(e.touches[0]?.clientY ?? null)}
        onTouchEnd={(e) => {
          if (dragStartY === null) return;
          const endY = e.changedTouches[0]?.clientY ?? dragStartY;
          const delta = endY - dragStartY;
          setDragStartY(null);
          if (delta < -40) setSheetMode('full');
          else if (delta > 50 && sheetMode === 'full') setSheetMode('half');
          else if (delta > 70 && sheetMode === 'half') onClose();
        }}
      >
        <button
          type="button"
          onClick={() => setSheetMode((m) => (m === 'half' ? 'full' : 'half'))}
          aria-label={sheetMode === 'half' ? '展开全屏卡片' : '收起至半屏'}
          className="mx-auto flex items-center gap-1.5 rounded-[4px] px-3 py-1 text-[13px] text-[var(--text-secondary)]"
        >
          <span className="h-1 w-8 rounded-full bg-[var(--text-muted)]" />
          {sheetMode === 'half' ? (
            <ChevronUp className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {/* Desktop / Shared Header */}
      {(title || headerExtra) && (
        <div className="shrink-0 border-b border-[var(--border-subtle)] px-5 pb-3 pt-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{title}</div>
            <IconButton
              aria-label="关闭抽屉"
              size="sm"
              data-testid="close-drawer-btn"
              onClick={onClose}
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </IconButton>
          </div>
          {headerExtra && <div className="mt-2.5">{headerExtra}</div>}
        </div>
      )}

      {/* Scrollable Body */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          data-testid="drawer-scroll-body"
          onScroll={checkScroll}
          className="thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-3.5 [scrollbar-gutter:stable]"
        >
          {children}
        </div>

        {canScrollDown && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-[var(--bg-panel)] via-[var(--bg-panel)]/95 to-transparent pb-2 pt-5">
            <button
              type="button"
              data-testid="drawer-scroll-more-btn"
              onClick={() => {
                scrollRef.current?.scrollBy({ top: 260, behavior: 'smooth' });
              }}
              className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-0.5 text-[12px] text-[var(--text-secondary)] shadow-md transition hover:text-[var(--text-primary)]"
            >
              <ArrowDown className="h-3 w-3" />
              <span>向下滚动查看更多</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
