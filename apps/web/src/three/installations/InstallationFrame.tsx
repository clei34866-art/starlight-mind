import { useEffect, useState, type ReactNode } from 'react';
import type { IsmData } from '@starlight/schema';
import {
  BookOpen,
  Compass,
  FlaskConical,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { getIsmArt } from '../../utils/artPack';
import { CornerFrame } from '../../components/art';
import type { InstallationPartInfo, TeachingNote, TourStop } from './types';

interface InstallationFrameProps {
  ism: IsmData;
  title: string;
  subtitle: string;
  sourceRef: string;
  parts: InstallationPartInfo[];
  tourStops: TourStop[];
  activePartId: string | null;
  exploded: boolean;
  webglAvailable: boolean;
  fps: number | null;
  teachingNote: TeachingNote;
  linkedExperiment: { id: 'pavlov' | 'milgram' | 'hawthorne'; label: string };
  onToggleExplode: () => void;
  onSelectPart: (partId: string, openDrawer?: boolean) => void;
  onResetView: () => void;
  onOpenNodeSlug: (slug: string) => void;
  onOpenExperiment: (expId: 'pavlov' | 'milgram' | 'hawthorne') => void;
  onTourStepChange: (stop: TourStop | null, index: number | null) => void;
  viewport3D: ReactNode;
  fallback2D: ReactNode;
  controls: ReactNode;
}

export function InstallationFrame({
  ism,
  title,
  subtitle,
  sourceRef,
  parts,
  tourStops,
  activePartId,
  exploded,
  webglAvailable,
  fps,
  teachingNote,
  linkedExperiment,
  onToggleExplode,
  onSelectPart,
  onResetView,
  onOpenNodeSlug,
  onOpenExperiment,
  onTourStepChange,
  viewport3D,
  fallback2D,
  controls,
}: InstallationFrameProps) {
  const [tourPlaying, setTourPlaying] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  const isSea = ism.world === 'sea';
  const nodeTitle = teachingNote.nodeSlug
    ? ism.nodes.find((n) => n.slug === teachingNote.nodeSlug)?.title
    : undefined;

  useEffect(() => {
    if (!tourPlaying || tourStops.length === 0) return;
    const current = tourStops[tourIndex];
    onTourStepChange(current, tourIndex);

    const timer = window.setTimeout(() => {
      if (tourIndex + 1 < tourStops.length) {
        setTourIndex((i) => i + 1);
      } else {
        setTourPlaying(false);
        onTourStepChange(null, null);
      }
    }, Math.max(4, current.durationSec) * 1000);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourPlaying, tourIndex, tourStops]);

  const handleToggleTour = () => {
    if (tourPlaying) {
      setTourPlaying(false);
      onTourStepChange(null, null);
    } else {
      setTourIndex(0);
      setTourPlaying(true);
    }
  };

  return (
    <CornerFrame seaSurface={isSea} className="relative overflow-hidden p-5 md:p-7">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[14px]">
            <span className="rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2.5 py-0.5 text-[var(--accent-gold-light)]">
              思想装置 · 金线铜版画 3D
            </span>
            <span className="text-[var(--text-muted)]">{subtitle}</span>
          </div>
          <h2
            id="installation-heading"
            className="font-serif-display mt-1.5 text-[24px] font-bold text-[var(--text-primary)] md:text-[30px]"
          >
            {title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {webglAvailable && fps !== null && (
            <span
              data-testid="installation-fps"
              className="num rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 px-2.5 py-1 text-[14px] text-[var(--accent-gold-light)]"
            >
              {fps} FPS
            </span>
          )}

          <button
            type="button"
            data-testid="installation-explode-btn"
            aria-pressed={exploded}
            onClick={onToggleExplode}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-[14px] transition ${
              exploded
                ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="h-4 w-4" strokeWidth={1.5} />
            <span>{exploded ? '合拢装置' : '爆炸剖切'}</span>
          </button>

          <button
            type="button"
            data-testid="installation-tour-btn"
            aria-pressed={tourPlaying}
            onClick={handleToggleTour}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-[14px] transition ${
              tourPlaying
                ? 'border-[var(--accent-gold)] bg-[var(--accent-gold)] font-medium text-[var(--text-on-accent)]'
                : 'border-[var(--accent-gold-border)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]'
            }`}
          >
            {tourPlaying ? (
              <>
                <Pause className="h-4 w-4" strokeWidth={1.6} />
                <span>
                  导览 {tourIndex + 1}/{tourStops.length}
                </span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" strokeWidth={1.6} />
                <span>36s 引导导览</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="installation-reset-btn"
            onClick={() => {
              if (tourPlaying) {
                setTourPlaying(false);
                onTourStepChange(null, null);
              }
              onResetView();
            }}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 text-[14px] text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            title="重置视角"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
            <span>复位</span>
          </button>
        </div>
      </div>

      {/* Main 12-Col Workbench */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 Cols: Interactive 3D Canvas OR 2D Fallback + Clickable Parts */}
        <div className="space-y-3 lg:col-span-7">
          {webglAvailable ? (
            <div className="h-[420px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[490px]">
              {viewport3D}
            </div>
          ) : (
            <div
              data-testid="installation-2d-fallback"
              className="relative flex min-h-[380px] w-full flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5"
            >
              <img
                src={getIsmArt(ism.id)?.desktopWallpaperUrl ?? ''}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
              />
              <div className="wallpaper-grain-overlay" aria-hidden="true" />
              <div
                role="status"
                className="relative z-10 inline-flex w-fit items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-canvas)]/88 px-3.5 py-2 text-[14px] text-[var(--accent-gold-light)]"
              >
                <Compass className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>当前设备不支持 3D，已切换为 2D 交互装置视图</span>
              </div>
              <div className="relative z-10 my-4">{fallback2D}</div>
            </div>
          )}

          {/* Part Inspector Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-[var(--text-muted)]">部件定位与节点联动：</span>
            {parts.map((part) => {
              const active = activePartId === part.id;
              return (
                <button
                  key={part.id}
                  type="button"
                  data-testid={`installation-part-${part.id}`}
                  onClick={() => onSelectPart(part.id, false)}
                  className={`cursor-pointer rounded-[var(--radius-tag)] border px-2.5 py-1 text-[14px] transition ${
                    active
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {part.label}
                </button>
              );
            })}
          </div>
          {webglAvailable && (
            <p className="text-[14px] text-[var(--text-muted)]">
              提示：拖拽旋转镜头，滚轮缩放，直接点击 3D 构件即可弹出对应节点卡。
            </p>
          )}
        </div>

        {/* Right 5 Cols: Teaching Panel + Interactive Controls + Experiment Link */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Teaching Text Panel */}
          <div
            data-testid="installation-teaching-panel"
            className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-canvas)]/82 p-4"
          >
            <div className="flex items-center justify-between gap-2 text-[14px] text-[var(--accent-gold-light)]">
              <span className="font-medium">概念讲解 · {teachingNote.title}</span>
              {tourPlaying && (
                <span className="rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px]">
                  导览自动推进中
                </span>
              )}
            </div>
            <p className="mt-2 text-[15px] leading-[1.68] text-[var(--text-secondary)]">
              {teachingNote.body}
            </p>
            {teachingNote.nodeSlug && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="installation-open-node-btn"
                  onClick={() => onOpenNodeSlug(teachingNote.nodeSlug!)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3 py-1.5 text-[14px] font-medium text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                >
                  <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                  <span>打开节点卡：{nodeTitle ?? teachingNote.nodeSlug}</span>
                </button>
              </div>
            )}
          </div>

          {/* Interactive Controls Slot */}
          <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/68 p-4">
            {controls}
          </div>

          {/* Academic Reference & Classic Experiment Link */}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 px-4 py-3 text-[14px]">
            <span className="text-[var(--text-muted)]">出处：{sourceRef}</span>
            <button
              type="button"
              data-testid="installation-exp-link"
              onClick={() => onOpenExperiment(linkedExperiment.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[var(--accent-gold-light)] hover:underline"
            >
              <FlaskConical className="h-4 w-4" strokeWidth={1.5} />
              <span>{linkedExperiment.label} →</span>
            </button>
          </div>
        </div>
      </div>
    </CornerFrame>
  );
}
