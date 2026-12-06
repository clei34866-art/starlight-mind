import type { Manifest, WorldId } from '@starlight/schema';
import { EmblemDraw } from './art';
import { TopHudBar } from './TopHudBar';

interface HeroPageSkeletonProps {
  world: WorldId;
  manifest?: Manifest | null;
  activeIsmId?: string;
  onOpenSearch?: () => void;
}

/**
 * 主义页骨架屏（项目书 §5.5 & §6.1）：
 * 加载时播放徽章描线动画 + 骨架占位，不留空白等待，无英文调试字样。
 */
export function HeroPageSkeleton({
  world,
  activeIsmId,
  onOpenSearch = () => {},
}: HeroPageSkeletonProps) {
  const bgGradient = world === 'sea' ? 'var(--bg-sea-gradient)' : 'var(--bg-sky-gradient)';

  return (
    <div
      data-testid="hero-page-skeleton"
      className="min-h-screen w-full text-[var(--text-primary)]"
      style={{ background: bgGradient }}
    >
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />
      <main className="mx-auto grid max-w-[1280px] grid-cols-12 gap-8 px-10 pb-20 pt-28">
        <div className="col-span-12 space-y-6 lg:col-span-6">
          <div className="flex items-center gap-4">
            <EmblemDraw ismId={activeIsmId ?? 'mark'} size={72} duration={750} stagger={120} />
            <div className="h-4 w-36 animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
          </div>
          <div className="h-16 w-72 animate-pulse rounded-[var(--radius-control)] bg-[var(--gold-veil)]" />
          <div className="space-y-3">
            <div className="h-4 w-full max-w-[460px] animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
            <div className="h-4 w-3/4 max-w-[360px] animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
          </div>
          <div className="flex gap-3 pt-2">
            <div className="h-11 w-36 animate-pulse rounded-[var(--radius-control)] bg-[var(--accent-gold-border)]" />
            <div className="h-11 w-32 animate-pulse rounded-[var(--radius-control)] bg-[var(--gold-veil)]" />
          </div>
          <p className="pt-4 text-[14px] text-[var(--text-muted)]">正在展开星图与阅读路径…</p>
        </div>
      </main>
    </div>
  );
}

/**
 * 2D 网络图骨架屏
 */
export function GraphPageSkeleton({ world = 'sky' }: { world?: WorldId }) {
  const bgGradient = world === 'sea' ? 'var(--bg-sea-gradient)' : 'var(--bg-sky-gradient)';

  return (
    <main
      data-testid="graph-page-skeleton"
      className="relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden"
      style={{ background: bgGradient }}
    >
      <div className="relative flex flex-col items-center gap-5">
        <div className="relative flex h-48 w-48 items-center justify-center rounded-full border border-[var(--gold-hairline)]">
          <div className="absolute inset-6 rounded-full border border-[var(--gold-hairline)]" />
          <EmblemDraw ismId="mark" size={76} duration={800} stagger={130} />
        </div>
        <p className="text-[15px] tracking-[0.14em] text-[var(--text-secondary)]">
          正在绘制思想网络星图…
        </p>
      </div>
    </main>
  );
}

/**
 * 通用子页骨架屏
 */
export function SubPageSkeleton() {
  return (
    <div
      data-testid="subpage-skeleton"
      className="flex min-h-screen w-full flex-col items-center justify-center bg-[var(--bg-sky-obsidian)] px-6 text-[var(--text-primary)]"
    >
      <EmblemDraw ismId="mark" size={72} duration={750} stagger={120} />
      <div className="mt-6 w-full max-w-[560px] space-y-3">
        <div className="mx-auto h-6 w-48 animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
        <div className="h-4 w-full animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
        <div className="mx-auto h-4 w-4/5 animate-pulse rounded-[var(--radius-tag)] bg-[var(--gold-veil)]" />
      </div>
      <p className="mt-5 text-[14px] text-[var(--text-muted)]">正在载入典藏页面…</p>
    </div>
  );
}
