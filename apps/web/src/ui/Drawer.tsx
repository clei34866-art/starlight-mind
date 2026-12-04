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
  headerActions?: ReactNode;
  headerExtra?: ReactNode;
  testId?: string;
  scrollKey?: string;
  children: ReactNode;
}

type SheetTier = 'peek' | 'mid' | 'full';

const SHEET_HEIGHT_CLASS: Record<SheetTier, string> = {
  peek: 'h-[35vh]',
  mid: 'h-[70vh]',
  full: 'h-[96vh]',
};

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
  const [sheetTier, setSheetTier] = useState<SheetTier>('mid');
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
    setSheetTier('mid');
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
  }, [open, scrollKey, sheetTier, checkScroll]);

  if (!open) return null;

  const isSea = world === 'sea';
  const mobileTopAccent = isSea
    ? 'border-t-2 border-t-[var(--accent-sea)] md:border-t-0'
    : 'border-t-2 border-t-[var(--star)] md:border-t-0';

  const cycleTier = () => {
    setSheetTier((cur) => (cur === 'peek' ? 'mid' : cur === 'mid' ? 'full' : 'peek'));
  };

  return (
    <aside
      data-testid={testId}
      role="dialog"
      aria-modal="false"
      className={`fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-[20px] border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/94 shadow-2xl backdrop-blur-xl transition-[height] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:inset-x-auto md:bottom-0 md:right-0 md:top-0 md:h-auto md:rounded-none md:border-l md:border-l-[var(--border-subtle)] ${mobileTopAccent} ${SHEET_HEIGHT_CLASS[sheetTier]}`}
      style={{
        width: typeof window !== 'undefined' && window.innerWidth >= 768 ? desktopWidthPx : undefined,
      }}
    >
      {/* Mobile 3-tier draggable bottom sheet handle (35% / 70% / 96%) */}
      <div
        className="flex shrink-0 touch-none items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2 md:hidden"
        onTouchStart={(e) => setDragStartY(e.touches[0]?.clientY ?? null)}
        onTouchEnd={(e) => {
          if (dragStartY === null) return;
          const endY = e.changedTouches[0]?.clientY ?? dragStartY;
          const delta = endY - dragStartY;
          setDragStartY(null);
          if (delta < -38) {
            setSheetTier((cur) => (cur === 'peek' ? 'mid' : 'full'));
          } else if (delta > 38) {
            if (sheetTier === 'full') setSheetTier('mid');
            else if (sheetTier === 'mid') setSheetTier('peek');
            else onClose();
          }
        }}
      >
        <button
          type="button"
          onClick={cycleTier}
          aria-label={sheetTier === 'full' ? '收起抽屉高度' : '展开抽屉高度'}
          className="mx-auto flex items-center gap-2 rounded-full px-3 py-1 text-[12px] text-[var(--text-muted)]"
        >
          <span className="h-1 w-9 rounded-full bg-[var(--text-muted)]/60" />
          {sheetTier === 'full' ? (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {/* Editorial Flush Header */}
      {(title || headerExtra || headerActions) && (
        <div className="shrink-0 border-b border-[var(--border-subtle)] px-6 pb-4 pt-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">{title}</div>
            <div className="flex shrink-0 items-center gap-1">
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

      {/* Scrollable Body */}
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
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-[var(--bg-canvas)] via-[var(--bg-canvas)]/92 to-transparent pb-3 pt-6">
            <button
              type="button"
              data-testid="drawer-scroll-more-btn"
              onClick={() => {
                scrollRef.current?.scrollBy({ top: 260, behavior: 'smooth' });
              }}
              className="pointer-events-auto inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-3.5 text-[12px] text-[var(--text-secondary)] shadow-md transition hover:text-[var(--text-primary)]"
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
