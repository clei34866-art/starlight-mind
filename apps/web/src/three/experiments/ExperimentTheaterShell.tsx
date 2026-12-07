import type { ReactNode } from 'react';
import { RotateCcw, Volume2, VolumeX } from 'lucide-react';

export interface ExperimentTheaterStep {
  id: string;
  badge: string;
  label: string;
  testId?: string;
}

interface ExperimentTheaterShellProps {
  steps: ExperimentTheaterStep[];
  activeStepId: string;
  onSelectStep: (id: string) => void;
  stageTag: string;
  stageNotice: string;
  fps: number | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onResetCamera: () => void;
  webglAvailable: boolean;
  viewport: ReactNode;
  fallback2d: ReactNode;
  actionPanel: ReactNode;
  telemetryPanel: ReactNode;
}

/**
 * 全宽「3D 导演流程剧场」外壳：
 * - 顶部：按实验因果顺序排列的流程步骤条（含自由探索）
 * - 中央：全宽 3D 实验室舞台 + 顶部微控制条（音效开关、重置视角、FPS）+ 底部观察结论横幅
 * - 底部：左 7 列核心交互触发区 + 右 5 列科学实时仪表盘
 */
export function ExperimentTheaterShell({
  steps,
  activeStepId,
  onSelectStep,
  stageTag,
  stageNotice,
  fps,
  soundEnabled,
  onToggleSound,
  onResetCamera,
  webglAvailable,
  viewport,
  fallback2d,
  actionPanel,
  telemetryPanel,
}: ExperimentTheaterShellProps) {
  return (
    <div className="space-y-4">
      {/* Step-by-step Flow Selector */}
      <div
        role="tablist"
        aria-label="实验流程步骤"
        className="flex flex-wrap items-center gap-2"
      >
        {steps.map((step) => {
          const active = step.id === activeStepId;
          return (
            <button
              key={step.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={step.testId ?? `exp-step-${step.id}`}
              onClick={() => onSelectStep(step.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 text-[14px] transition ${
                active
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className={`num inline-flex min-w-[20px] items-center justify-center rounded-[var(--radius-tag)] px-1.5 py-0.5 text-[14px] leading-none ${
                  active
                    ? 'bg-[var(--accent-gold)] font-bold text-[var(--text-on-accent)]'
                    : 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
                }`}
              >
                {step.badge}
              </span>
              <span>{step.label}</span>
            </button>
          );
        })}
      </div>

      {/* Full-Width 3D Theater Stage (or 2D Fallback when GPU/WebGL unavailable) */}
      {webglAvailable ? (
        <div className="relative h-[400px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] md:h-[468px]">
          {viewport}

          {/* Top-Left Stage Ribbon */}
          <div className="pointer-events-none absolute left-3 top-12 z-20 max-w-[calc(100%-24px)] truncate rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[#070B1A]/85 px-3 py-1 text-[14px] text-[var(--accent-gold-light)] backdrop-blur-xs md:top-3 md:max-w-[calc(100%-300px)]">
            {stageTag}
          </div>

          {/* Top-Right Compact Controls: Sound Toggle, Camera Reset, FPS */}
          <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              data-testid="exp-sound-toggle"
              aria-pressed={soundEnabled}
              onClick={onToggleSound}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-tag)] border px-2.5 py-1 text-[14px] transition backdrop-blur-xs ${
                soundEnabled
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] bg-[#070B1A]/85 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" strokeWidth={1.6} />
              ) : (
                <VolumeX className="h-3.5 w-3.5" strokeWidth={1.6} />
              )}
              <span>{soundEnabled ? '音效开' : '静音'}</span>
            </button>

            <button
              type="button"
              data-testid="exp-reset-camera"
              onClick={onResetCamera}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[#070B1A]/85 px-2.5 py-1 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)] backdrop-blur-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>重置视角</span>
            </button>

            {fps !== null && (
              <span className="num rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[#070B1A]/85 px-2.5 py-1 text-[14px] text-[var(--accent-gold-light)] backdrop-blur-xs">
                {fps} FPS
              </span>
            )}
          </div>

          {/* Bottom Observation Banner */}
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-3">
            <div className="max-w-[780px] rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[#070B1A]/88 px-3.5 py-1.5 text-[14px] text-[var(--text-ivory)] backdrop-blur-xs">
              {stageNotice}
            </div>
            <div className="hidden shrink-0 whitespace-nowrap rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[#070B1A]/75 px-2.5 py-1 text-[14px] text-[var(--text-muted)] md:block">
              拖拽旋转 · 滚轮缩放
            </div>
          </div>
        </div>
      ) : (
        fallback2d
      )}

      {/* Bottom 12-Col Compact Action + Scientific Telemetry Dock */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">{actionPanel}</div>
        <div className="lg:col-span-5">{telemetryPanel}</div>
      </div>
    </div>
  );
}
