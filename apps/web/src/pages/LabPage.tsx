import { useEffect, useMemo, useState } from 'react';
import type { Manifest, UniverseBundle } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { ExperimentStage } from '../components/lab/ExperimentStage';
import { LabResultView } from '../components/lab/LabResultView';
import { dataProvider } from '../data/provider';
import type { NodeLookupEntry } from '../lab/posterRenderer';
import {
  DEFAULT_LAB_ANSWERS,
  computeLabResult,
  type LabAnswers,
} from '../lab/scoringEngine';
import { useUserStore } from '../store/useUserStore';

interface LabPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function LabPage({ onOpenSearch }: LabPageProps) {
  const savedResult = useUserStore((s) => s.labResult);
  const saveLabResult = useUserStore((s) => s.saveLabResult);

  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<LabAnswers>(DEFAULT_LAB_ANSWERS);
  const [mode, setMode] = useState<'experiment' | 'result'>(() =>
    savedResult ? 'result' : 'experiment',
  );

  useEffect(() => {
    let cancelled = false;
    void dataProvider.getUniverse().then((res) => {
      if (!cancelled) setBundle(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const nodeLookup = useMemo(() => {
    const map: Record<string, NodeLookupEntry> = {};
    if (!bundle) return map;
    for (const ism of bundle.isms) {
      for (const n of ism.nodes) {
        map[n.id] = { title: n.title, ismTitle: ism.title, world: ism.world };
      }
    }
    return map;
  }, [bundle]);

  const handleFinish = () => {
    const res = computeLabResult(answers);
    saveLabResult(res);
    setMode('result');
  };

  const handleRetake = () => {
    setAnswers(DEFAULT_LAB_ANSWERS);
    setStepIndex(0);
    setMode('experiment');
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#040812]">
      {/* Split Star-Sky & Deep-Sea Ambient Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 30% 18%, rgba(228, 179, 99, 0.14), transparent 70%), radial-gradient(ellipse 75% 55% at 72% 85%, rgba(92, 225, 230, 0.13), transparent 70%), linear-gradient(180deg, #03060f 0%, #071224 50%, #020710 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-x-0 top-1/2 h-[1px] -translate-y-1/2 opacity-35"
        style={{
          background:
            'linear-gradient(90deg, rgba(92,225,230,0) 0%, rgba(245,242,235,0.45) 50%, rgba(228,179,99,0) 100%)',
        }}
      />

      <TopHudBar mode="lab" onOpenSearch={onOpenSearch} />

      {/* Centered Scrollable Lab Content */}
      <div className="thin-scroll relative z-10 h-full w-full overflow-y-auto px-6 pb-10 pt-[88px]">
        <div className="mx-auto mb-4 flex max-w-[980px] flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] tracking-[0.18em] text-[#e4b363]/85">
              INTERACTIVE THOUGHT EXPERIMENTS · 6 站双界思想实验场
            </div>
            <h1 className="font-serif-display mt-0.5 text-[24px] font-bold text-[#f6f3ec]">
              {mode === 'result' && savedResult ? '你的双界星海个人坐标档案' : '用 6 次真实抉择定位你的精神坐标'}
            </h1>
          </div>

          {savedResult && mode === 'experiment' && (
            <button
              type="button"
              onClick={() => setMode('result')}
              className="cursor-pointer rounded-full border border-[#5ce1e6]/40 bg-[#5ce1e6]/12 px-3.5 py-1.5 text-[12px] text-[#bff6fa] transition hover:bg-[#5ce1e6]/20"
            >
              返回上次结果：{savedResult.archetypeTitle}
            </button>
          )}
        </div>

        {mode === 'result' && savedResult ? (
          <LabResultView
            result={savedResult}
            nodeLookup={nodeLookup}
            onRetake={handleRetake}
          />
        ) : (
          <ExperimentStage
            stepIndex={stepIndex}
            answers={answers}
            onChangeAnswers={setAnswers}
            onStepChange={setStepIndex}
            onFinish={handleFinish}
          />
        )}
      </div>
    </main>
  );
}
