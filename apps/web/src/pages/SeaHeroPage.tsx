import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Waves } from 'lucide-react';
import type { CrossWorldLink, GraphEdge, IsmData, KnowledgeNode, Manifest } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { NeuralGraphCanvas } from '../components/NeuralGraphCanvas';
import { TopHudBar } from '../components/TopHudBar';
import { WallpaperStage } from '../components/WallpaperStage';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';

interface SeaHeroPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const SEA_PREVIEW_NODES: KnowledgeNode[] = [
  {
    id: 'psychoanalysis:concept:unconscious',
    slug: 'unconscious',
    title: '潜意识',
    enTitle: 'The Unconscious',
    type: 'concept',
    ring: 1,
    angleDeg: -135,
    definition: '意识水面之下持续运作的记忆、冲动与情感动力系统。',
    points: ['冰山理论核心概念。'],
    quote: { text: '自我并非自己居所的主人。', attribution: '弗洛伊德 (1917)' },
    videos: [{ title: 'Preview', channel: 'YaleCourses', channelType: 'university', youtubeId: '-lF-uMIfL6s' }],
    sources: [{ citation: 'Sigmund Freud (1915), The Unconscious' }],
    tags: [],
  },
  {
    id: 'psychoanalysis:concept:iceberg-model',
    slug: 'iceberg-model',
    title: '冰山模型',
    enTitle: 'Topographic Model',
    type: 'concept',
    ring: 1,
    angleDeg: -45,
    definition: '以意识、前意识与潜意识三层隐喻描绘心灵的深潜结构。',
    points: ['水面之上仅占极小部分。'],
    quote: { text: '梦是通往潜意识的康庄大道。', attribution: '弗洛伊德 (1900)' },
    videos: [],
    sources: [{ citation: 'Freud (1900)' }],
    tags: [],
  },
  {
    id: 'psychoanalysis:concept:defense-mechanisms',
    slug: 'defense-mechanisms',
    title: '防御机制',
    enTitle: 'Defense Mechanisms',
    type: 'concept',
    ring: 1,
    angleDeg: 35,
    definition: '自我为缓解焦虑而采取的无意识心理保护策略。',
    points: ['压抑、合理化、投射等。'],
    quote: { text: '防御是自我的无意识盾牌。', attribution: '安娜·弗洛伊德 (1936)' },
    videos: [],
    sources: [{ citation: 'Anna Freud (1936)' }],
    tags: [],
  },
  {
    id: 'psychoanalysis:figure:freud',
    slug: 'freud',
    title: '西格蒙德·弗洛伊德',
    enTitle: 'Sigmund Freud',
    type: 'figure',
    ring: 2,
    angleDeg: 145,
    definition: '精神分析学派创立者。',
    points: ['提出潜意识、本我/自我/超我。'],
    quote: { text: '凡被压抑的，终将以另一种方式回归。', attribution: '弗洛伊德' },
    videos: [],
    sources: [{ citation: 'SEP' }],
    tags: [],
  },
  {
    id: 'psychoanalysis:book:interpretation-of-dreams',
    slug: 'interpretation-of-dreams',
    title: '《梦的解析》',
    enTitle: 'The Interpretation of Dreams',
    type: 'book',
    ring: 2,
    angleDeg: 108,
    definition: '精神分析奠基著作（1899/1900）。',
    points: ['分析显梦与隐梦机制。'],
    quote: { text: '梦是被压抑愿望的伪装满足。', attribution: '弗洛伊德 (1900)' },
    videos: [],
    sources: [{ citation: 'Freud (1900)' }],
    tags: [],
  },
];

const SEA_PREVIEW_EDGES: GraphEdge[] = [
  { from: 'ism:psychoanalysis', to: 'psychoanalysis:concept:unconscious', kind: 'belong' },
  { from: 'ism:psychoanalysis', to: 'psychoanalysis:concept:iceberg-model', kind: 'belong' },
  { from: 'ism:psychoanalysis', to: 'psychoanalysis:concept:defense-mechanisms', kind: 'belong' },
  { from: 'ism:psychoanalysis', to: 'psychoanalysis:figure:freud', kind: 'belong' },
  { from: 'psychoanalysis:figure:freud', to: 'psychoanalysis:book:interpretation-of-dreams', kind: 'belong' },
  { from: 'psychoanalysis:concept:unconscious', to: 'psychoanalysis:concept:iceberg-model', kind: 'related' },
];

const SEA_PREVIEW_CROSS: CrossWorldLink[] = [
  {
    fromNodeId: 'psychoanalysis:concept:defense-mechanisms',
    targetWorld: 'sky',
    targetIsmId: 'existentialism',
    targetNodeId: 'existentialism:concept:bad-faith',
    targetLabel: '存在主义 · 自欺',
    relation: '无意识防御 vs 意识自欺',
  },
];

