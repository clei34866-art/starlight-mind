import { useNavigate } from 'react-router-dom';
import type { Manifest, WorldId } from '@starlight/schema';
import { Skeleton } from '../ui';
import { TopHudBar } from './TopHudBar';

interface HeroPageSkeletonProps {
  world: WorldId;
  manifest?: Manifest | null;
  activeIsmId?: string;
  onOpenSearch?: () => void;
}

export function HeroPageSkeleton({
  world,
  manifest = null,
  activeIsmId,
  onOpenSearch = () => {},
}: HeroPageSkeletonProps) {
  const navigate = useNavigate();
  const isSea = world === 'sea';
  const worldIsms = (manifest?.isms.filter((m) => m.world === world) ?? []).sort(
    (a, b) => a.order - b.order,
  );

  return (
    <div
      data-testid="hero-page-skeleton"
      className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1380px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <nav
          aria-label="加载中流派切换"
          className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4"
        >
          {worldIsms.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {worldIsms.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/${world}/${item.id}`)}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-1.5 text-[14px] transition ${
                    item.id === activeIsmId
                      ? isSea
                        ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span>{item.title}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-24 rounded-full" />
              <Skeleton className="h-9 w-28 rounded-full" />
              <Skeleton className="h-9 w-24 rounded-full" />
            </div>
          )}
          <Skeleton className="h-9 w-36 rounded-full" />
        </nav>

        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="flex items-center gap-3">
              <Skeleton className="h-6 w-32 rounded-[4px]" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-16 w-72 rounded-[12px]" />
            <div className="space-y-2.5 pt-1">
              <Skeleton className="h-5 w-full max-w-[480px]" />
              <Skeleton className="h-5 w-4/5 max-w-[400px]" />
            </div>
            <div className="flex flex-wrap gap-3 pt-4">
              <Skeleton className="h-11 w-32 rounded-[8px]" />
              <Skeleton className="h-11 w-32 rounded-[8px]" />
              <Skeleton className="h-11 w-28 rounded-[8px]" />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div
              className={`aspect-[16/10] w-full animate-pulse rounded-[24px] border bg-[var(--bg-panel)] ${
                isSea ? 'border-[var(--accent-sea-border)]' : 'border-[var(--accent-sky-border)]'
              }`}
            />
          </div>
        </section>

        <section className="mt-16 border-t border-[var(--border-subtle)] pt-12">
          <Skeleton className="mb-6 h-9 w-64" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-48 animate-pulse rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
              />
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export function GraphPageSkeleton({ world = 'sky' }: { world?: WorldId }) {
  const isSea = world === 'sea';
  return (
    <main
      data-testid="graph-page-skeleton"
      className="relative h-screen w-screen overflow-hidden bg-[#040710]"
    >
      {/* Left rail placeholder */}
      <div className="fixed bottom-3 left-3 top-3 hidden w-12 flex-col items-center justify-between rounded-2xl border border-white/10 bg-[#0a0e19]/88 py-4 md:flex">
        <div className="space-y-3">
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-8 rounded-full" />
      </div>

      {/* Top HUD pills placeholder */}
      <div className="fixed left-4 right-4 top-4 flex items-center justify-between md:left-[74px]">
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-36 rounded-full" />
          <Skeleton className="hidden h-9 w-72 rounded-full lg:block" />
        </div>
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>

      {/* Center orbital constellation shimmer */}
      <div className="grid h-full w-full place-items-center">
        <div className="relative grid place-items-center">
          <div
            className={`h-[440px] w-[440px] animate-pulse rounded-full border border-dashed ${
              isSea ? 'border-[#5ce1e6]/20' : 'border-[#e4b363]/20'
            }`}
          />
          <div
            className={`absolute h-[260px] w-[260px] animate-pulse rounded-full border ${
              isSea ? 'border-[#5ce1e6]/25' : 'border-[#e4b363]/25'
            }`}
          />
          <div
            className={`absolute flex flex-col items-center gap-3`}
          >
            <span
              className={`h-4 w-4 animate-ping rounded-full ${
                isSea ? 'bg-[#5ce1e6]' : 'bg-[#e4b363]'
              }`}
            />
            <span className="text-[13px] tracking-[0.14em] text-[#b9c3d4]">
              {isSea ? '正在展开深海神经网络…' : '正在构建星空神经网络…'}
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}

export function SubPageSkeleton() {
  return (
    <div
      data-testid="subpage-skeleton"
      className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-24 md:px-10">
        <div className="mb-8 flex items-center justify-between">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-9 w-40 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
