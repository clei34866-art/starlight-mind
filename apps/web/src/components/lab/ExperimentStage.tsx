import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Sparkles,
  Waves,
  Zap,
} from 'lucide-react';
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
  world,
  onSelect,
}: {
  options: ExperimentOption[];
  selectedId: string | null;
  world: 'sky' | 'sea';
  onSelect: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
      {options.map((opt) => {
        const active = selectedId === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSelect(opt.id)}
            className={`group flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition duration-200 ${
              active
                ? world === 'sky'
                  ? 'border-[#e4b363]/75 bg-[#e4b363]/16 shadow-[0_0_24px_rgba(228,179,99,0.16)]'
                  : 'border-[#5ce1e6]/75 bg-[#5ce1e6]/16 shadow-[0_0_24px_rgba(92,225,230,0.16)]'
                : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13.5px] font-medium leading-snug text-[#f5f2eb]">{opt.label}</span>
                {active && (
                  <span
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                      world === 'sky' ? 'bg-[#e4b363] text-[#05070e]' : 'bg-[#5ce1e6] text-[#05070e]'
                    }`}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[11.5px] text-[#b9c3d4]/80">{opt.sublabel}</p>
            </div>
            <div className="mt-2.5 flex items-center justify-between border-t border-white/6 pt-2 text-[10.5px] text-[#7c89a0]">
              <span>共振节点：{opt.conceptHint}</span>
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
  const isSky = meta.world === 'sky';
  const leverSeqRef = useRef(0);
  const [skinnerHistory, setSkinnerHistory] = useState<
    Array<{ uid: string; press: number; rewarded: boolean }>
  >([
    { uid: 'seed-1', press: 1, rewarded: true },
    { uid: 'seed-2', press: 2, rewarded: false },
    { uid: 'seed-3', press: 3, rewarded: true },
  ]);
  const [lastRewardToast, setLastRewardToast] = useState<string>('点击「按压实验杆」实时采集强化曲线');

  // Interactive Mechanic Handlers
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
      rewarded = seq >= 1; // Shaping reinforces progressive effort
    }

    onChangeAnswers((prev) => ({ ...prev, skinnerPresses: prev.skinnerPresses + 1 }));
    setSkinnerHistory((prev) => [
      ...prev.slice(-11),
      { uid: `press-${seq}`, press: seq, rewarded },
    ]);
    setLastRewardToast(
      rewarded
        ? `第 ${seq} 次压杆 → ✦ 触发即时正强化脉冲！`
        : `第 ${seq} 次压杆 → 暂未掉丸（持续维持试探张力）`,
    );
  };

  const handleFlowPadClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(8, Math.min(92, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(8, Math.min(92, Math.round((1 - (e.clientY - rect.top) / rect.height) * 100)));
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
    if (Math.abs(diff) <= 20 && answers.flowCoord.skill >= 40 && answers.flowCoord.challenge >= 40) {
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

  return (
    <div className="mx-auto w-full max-w-[920px]">
      {/* Constellation Progress Bar */}
      <div className="mb-5 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#080c16]/75 px-4 py-2.5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-1.5">
          {EXPERIMENTS_META.map((exp, idx) => {
            const active = idx === stepIndex;
            const done = idx < stepIndex;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] transition ${
                  active
                    ? exp.world === 'sky'
                      ? 'border-[#e4b363]/70 bg-[#e4b363]/20 text-[#f6dfb2]'
                      : 'border-[#5ce1e6]/70 bg-[#5ce1e6]/20 text-[#bff6fa]'
                    : done
                      ? 'border-white/20 bg-white/10 text-[#f5f2eb]'
                      : 'border-white/8 bg-white/[0.02] text-[#7c89a0] hover:text-[#b9c3d4]'
                }`}
              >
                <span className="font-mono text-[10.5px]">0{idx + 1}</span>
                <span className="hidden sm:inline">{exp.ismTitle}</span>
              </button>
            );
          })}
        </div>
        <span className="font-mono text-[12px] text-[#b9c3d4]">
          {stepIndex + 1} / {EXPERIMENTS_META.length}
        </span>
      </div>

      {/* Main Experiment Stage Card */}
      <section
        key={meta.id}
        className={`rounded-3xl border border-white/14 bg-[#070b15]/88 p-5 shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl md:p-6 ${
          isSky ? 'border-t-2 border-t-[#e4b363]/65' : 'border-t-2 border-t-[#5ce1e6]/65'
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${
                isSky
                  ? 'border-[#e4b363]/40 bg-[#e4b363]/14 text-[#f6dfb2]'
                  : 'border-[#5ce1e6]/40 bg-[#5ce1e6]/14 text-[#bff6fa]'
              }`}
            >
              {isSky ? <Sparkles className="h-3 w-3" /> : <Waves className="h-3 w-3" />}
              <span>
                {isSky ? '星空哲学' : '深海心理'} · {meta.ismTitle}
              </span>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#7c89a0]">
              {meta.enTitle}
            </span>
          </div>
        </div>

        <h2
          data-testid="lab-step-title"
          className="font-serif-display mt-3 text-[26px] font-bold tracking-wide text-[#f5f2eb]"
        >
          {meta.title}
        </h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#b9c3d4]">{meta.prompt}</p>

        {/* Bespoke Interactive Sandbox Area */}
        <div className="mt-5 space-y-5">
          {meta.mechanic === 'control-sort' && (
            <>
              <div className="rounded-2xl border border-[#e4b363]/22 bg-[#e4b363]/[0.05] p-4">
                <div className="mb-2.5 flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#f6dfb2]">
                    互动分拣台（点击卡片在「可控」与「不可控」之间划界 · 已划界 {sortedCount}/6）
                  </span>
                  <span className="font-mono text-[11px] text-[#b9c3d4]">
                    古希腊哲学 · Ta Eph&apos; Hēmin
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
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-[12px] transition ${
                          bucket === 'controllable'
                            ? 'border-[#e4b363]/60 bg-[#e4b363]/16 text-[#f6dfb2]'
                            : bucket === 'external'
                              ? 'border-[#5ce1e6]/50 bg-[#5ce1e6]/12 text-[#bff6fa]'
                              : 'border-white/12 bg-white/[0.03] text-[#dce3ef] hover:border-white/30'
                        }`}
                      >
                        <span>{item.text}</span>
                        <span className="shrink-0 rounded-md border border-white/15 bg-black/25 px-1.5 py-0.5 text-[10px]">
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
                world="sky"
                onSelect={(id) => onChangeAnswers((prev) => ({ ...prev, stoicChoiceId: id }))}
              />
            </>
          )}

          {meta.mechanic === 'skinner-box' && (
            <>
              <div className="rounded-2xl border border-[#5ce1e6]/25 bg-[#05111b]/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'FR', label: '固定比率 (FR · 每2次奖励)' },
                        { id: 'VR', label: '可变比率 (VR · 随机惊喜)' },
                        { id: 'SHAPING', label: '逐步塑造 (Shaping · 渐进强化)' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onChangeAnswers((prev) => ({ ...prev, skinnerMode: m.id }))}
                        className={`cursor-pointer rounded-xl border px-3 py-1.5 text-[11.5px] transition ${
                          answers.skinnerMode === m.id
                            ? 'border-[#5ce1e6]/70 bg-[#5ce1e6]/18 text-[#bff6fa]'
                            : 'border-white/10 bg-white/[0.03] text-[#b9c3d4] hover:border-white/25'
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#5ce1e6]/60 bg-[#5ce1e6]/20 px-4 py-1.5 text-[12.5px] font-medium text-[#ebfdff] shadow-[0_0_20px_rgba(92,225,230,0.2)] transition active:scale-95"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#5ce1e6]" />
                    <span>按压实验杆 ({answers.skinnerPresses})</span>
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3">
                  <span className="text-[12px] text-[#bff6fa]">{lastRewardToast}</span>
                  <div className="flex items-center gap-1.5">
                    {skinnerHistory.map((ev) => (
                      <span
                        key={ev.uid}
                        className={`h-4 w-2.5 rounded-sm transition-all ${
                          ev.rewarded
                            ? 'bg-[#e4b363] shadow-[0_0_8px_rgba(228,179,99,0.9)]'
                            : 'bg-white/15'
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
                world="sea"
                onSelect={(id) => onChangeAnswers((prev) => ({ ...prev, behaviorismChoiceId: id }))}
              />
            </>
          )}

          {meta.mechanic === 'iceberg-sonar' && (
            <>
              <div className="rounded-2xl border border-[#5ce1e6]/25 bg-gradient-to-b from-[#0a1c2e]/85 to-[#030914]/95 p-4">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#bff6fa]">
                    {activeIcebergLayer.zoneLabel} · 关联节点《{activeIcebergLayer.nodeTitle}》
                  </span>
                  <span className="font-mono text-[#5ce1e6]">深度 -{answers.icebergDepth}m</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1200}
                  step={40}
                  value={answers.icebergDepth}
                  onChange={(e) =>
                    onChangeAnswers((prev) => ({ ...prev, icebergDepth: Number(e.target.value) }))
                  }
                  className="mt-2.5 h-1.5 w-full cursor-pointer accent-[#5ce1e6]"
                />
                <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3.5">
                  <div className="font-serif-display text-[15px] font-semibold text-[#f5f2eb]">
                    {activeIcebergLayer.title}
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#b9c3d4]">
                    {activeIcebergLayer.insight}
                  </p>
                </div>
              </div>

              <OptionGrid
                options={PSYCHOANALYSIS_OPTIONS}
                selectedId={answers.psychoanalysisChoiceId}
                world="sea"
                onSelect={(id) =>
                  onChangeAnswers((prev) => ({ ...prev, psychoanalysisChoiceId: id }))
                }
              />
            </>
          )}

          {meta.mechanic === 'midnight-knock' && (
            <>
              <div className="rounded-2xl border border-[#cbb8ff]/30 bg-gradient-to-br from-[#0e0c1f]/90 to-[#060913]/95 p-4">
                <p className="font-serif-display text-[15px] italic leading-relaxed text-[#ede6ff]">
                  「这生活，就像你至今过着和曾经过过的那样，你还得再过一遍，还要再过无数遍；其中没有任何新鲜东西，每一种痛苦、每一种快乐……都必然回到你这里来，而且全按同一个序列和次序。」
                </p>
                <div className="mt-2 text-right text-[11.5px] text-[#cbb8ff]/75">
                  —— 尼采《快乐的科学》§341 · 1882
                </div>
              </div>
              <OptionGrid
                options={NIHILISM_OPTIONS}
                selectedId={answers.nihilismChoiceId}
                world="sky"
                onSelect={(id) => onChangeAnswers((prev) => ({ ...prev, nihilismChoiceId: id }))}
              />
            </>
          )}

          {meta.mechanic === 'sisyphus-slope' && (
            <>
              <div className="rounded-2xl border border-[#e4b363]/25 bg-[#090d1a]/90 p-4">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#b9c3d4]">外部安全剧本</span>
                  <span className="font-mono text-[#f6dfb2]">
                    自主承担张力：{answers.freedomTension}%
                  </span>
                  <span className="text-[#f6dfb2]">裸露的绝对自由</span>
                </div>
                <input
                  type="range"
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
                  className="mt-2.5 h-1.5 w-full cursor-pointer accent-[#e4b363]"
                />
                <div className="mt-2.5 text-[12px] text-[#b9c3d4]/85">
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
                world="sky"
                onSelect={(id) =>
                  onChangeAnswers((prev) => ({ ...prev, existentialismChoiceId: id }))
                }
              />
            </>
          )}

          {meta.mechanic === 'flow-pad' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* 2D Clickable Flow Pad */}
              <div className="rounded-2xl border border-[#5ce1e6]/25 bg-[#05101a]/85 p-3.5">
                <div className="mb-2 flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-[#bff6fa]">点击象限标定你的最佳创造点</span>
                  <span className="font-mono text-[11px] text-[#5ce1e6]">
                    技能 {answers.flowCoord.skill} · 挑战 {answers.flowCoord.challenge}
                  </span>
                </div>
                <svg
                  viewBox="0 0 240 180"
                  onClick={handleFlowPadClick}
                  className="h-[170px] w-full cursor-crosshair rounded-xl border border-white/10 bg-[#040812]"
                >
                  {/* Golden Flow Diagonal Channel */}
                  <polygon
                    points="20,175 0,155 185,0 220,0 240,20 55,180"
                    fill="rgba(92,225,230,0.16)"
                    stroke="rgba(92,225,230,0.45)"
                    strokeWidth="1"
                  />
                  <text x="120" y="92" fill="rgba(191,246,250,0.65)" fontSize="11" textAnchor="middle">
                    心流黄金通道 (Flow)
                  </text>
                  <text x="38" y="28" fill="rgba(228,179,99,0.6)" fontSize="10">
                    焦虑挑战 ↑
                  </text>
                  <text x="172" y="164" fill="rgba(185,195,212,0.55)" fontSize="10">
                    熟练舒适 →
                  </text>
                  <circle
                    cx={(answers.flowCoord.skill / 100) * 240}
                    cy={180 - (answers.flowCoord.challenge / 100) * 180}
                    r="7"
                    fill="#e4b363"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                </svg>
                <div className="mt-2 text-[11.5px] text-[#bff6fa]">{flowZoneLabel}</div>
              </div>

              {/* PERMA 3 Tokens Allocator */}
              <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-3.5">
                <div className="mb-2 flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-[#f5f2eb]">点亮 3 枚 PERMA 生命能量星尘</span>
                  <span className="font-mono text-[#e4b363]">
                    已选 {answers.permaAllocation.length} / 3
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
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[#5ce1e6]/65 bg-[#5ce1e6]/16 text-[#ebfdff]'
                            : 'border-white/8 bg-white/[0.02] text-[#b9c3d4] hover:border-white/25'
                        }`}
                      >
                        <div>
                          <div className="text-[12px] font-medium">{tk.label}</div>
                          <div className="text-[10.5px] text-[#7c89a0]">{tk.hint}</div>
                        </div>
                        {active && <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#5ce1e6]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* What this station teaches + direct links to anchor concepts */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-[13px]">
          <div className="flex flex-wrap items-center gap-2 text-[#b9c3d4]">
            <BookOpen className="h-4 w-4 text-[#e4b363]" />
            <span className="font-medium text-[#f5f2eb]">这站在讲什么：</span>
            <span>{meta.ismTitle}核心模型，点击可直达对应知识节点</span>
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
                  className="cursor-pointer rounded-full border border-white/15 bg-white/6 px-3 py-1 text-[13px] text-[#dce3ef] transition hover:border-[#e4b363]/60 hover:text-white"
                >
                  {entry ? entry.title : slug}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => onStepChange(stepIndex - 1)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-4 py-2 text-[13px] text-[#b9c3d4] transition hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>上一站</span>
          </button>

          {stepIndex < EXPERIMENTS_META.length - 1 ? (
            <button
              type="button"
              data-testid="lab-next-btn"
              onClick={() => onStepChange(stepIndex + 1)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-5 py-2 text-[14px] font-medium transition ${
                isSky
                  ? 'border-[#e4b363]/60 bg-[#e4b363]/20 text-[#f6dfb2] hover:bg-[#e4b363]/30'
                  : 'border-[#5ce1e6]/60 bg-[#5ce1e6]/20 text-[#bff6fa] hover:bg-[#5ce1e6]/30'
              }`}
            >
              <span>进入下一实验</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="lab-finish-btn"
              onClick={onFinish}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#e4b363]/70 bg-gradient-to-r from-[#e4b363]/25 via-[#f5f2eb]/15 to-[#5ce1e6]/25 px-6 py-2 text-[14px] font-semibold text-[#f6f3ec] shadow-[0_0_28px_rgba(92,225,230,0.22)] transition hover:scale-[1.02]"
            >
              <Sparkles className="h-4 w-4 text-[#e4b363]" />
              <span>生成个人双界星海坐标</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