export function SeaHeroPage({ manifest, onOpenSearch }: SeaHeroPageProps) {
  const { ismId = 'psychoanalysis' } = useParams();
  const navigate = useNavigate();
  const [ism, setIsm] = useState<IsmData | null>(null);
  const [bursting, setBursting] = useState(false);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  useEffect(() => {
    let cancelled = false;
    setBursting(false);
    void dataProvider.getIsm(ismId).then((data) => {
      if (!cancelled) {
        setIsm(data);
        ambientAudio.setContext('sea', data.visual.depthLayer);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ismId]);

  const seaIsms = useMemo(() => {
    const orderMap: Record<string, number> = {
      behaviorism: 1,
      'positive-psychology': 2,
      psychoanalysis: 3,
    };
    return (manifest?.isms.filter((m) => m.world === 'sea') ?? []).sort(
      (a, b) => (orderMap[a.id] ?? 9) - (orderMap[b.id] ?? 9),
    );
  }, [manifest]);

  if (!ism) {
    return (
      <main className="grid h-screen w-screen place-items-center bg-[#020912] text-[#9de6ee]">
        正在潜入深海世界…
      </main>
    );
  }

  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;

  const handleBurstEnter = () => {
    if (ism.status !== 'ready') return;
    setBursting(true);
    setTimeout(() => {
      navigate(`/sea/${ism.id}/graph`);
    }, 520);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#020912]">
      <WallpaperStage visual={ism.visual} />
      <TopHudBar mode="hero" activeWorld="sea" onOpenSearch={onOpenSearch} />

      {/* Left 3-Layer Ocean Depth Profile Ruler */}
      <aside className="fixed bottom-14 left-6 top-24 z-20 hidden w-[225px] flex-col justify-between md:flex lg:left-10">
        <div className="absolute bottom-4 left-[7px] top-4 w-[1.5px] bg-gradient-to-b from-[#a2e0f0]/55 via-[#5ce1e6]/25 to-[#5ce1e6]/85" />
        {seaIsms.map((item) => {
          const active = item.id === ism.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(`/sea/${item.id}`)}
              className="group relative cursor-pointer pl-7 text-left transition"
            >
              <span
                className={`absolute left-[2px] top-1.5 h-2.5 w-2.5 rounded-full border transition ${
                  active
                    ? 'border-[#e2fcff] bg-[#5ce1e6] shadow-[0_0_16px_rgba(92,225,230,0.95)]'
                    : 'border-[#91e0ec]/55 bg-[#0b2438] group-hover:border-[#5ce1e6]'
                }`}
              />
              <div className="font-mono text-[10.5px] tracking-[0.06em] text-[#91d7e4]/75">
                {item.visual.depthMeters ?? item.enTitle}
              </div>
              <div
                className={`font-serif-display mt-0.5 text-[17px] transition ${
                  active ? 'font-bold text-[#eefaff]' : 'text-[#d7eef6]/70 group-hover:text-white'
                }`}
              >
                {item.title}
              </div>
              <div className="mt-0.5 line-clamp-1 text-[11px] text-[#87b2c8]/70">
                {item.status === 'ready' ? (
                  <span className="text-[#78ecf2]">已开放 · {item.nodeCount} 节点</span>
                ) : item.visual.video ? (
                  '专属动态壁纸 · 即将开放'
                ) : (
                  '壁纸筹备中 · 即将开放'
                )}
              </div>

              {item.id === 'positive-psychology' && item.visual.video && (
                <div
                  className={`mt-2 flex w-[205px] items-center gap-2 rounded-xl border p-1.5 backdrop-blur-md transition duration-300 ${
                    active
                      ? 'border-[#5ce1e6]/55 bg-[#071c2b]/88 shadow-[0_0_20px_rgba(92,225,230,0.2)]'
                      : 'border-white/12 bg-[#06121e]/78 group-hover:border-[#5ce1e6]/35'
                  }`}
                >
                  <img
                    src={item.visual.video.poster}
                    alt="海底阳光层预览"
                    className="h-9 w-14 shrink-0 rounded-md object-cover"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[11px] text-[#9ff3ea]">海底阳光层 · 积极心理学</div>
                    <div className="truncate text-[10px] text-[#7c89a0]">点击切换意象</div>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </aside>

      {/* Main Left-Center Hero */}
      <section
        className={`absolute left-8 top-1/2 z-20 max-w-[640px] -translate-y-1/2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:left-[280px] lg:left-[290px] 2xl:left-[320px] ${
          bursting ? 'scale-110 opacity-0 blur-sm' : 'scale-100 opacity-100'
        }`}
      >
        <div className="mb-3.5 inline-flex items-center gap-2.5 text-[12.5px] uppercase tracking-[0.2em] text-[#5ce1e6]">
          <span className="h-px w-6 bg-[#5ce1e6]/75" />
          <span>{ism.enTitle} · 心理学 / 深海世界{ism.status === 'ready' ? '' : ' · 预告'}</span>
        </div>

        <h1
          onClick={handleBurstEnter}
          className={`font-serif-display text-[clamp(44px,5vw,92px)] font-bold leading-[1.06] tracking-[0.08em] text-[#eef9fc] drop-shadow-[0_8px_40px_rgba(0,0,0,0.7)] ${
            ism.status === 'ready' ? 'cursor-pointer transition hover:text-white' : ''
          }`}
        >
          {ism.title}
        </h1>

        <p className="mt-5 max-w-[470px] text-[clamp(14.5px,1.1vw,18px)] font-light leading-[1.75] text-[#d6ecf5]/86 2xl:max-w-[540px]">
          {ism.epigraph}
        </p>

        <div className="mt-8">
          {ism.status === 'ready' ? (
            <button
              type="button"
              data-testid="burst-sea-graph-btn"
              onClick={handleBurstEnter}
              className="group inline-flex cursor-pointer items-center gap-4 rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/12 py-3 pl-4 pr-7 text-left shadow-[0_0_40px_rgba(92,225,230,0.16)] backdrop-blur-md transition duration-300 hover:scale-[1.02] hover:border-[#5ce1e6]/80 hover:bg-[#5ce1e6]/20"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full border border-[#a8f7fa]/60 bg-[#5ce1e6]/30 text-[#e7feff] transition duration-300 group-hover:scale-110">
                <Waves className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-[15.5px] font-medium tracking-[0.08em] text-[#e9fbfe]">
                  点击潜入深海神经网络
                </span>
                <span className="mt-0.5 block text-[12px] tracking-[0.04em] text-[#a8e0ea]/82">
                  {ism.nodes.length} 个真实文献与概念节点 · 约 {ism.estimatedMinutes ?? 25} 分钟探索 · 已点亮 {litCount}/{ism.nodes.length} ★
                </span>
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-3.5 rounded-full border border-[#5ce1e6]/40 bg-[#5ce1e6]/10 px-5 py-2.5 backdrop-blur-md">
                <span className="h-3 w-3 rounded-full bg-[#7df5f9] shadow-[0_0_16px_#5ce1e6]" />
                <div>
                  <div className="text-[14px] font-medium text-[#e9fbfe]">
                    图谱正在编撰与来源核验中（即将开放）
                  </div>
                  <div className="text-[11.5px] text-[#a8e0ea]/80">
                    与已开放主义共享同一套神经星图引擎
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/sea/psychoanalysis/graph')}
                className="cursor-pointer rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/14 px-4 py-2 text-[12.5px] text-[#bff6fa] backdrop-blur-md transition hover:bg-[#5ce1e6]/24"
              >
                体验已开放：精神分析深海图谱 ↗
              </button>
              <button
                type="button"
                onClick={() => navigate('/sky/existentialism/graph')}
                className="cursor-pointer rounded-full border border-[#e4b363]/40 bg-[#e4b363]/12 px-4 py-2 text-[12.5px] text-[#f6dfb2] backdrop-blur-md transition hover:bg-[#e4b363]/22"
              >
                存在主义星图 ↗
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Top-Right Interactive Sea Skin Preview (shown only on coming-soon sea entries so active hero keeps iceberg clear) */}
      {ism.status !== 'ready' && (
        <section className="fixed right-6 top-20 z-20 hidden w-[430px] rounded-2xl border border-[#5ce1e6]/28 bg-[#040f1b]/82 p-3.5 shadow-2xl backdrop-blur-2xl xl:block xl:w-[450px] 2xl:w-[500px]">
          <div className="flex items-center justify-between border-b border-[#5ce1e6]/16 pb-2">
            <span className="text-[12.5px] font-semibold tracking-[0.05em] text-[#d7f8fb]">
              同源图谱引擎 · 深海换肤预览 (Sea Skin)
            </span>
            <span className="rounded-full border border-[#5ce1e6]/34 bg-[#5ce1e6]/14 px-2 py-0.5 text-[10.5px] text-[#5ce1e6]">
              可拖拽 · 发光生物 × 洋流
            </span>
          </div>

          <div className="mt-2 h-[220px] w-full overflow-hidden rounded-xl border border-[#5ce1e6]/12 bg-[#020a12]/88 xl:h-[260px]">
            <NeuralGraphCanvas
              world="sea"
              centerId="ism:psychoanalysis"
              centerLabel="精神分析"
              nodes={SEA_PREVIEW_NODES}
              edges={SEA_PREVIEW_EDGES}
              crossWorldLinks={SEA_PREVIEW_CROSS}
              visitedNodeIds={{
                'psychoanalysis:concept:unconscious': 'preview',
                'psychoanalysis:concept:iceberg-model': 'preview',
                'psychoanalysis:figure:freud': 'preview',
              }}
              leftInsetPx={0}
              rightInsetPx={0}
              zoomMultiplier={0.66}
              onCrossWorldClick={(link) =>
                navigate(`/${link.targetWorld}/${link.targetIsmId}/node/bad-faith`)
              }
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] text-[#a4d6e4]/80">
            <span>青蓝荧光 = 已点亮（点亮深海机制）</span>
            <span>点右上金星可直达「存在主义 · 自欺」</span>
          </div>
        </section>
      )}

      <div className="pointer-events-none fixed bottom-6 right-8 z-20 hidden rounded-full border border-[#5ce1e6]/24 bg-[#040f1b]/72 px-3.5 py-1.5 text-[11.5px] text-[#c3eef5]/85 md:inline-flex">
        <span>◈ {ism.visual.video?.caption ?? `${ism.title} · 深度概念层`}</span>
      </div>
    </main>
  );
}
