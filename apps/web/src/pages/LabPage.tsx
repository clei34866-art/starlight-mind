import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { decodeLabSharePayload, type SharedLabProfile } from '../lab/urlCodec';
import { useUserStore } from '../store/useUserStore';

interface LabPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function LabPage({ onOpenSearch }: LabPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const savedResult = useUserStore((s) => s.labResult);
  const saveLabResult = useUserStore((s) => s.saveLabResult);

  const sharedResultToken = searchParams.get('r');
  const compareToken = searchParams.get('compare');
  const sharedProfile = useMemo(() => decodeLabSharePayload(sharedResultToken), [sharedResultToken]);
  const compareProfile = useMemo(() => decodeLabSharePayload(compareToken), [compareToken]);

  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<LabAnswers>(DEFAULT_LAB_ANSWERS);
  const [mode, setMode] = useState<'experiment' | 'result'>(() =>
    sharedProfile || savedResult ? 'result' : 'experiment',
  );

  useEffect(() => {
    if (sharedProfile) {
      setMode('result');
    }
  }, [sharedProfile]);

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
        map[n.id] = {
          title: n.title,
          ismTitle: ism.title,
          world: ism.world,
          ismId: ism.id,
          slug: n.slug,
        };
      }
    }
    return map;
  }, [bundle]);

  const handleFinish = () => {
    const res = computeLabResult(answers);
    saveLabResult(res);
    if (sharedResultToken) {
      const next = new URLSearchParams(searchParams);
      next.delete('r');
      setSearchParams(next, { replace: true });
    }
    setMode('result');
  };

  const handleRetake = () => {
    if (sharedResultToken) {
      const next = new URLSearchParams(searchParams);
      next.delete('r');
      setSearchParams(next, { replace: true });
    }
    setAnswers(DEFAULT_LAB_ANSWERS);
    setStepIndex(0);
    setMode('experiment');
  };

  const activeResult: SharedLabProfile | null = sharedProfile ?? savedResult;

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-[#040812]">
      {/* Split Star-Sky & Deep-Sea Ambient Backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 30% 18%, rgba(228, 179, 99, 0.14), transparent 70%), radial-gradient(ellipse 75% 55% at 72% 85%, rgba(92, 225, 230, 0.13), transparent 70%), linear-gradient(180deg, #03060f 0%, #071224 50%, #020710 100%)',
        }}
      />

      <TopHudBar mode="lab" onOpenSearch={onOpenSearch} />

      <div className="relative z-10 mx-auto w-full max-w-[1040px] px-5 pb-14 pt-24 md:px-8 md:pt-[96px]">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[13px] text-[#e4b363]">
              哲学与心理学的 6 站直觉测试
            </div>
            <h1 className="font-serif-display mt-1 text-[26px] font-bold text-[#f6f3ec] md:text-[32px]">
              {mode === 'result' && activeResult
                ? '你的个人精神坐标档案'
                : '做个思想小实验 · 找到你的精神坐标'}
            </h1>
          </div>

          {savedResult && mode === 'experiment' && (
            <button
              type="button"
              onClick={() => setMode('result')}
              className="cursor-pointer rounded-full border border-[#5ce1e6]/40 bg-[#5ce1e6]/12 px-4 py-1.5 text-[13px] text-[#bff6fa] transition hover:bg-[#5ce1e6]/20"
            >
              返回上次结果：{savedResult.archetypeTitle}
            </button>
          )}
        </div>

        {compareProfile && (
          <div className="mb-4 rounded-2xl border border-[#fbbf24]/45 bg-[#fbbf24]/10 px-4 py-2.5 text-[13px] text-[#f6dfb2]">
            {mode === 'experiment'
              ? `好友「${compareProfile.archetypeTitle}」邀请你同图对比：完成下面 6 站实验即可叠加雷达图`
              : `正在叠加对比好友「${compareProfile.archetypeTitle}」的双界思想坐标`}
          </div>
        )}

        {mode === 'result' && activeResult ? (
          <LabResultView
            result={activeResult}
            nodeLookup={nodeLookup}
            compareProfile={compareProfile}
            isSharedPreview={Boolean(sharedProfile)}
            onRetake={handleRetake}
          />
        ) : (
          <ExperimentStage
            stepIndex={stepIndex}
            answers={answers}
            nodeLookup={nodeLookup}
            onChangeAnswers={setAnswers}
            onStepChange={setStepIndex}
            onFinish={handleFinish}
          />
        )}
      </div>
    </main>
  );
}
