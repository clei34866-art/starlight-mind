import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Manifest, UniverseBundle } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { ClassicExperimentsSection } from '../components/lab/ClassicExperimentsSection';
import { ExperimentStage } from '../components/lab/ExperimentStage';
import {
  InstallationsGallerySection,
  isValidInstallationIsmId,
  type InstallationIsmId,
} from '../components/lab/InstallationsGallerySection';
import { LabResultView } from '../components/lab/LabResultView';
import { dataProvider } from '../data/provider';
import type { ExperimentId } from '../three/experiments/types';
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
  const visited3DIds = useUserStore((s) => s.visited3DIds);
  const explored3DCount = Object.keys(visited3DIds).length;

  const sharedResultToken = searchParams.get('r');
  const compareToken = searchParams.get('compare');
  const expParam = searchParams.get('exp');
  const instParam = searchParams.get('inst');
  const modeParam = searchParams.get('mode');
  const activeTab: 'self' | 'classics' | 'installations' =
    modeParam === 'installations' || isValidInstallationIsmId(instParam)
      ? 'installations'
      : modeParam === 'classics' ||
          expParam === 'pavlov' ||
          expParam === 'milgram' ||
          expParam === 'hawthorne'
        ? 'classics'
        : 'self';
  const activeExp: ExperimentId =
    expParam === 'milgram' || expParam === 'hawthorne' ? expParam : 'pavlov';
  const activeInst: InstallationIsmId = isValidInstallationIsmId(instParam)
    ? instParam
    : 'existentialism';

  const switchTab = (
    tab: 'self' | 'classics' | 'installations',
    exp: ExperimentId = activeExp,
    inst: InstallationIsmId = activeInst,
  ) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'installations') {
      next.set('mode', 'installations');
      next.set('inst', inst);
      next.delete('exp');
    } else if (tab === 'classics') {
      next.set('mode', 'classics');
      next.set('exp', exp);
      next.delete('inst');
    } else {
      next.delete('mode');
      next.delete('exp');
      next.delete('inst');
    }
    setSearchParams(next, { replace: true });
  };

  const sharedProfile = useMemo(
    () => decodeLabSharePayload(sharedResultToken),
    [sharedResultToken],
  );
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
    <>
      <TopHudBar mode="lab" onOpenSearch={onOpenSearch} />

      <main
        className="relative min-h-screen w-full overflow-x-hidden text-[var(--text-primary)]"
        style={{ background: 'var(--bg-sky-gradient)' }}
      >
        <div className="wallpaper-engraving-overlay fixed inset-0 z-0" aria-hidden="true" />
        <div className="wallpaper-grain-overlay fixed inset-0 z-0" aria-hidden="true" />

        <div className="relative z-10 mx-auto w-full max-w-[1200px] px-6 pb-12 pt-20 md:px-10 md:pt-20">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[14px] text-[var(--accent-gold-light)]">
                {activeTab === 'installations'
                  ? '六大主义 · 3D 铜版画交互思想装置'
                  : activeTab === 'classics'
                    ? '经典心理学实验史 · 3D 仪器与空间复原'
                    : '哲学与心理学 · 6 站直觉思想实验'}
              </div>
              <h1 className="font-serif-display mt-1 text-[28px] font-bold text-[var(--text-ivory)] md:text-[32px]">
                {activeTab === 'installations'
                  ? '6 座 3D 思想装置实验室'
                  : activeTab === 'classics'
                    ? '经典实验仪器复原实验室'
                    : mode === 'result' && activeResult
                      ? '你的个人思想坐标档案'
                      : '思想实验 · 找到你的双界坐标'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(activeTab === 'installations' || activeTab === 'classics') && (
                <span
                  data-testid="lab-3d-explored-badge"
                  className="num rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3 py-1.5 text-[14px] text-[var(--accent-gold-light)]"
                >
                  已探索 3D 场景 {explored3DCount}/9
                </span>
              )}
              <button
                type="button"
                data-testid="lab-tab-self"
                onClick={() => switchTab('self')}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-2 text-[14px] transition ${
                  activeTab === 'self'
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                6 站直觉坐标测评
              </button>
              <button
                type="button"
                data-testid="lab-tab-classics"
                onClick={() => switchTab('classics', activeExp)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-2 text-[14px] transition ${
                  activeTab === 'classics'
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                3D 经典实验复原
              </button>
              <button
                type="button"
                data-testid="lab-tab-installations"
                onClick={() => switchTab('installations', activeExp, activeInst)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-2 text-[14px] transition ${
                  activeTab === 'installations'
                    ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                6 座 3D 思想装置
              </button>
            </div>
          </div>

          {activeTab === 'installations' ? (
            <InstallationsGallerySection
              activeInst={activeInst}
              onSelectInst={(id) => switchTab('installations', activeExp, id)}
            />
          ) : activeTab === 'classics' ? (
            <ClassicExperimentsSection
              activeExp={activeExp}
              onSelectExp={(id) => switchTab('classics', id)}
            />
          ) : (
            <>
              {savedResult && mode === 'experiment' && (
                <div className="mb-4">
                  <button
                    type="button"
                    onClick={() => setMode('result')}
                    className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 py-2 text-[14px] text-[var(--accent-gold-light)] transition hover:border-[var(--accent-gold)]"
                  >
                    返回上次结果：{savedResult.archetypeTitle}
                  </button>
                </div>
              )}

              {compareProfile && (
                <div className="mb-5 rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-5 py-3 text-[14px] text-[var(--accent-gold-light)]">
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
            </>
          )}
        </div>
      </main>
    </>
  );
}
