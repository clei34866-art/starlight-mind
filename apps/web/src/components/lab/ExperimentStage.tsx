import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, Sparkles, Zap } from 'lucide-react';
import {
  BEHAVIORISM_OPTIONS,
  CONTROL_SORT_ITEMS,
  EXISTENTIALISM_OPTIONS,
  EXPERIMENTS_META,
  ICEBERG_LAYERS,
  NIHILISM_OPTIONS,
  PERMA_TOKENS,
  PSYCHOANALYSIS_OPTIONS,
  STOIC_REACTION_OPTIONS,
  type ExperimentOption,
} from '../../lab/experimentsData';
import type { NodeLookupEntry } from '../../lab/posterRenderer';
import type { LabAnswers } from '../../lab/scoringEngine';
import { getEmblemUrl } from '../../utils/artPack';
import { CornerFrame, Quote } from '../art';

interface ExperimentStageProps {
  stepIndex: number;
  answers: LabAnswers;
  nodeLookup?: Record<string, NodeLookupEntry>;
  onChangeAnswers: (updater: (prev: LabAnswers) => LabAnswers) => void;
  onStepChange: (nextStep: number) => void;
  onFinish: () => void;
}

function OptionGrid({
  options,
  selectedId,
  onSelect,
}: {
  options: ExperimentOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {options.map((opt) => {
        const active = selectedId === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`group flex cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border p-4 text-left transition duration-200 ${
              active
                ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] shadow-[0_0_24px_var(--accent-gold-glow)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45 hover:border-[var(--accent-gold-border)] hover:bg-[var(--gold-veil)]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2.5">
                <span className="text-[15px] font-medium leading-[1.6] text-[var(--text-primary)]">
                  {opt.label}
                </span>
                {active && (
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-[var(--radius-tag)] bg-[var(--accent-gold)] text-[var(--text-on-accent)]">
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                {opt.sublabel}
              </p>
            </div>
            <div className="mt-3 border-t border-[var(--border-subtle)] pt-2 text-[14px] text-[var(--text-muted)]">
              共振节点：{opt.conceptHint}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function ExperimentStage({
  stepIndex,
  answers,
  nodeLookup = {},
  onChangeAnswers,
  onStepChange,
  onFinish,
}: ExperimentStageProps) {
  const navigate = useNavigate();
  const meta = EXPERIMENTS_META[stepIndex];
  const isSea = meta.world === 'sea';
  const emblemUrl = getEmblemUrl(meta.ismId, 24);
  const leverSeqRef = useRef(0);
  const [skinnerHistory, setSkinnerHistory] = useState<
    Array<{ uid: string; press: number; rewarded: boolean }>
  >([
    { uid: 'seed-1', press: 1, rewarded: true },
    { uid: 'seed-2', press: 2, rewarded: false },
    { uid: 'seed-3', press: 3, rewarded: true },
  ]);
  const [lastRewardToast, setLastRewardToast] = useState<string>('点击「按压实验杆」实时采集强化曲线');

  const handleToggleControlBucket = (itemId: string) => {
    onChangeAnswers((prev) => {
      const cur = prev.controlSorted[itemId];
      const next: 'controllable' | 'external' =
        cur === 'controllable' ? 'external' : 'controllable';
      return {
        ...prev,
        controlSorted: { ...prev.controlSorted, [itemId]: next },
      };
    });
  };

  const handlePressSkinnerLever = () => {
    const seq = (leverSeqRef.current += 1);
    let rewarded = false;
    if (answers.skinnerMode === 'FR') {
      rewarded = seq % 2 === 0;
    } else if (answers.skinnerMode === 'VR') {
      rewarded = seq % 3 === 1 || Math.random() > 0.42;
    } else {
      rewarded = seq >= 1;
    }

    onChangeAnswers((prev) => ({ ...prev, skinnerPresses: prev.skinnerPresses + 1 }));
    setSkinnerHistory((prev) => [
      ...prev.slice(-11),
      { uid: `press-${seq}`, press: seq, rewarded },
    ]);
    setLastRewardToast(
      rewarded
        ? `第 ${seq} 次压杆 → 触发即时正强化脉冲`
        : `第 ${seq} 次压杆 → 暂未掉丸（维持试探张力）`,
    );
  };

  const handleFlowPadClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(
      8,
      Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)),
    );
    const yPct = Math.max(
      8,
      Math.min(92, Math.round((1 - (e.clientY - rect.top) / rect.height) * 100)),
    );
    onChangeAnswers((prev) => ({
      ...prev,
      flowCoord: { skill: xPct, challenge: yPct },
    }));
  };

  const togglePermaToken = (tokenId: 'P' | 'E' | 'R' | 'M' | 'A') => {
    onChangeAnswers((prev) => {
      const exists = prev.permaAllocation.includes(tokenId);
      if (exists) {
        return {
          ...prev,
          permaAllocation: prev.permaAllocation.filter((t) => t !== tokenId),
        };
      }
      const next = [...prev.permaAllocation, tokenId];
      if (next.length > 3) next.shift();
      return { ...prev, permaAllocation: next };
    });
  };

  const flowZoneLabel = (() => {
    const diff = answers.flowCoord.challenge - answers.flowCoord.skill;
    if (
      Math.abs(diff) <= 20 &&
      answers.flowCoord.skill >= 40 &&
      answers.flowCoord.challenge >= 40
    ) {
      return '心流黄金通道（技能与挑战完美啮合）';
    }
    if (diff > 20) return '高唤醒挑战区（焦虑边缘中的突破张力）';
    if (diff < -20) return '稳健掌控区（游刃有余的松弛状态）';
    return '低唤醒静息区（酝酿动机前的空白态）';
  })();

  const sortedCount = CONTROL_SORT_ITEMS.filter((i) => answers.controlSorted[i.id]).length;
  const activeIcebergLayer =
    ICEBERG_LAYERS.find(
      (l) => answers.icebergDepth >= l.minDepth && answers.icebergDepth <= l.maxDepth,
    ) ?? ICEBERG_LAYERS[1];

  const progressPct = Math.round(((stepIndex + 1) / EXPERIMENTS_META.length) * 100);

  return (
    <div className="mx-auto w-full max-w-[980px]">
      {/* Top Station Progress Bar (§5.5: 每站一屏，顶部显示进度) */}
      <div
        data-testid="lab-progress-bar"
        className="mb-5 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 backdrop-blur-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {EXPERIMENTS_META.map((exp, idx) => {
              const active = idx === stepIndex;
              const done = idx < stepIndex;
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onStepChange(idx)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3 py-1 text-[14px] transition ${
                    active
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                      : done
                        ? 'border-[var(--accent-gold-border)] bg-[var(--bg-canvas)]/40 text-[var(--text-secondary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="num text-[14px] text-[var(--accent-gold-light)]">
                    0{idx + 1}
                  </span>
                  <span className="hidden sm:inline">{exp.ismTitle}</span>
                </button>
              );
            })}
          </div>
          <span className="num text-[14px] font-medium text-[var(--accent-gold-light)]">
            第 {stepIndex + 1} / {EXPERIMENTS_META.length} 站
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-[var(--radius-tag)] bg-[var(--border-subtle)]">
          <div
            className="h-full bg-[var(--accent-gold)] transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Single-Screen Station Card */}
      <CornerFrame seaSurface={isSea} className="p-6 md:p-7">
        <section key={meta.id}>
          <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
            <span className="inline-flex items-center gap-2 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2.5 py-0.5 text-[var(--accent-gold-light)]">
              {emblemUrl && (
                <img src={emblemUrl} alt="" aria-hidden="true" className="h-4 w-4" />
              )}
              <span>
                {isSea ? '心理学深海' : '哲学星空'} · {meta.ismTitle}
              </span>
            </span>
          </div>

          <h2
            data-testid="lab-step-title"
            className="font-serif-display mt-3 text-[26px] font-bold text-[var(--text-ivory)] md:text-[32px]"
          >
            {meta.title}
          </h2>
          <p className="mt-2 max-w-[44em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            {meta.prompt}
          </p>

          {/* Bespoke Interactive Sandbox Area */}
          <div className="mt-5 space-y-4">
            {meta.mechanic === 'control-sort' && (
              <>
                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[14px]">
                    <span className="font-medium text-[var(--accent-gold-light)]">
                      互动分拣台（点击卡片区分「归我掌控」与「外境流变」· 已划界 {sortedCount}/6）
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {CONTROL_SORT_ITEMS.map((item) => {
                      const bucket = answers.controlSorted[item.id];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleToggleControlBucket(item.id)}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 py-2 text-left text-[14px] transition ${
                            bucket === 'controllable'
                              ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
                              : bucket === 'external'
                                ? 'border-[var(--accent-gold-border)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)]'
                          }`}
                        >
                          <span>{item.text}</span>
                          <span className="shrink-0 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                            {bucket === 'controllable'
                              ? '归我掌控'
                              : bucket === 'external'
                                ? '外境流变'
                                : '点击归类'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <OptionGrid
                  options={STOIC_REACTION_OPTIONS}
                  selectedId={answers.stoicChoiceId}
                  onSelect={(id) => onChangeAnswers((prev) => ({ ...prev, stoicChoiceId: id }))}
                />
              </>
            )}

            {meta.mechanic === 'skinner-box' && (
              <>
                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'FR', label: '固定比率 (FR)' },
                          { id: 'VR', label: '可变比率 (VR)' },
                          { id: 'SHAPING', label: '逐步塑造 (Shaping)' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onChangeAnswers((prev) => ({ ...prev, skinnerMode: m.id }))}
                          className={`cursor-pointer rounded-[var(--radius-control)] border px-3 py-1.5 text-[14px] transition ${
                            answers.skinnerMode === m.id
                              ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      data-testid="skinner-lever-btn"
                      onClick={handlePressSkinnerLever}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-4 py-1.5 text-[14px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] active:scale-95"
                    >
                      <Zap className="h-4 w-4" strokeWidth={1.75} />
                      <span>按压实验杆 ({answers.skinnerPresses})</span>
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                    <span className="text-[14px] text-[var(--accent-gold-light)]">
                      {lastRewardToast}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {skinnerHistory.map((ev) => (
                        <span
                          key={ev.uid}
                          className={`h-4 w-2.5 rounded-[var(--radius-tag)] transition-all ${
                            ev.rewarded
                              ? 'bg-[var(--accent-gold)] shadow-[0_0_8px_var(--accent-gold-glow)]'
                              : 'bg-[var(--border-subtle)]'
                          }`}
                          title={`第 ${ev.press} 次`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <OptionGrid
                  options={BEHAVIORISM_OPTIONS}
                  selectedId={answers.behaviorismChoiceId}
                  onSelect={(id) =>
                    onChangeAnswers((prev) => ({ ...prev, behaviorismChoiceId: id }))
                  }
                />
              </>
            )}

            {meta.mechanic === 'iceberg-sonar' && (
              <>
                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                    <span className="font-medium text-[var(--accent-gold-light)]">
                      {activeIcebergLayer.zoneLabel} · 关联节点《{activeIcebergLayer.nodeTitle}》
                    </span>
                    <span className="num text-[var(--accent-gold-light)]">
                      深度 -{answers.icebergDepth}m
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="潜意识深度调节"
                    min={0}
                    max={1200}
                    step={40}
                    value={answers.icebergDepth}
                    onChange={(e) =>
                      onChangeAnswers((prev) => ({
                        ...prev,
                        icebergDepth: Number(e.target.value),
                      }))
                    }
                    className="mt-3 h-1.5 w-full cursor-pointer accent-[var(--accent-gold)]"
                  />
                  <div className="mt-3 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
                    <div className="font-serif-display text-[17px] font-semibold text-[var(--text-primary)]">
                      {activeIcebergLayer.title}
                    </div>
                    <p className="mt-1 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                      {activeIcebergLayer.insight}
                    </p>
                  </div>
                </div>

                <OptionGrid
                  options={PSYCHOANALYSIS_OPTIONS}
                  selectedId={answers.psychoanalysisChoiceId}
                  onSelect={(id) =>
                    onChangeAnswers((prev) => ({ ...prev, psychoanalysisChoiceId: id }))
                  }
                />
              </>
            )}

            {meta.mechanic === 'midnight-knock' && (
              <>
                <Quote
                  text="这生活，就像你至今过着和曾经过过的那样，你还得再过一遍，还要再过无数遍；其中没有任何新鲜东西，每一种痛苦、每一种快乐……都必然回到你这里来，而且全按同一个序列和次序。"
                  citation="尼采《快乐的科学》§341 · 1882"
                />
                <OptionGrid
                  options={NIHILISM_OPTIONS}
                  selectedId={answers.nihilismChoiceId}
                  onSelect={(id) => onChangeAnswers((prev) => ({ ...prev, nihilismChoiceId: id }))}
                />
              </>
            )}

            {meta.mechanic === 'sisyphus-slope' && (
              <>
                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                    <span className="text-[var(--text-secondary)]">外部安全剧本</span>
                    <span className="num text-[var(--accent-gold-light)]">
                      自主承担张力：{answers.freedomTension}%
                    </span>
                    <span className="text-[var(--accent-gold-light)]">裸露的绝对自由</span>
                  </div>
                  <input
                    type="range"
                    aria-label="自主承担张力调节"
                    min={0}
                    max={100}
                    step={2}
                    value={answers.freedomTension}
                    onChange={(e) =>
                      onChangeAnswers((prev) => ({
                        ...prev,
                        freedomTension: Number(e.target.value),
                      }))
                    }
                    className="mt-3 h-1.5 w-full cursor-pointer accent-[var(--accent-gold)]"
                  />
                  <div className="mt-2.5 text-[14px] text-[var(--text-secondary)]">
                    {answers.freedomTension >= 65
                      ? '你倾向彻底直面存在先于本质的「自由眩晕」，拒绝用他者目光逃避责任。'
                      : answers.freedomTension <= 35
                        ? '你更信任规律秩序与踏实锚点，避免把一切问题浪漫化为孤身反叛。'
                        : '你在秩序与自由之间保持审慎平衡，边建造规则，边为自由保留窗口。'}
                  </div>
                </div>

                <OptionGrid
                  options={EXISTENTIALISM_OPTIONS}
                  selectedId={answers.existentialismChoiceId}
                  onSelect={(id) =>
                    onChangeAnswers((prev) => ({ ...prev, existentialismChoiceId: id }))
                  }
                />
              </>
            )}

            {meta.mechanic === 'flow-pad' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="mb-2 flex items-center justify-between text-[14px]">
                    <span className="font-medium text-[var(--accent-gold-light)]">
                      点击象限标定你的创造点
                    </span>
                    <span className="num text-[var(--text-muted)]">
                      技能 {answers.flowCoord.skill} · 挑战 {answers.flowCoord.challenge}
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 240 180"
                    onClick={handleFlowPadClick}
                    className="h-[175px] w-full cursor-crosshair rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-sea-abyss)]"
                  >
                    <polygon
                      points="20,175 0,155 185,0 220,0 240,20 55,180"
                      fill="rgba(217,164,65,0.16)"
                      stroke="rgba(217,164,65,0.45)"
                      strokeWidth="1"
                    />
                    <text
                      x="120"
                      y="92"
                      fill="#E8C47A"
                      fontSize="12"
                      textAnchor="middle"
                    >
                      心流黄金通道
                    </text>
                    <text x="24" y="26" fill="rgba(245,241,230,0.72)" fontSize="11">
                      挑战升高 ↑
                    </text>
                    <text x="166" y="164" fill="rgba(245,241,230,0.72)" fontSize="11">
                      技能熟练 →
                    </text>
                    <circle
                      cx={(answers.flowCoord.skill / 100) * 240}
                      cy={180 - (answers.flowCoord.challenge / 100) * 180}
                      r="7"
                      fill="#D9A441"
                      stroke="#F5F1E6"
                      strokeWidth="2"
                    />
                  </svg>
                  <div className="mt-2 text-[14px] text-[var(--accent-gold-light)]">
                    {flowZoneLabel}
                  </div>
                </div>

                <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4">
                  <div className="mb-2 flex items-center justify-between text-[14px]">
                    <span className="font-medium text-[var(--text-primary)]">
                      选择 3 项 PERMA 生命要素
                    </span>
                    <span className="num text-[var(--accent-gold-light)]">
                      {answers.permaAllocation.length} / 3
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {PERMA_TOKENS.map((tk) => {
                      const active = answers.permaAllocation.includes(tk.id);
                      return (
                        <button
                          key={tk.id}
                          type="button"
                          onClick={() => togglePermaToken(tk.id)}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-[var(--radius-control)] border px-3 py-2 text-left transition ${
                            active
                              ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)]'
                          }`}
                        >
                          <div>
                            <div className="text-[14px] font-medium">{tk.label}</div>
                            <div className="text-[14px] text-[var(--text-muted)]">{tk.hint}</div>
                          </div>
                          {active && (
                            <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Anchor nodes linked to this station */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-4 py-3 text-[14px]">
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
              <BookOpen className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
              <span className="font-medium text-[var(--text-primary)]">这站在讲什么：</span>
              <span>{meta.ismTitle}核心模型，点击可直达对应节点</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {meta.anchorNodeIds.map((nid) => {
                const entry = nodeLookup[nid];
                const slug = entry?.slug ?? nid.split(':').pop() ?? '';
                const ismId = entry?.ismId ?? meta.ismId;
                const world = entry?.world ?? meta.world;
                return (
                  <button
                    key={nid}
                    type="button"
                    onClick={() => navigate(`/${world}/${ismId}/node/${slug}`)}
                    className="cursor-pointer rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--gold-veil)] px-3 py-1 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)]"
                  >
                    {entry ? entry.title : slug}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Footer Navigation Controls */}
          <div className="mt-5 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => onStepChange(stepIndex - 1)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              <span>上一站</span>
            </button>

            {stepIndex < EXPERIMENTS_META.length - 1 ? (
              <button
                type="button"
                data-testid="lab-next-btn"
                onClick={() => onStepChange(stepIndex + 1)}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-6 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
              >
                <span>进入下一实验</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                data-testid="lab-finish-btn"
                onClick={onFinish}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-7 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
              >
                <Sparkles className="h-4 w-4" strokeWidth={1.75} />
                <span>生成个人双界思想坐标</span>
              </button>
            )}
          </div>
        </section>
      </CornerFrame>
    </div>
  );
}
