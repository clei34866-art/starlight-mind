import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, FlaskConical, Lightbulb } from 'lucide-react';
import type { IsmData, KnowledgeNode, Manifest, WorldId } from '@starlight/schema';
import { loadIsmCached, preloadGraphChunk } from '../data/provider';
import { READING_PATHS_V2 } from '../data/readingPathsV2';
import { useUserStore } from '../store/useUserStore';
import { recordHeroBurst } from '../utils/burstBridge';
import { pickTenMinutePrimer } from '../utils/ismHelpers';
import { AstrolabeRing, CornerFrame, Divider, EmblemDraw, NodeTypeIcon, PortraitFrame } from './art';
import { HeroPageSkeleton } from './PageSkeletons';
import { TopHudBar } from './TopHudBar';
import { WallpaperStage } from './WallpaperStage';

interface IsmHeroShellProps {
  world: WorldId;
  ism: IsmData | null;
  activeIsmId?: string;
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const WORLD_ORDER: Record<WorldId, Record<string, number>> = {
  sky: { existentialism: 1, stoicism: 2, nihilism: 3 },
  sea: { psychoanalysis: 1, 'positive-psychology': 2, behaviorism: 3 },
};

const TYPE_LABEL_CN: Record<KnowledgeNode['type'], string> = {
  concept: '核心概念',
  figure: '代表人物',
  book: '入门著作',
  article: '学术文献',
};

/** 项目书 §5.2「10 分钟读懂」：每个主义配 1 个贴近日常的生活例子 */
const EVERYDAY_EXAMPLES: Record<string, { title: string; body: string; takeaway: string }> = {
  existentialism: {
    title: '站在转行与安稳之间的周一早晨',
    body: '你手握一份体面却令你麻木的工作，总想等“家里同意”“行业稳定”或“找到真正的天命”后再行动。萨特会指出：迟迟不做决定本身就已经是一个决定——把选择权交给“形势”或“性格”，正是逃避自由的“自欺”。',
    takeaway: '没有写好的剧本，每一次起身与停留都在刻写你是谁。',
  },
  stoicism: {
    title: '赶赴重要会议却遇上暴雨堵车',
    body: '路况与天气落在“不在我”的一侧，再焦虑也无法挪动前方车流半寸；但此刻是否立刻通知对方、调整开场节奏、保持呼吸平稳，则完全落在“在我”的一侧。斯多葛练习把情绪能量从不可控的外部收回至可控的判断。',
    takeaway: '真正扰动你的往往不是堵车本身，而是“今天彻底毁了”这个判断。',
  },
  nihilism: {
    title: '考上目标院校或拿到晋升后的次日清晨',
    body: '你沿着别人给出的清单奔跑了五年，终于勾掉最后一项，却在醒来后感到一阵莫名的空洞：当外部奖励与标准答案突然失效，旧价值崩塌后的空白便是虚无主义的起点——既可能滑向倦怠，也可能逼迫你亲手重估什么真正值得。',
    takeaway: '看清既有意义并非天然铁律之后，创造才成为可能。',
  },
  psychoanalysis: {
    title: '明明打算冷静沟通，却因对方一句停顿突然动怒',
    body: '表面上是在争论家务分工，但瞬间的委屈与防御强度远超当下事件本身。精神分析把这视作冰山之下的旧日情感移情：童年被忽视的记忆在无意识中接管了反应，直到你辨认出“我正在回应谁”，情绪才开始松动。',
    takeaway: '反复绊倒你的并非偶然情绪，而是尚未被意识命名的内在冲突。',
  },
  behaviorism: {
    title: '睡前明明想早睡，手却自动点开短视频',
    body: '并非“意志力天生薄弱”，而是一条高度稳固的操作性条件回路：关灯躺下成为线索，滑动屏幕带来不定时出现的新鲜内容（变比率强化），使行为极难消退。把手机放到卧室门外、换上纸质书，就是在改写环境线索与强化程序。',
    takeaway: '改变环境线索与反馈节律，往往比空喊自律更有效。',
  },
  'positive-psychology': {
    title: '周末整理书房或练习乐器时忘记了看表',
    body: '任务既不枯燥到发困，也不难到令人崩溃，每一步都有即时反馈，注意力全部汇入眼前动作——这就是米哈里描述的“心流”。积极心理学不只修复创伤，也研究如何通过投入、连接与品格优势让日常长出持久充实感。',
    takeaway: '幸福不只是没有痛苦，更是能力与挑战恰好咬合时的全情投入。',
  },
};

/** 项目书 §5.2 & §7 C 组：每个主义页正文之后的「思想装置」预览 */
const INSTALLATION_PREVIEWS: Record<
  string,
  { title: string; subtitle: string; description: string; concepts: string[] }
> = {
  existentialism: {
    title: '《禁闭》的房间',
    subtitle: '第二帝国风格客厅 · 三张沙发、铜像、裁纸刀与无镜空间',
    description:
      '步入没有镜子也无需刑具的封闭客厅：在彼此的注视下观察「他人即地狱」如何生成，即使大门最终打开，看清人们为何依然迟疑不前。',
    concepts: ['他人即地狱', '自欺', '绝对自由'],
  },
  stoicism: {
    title: '控制二分天平',
    subtitle: '石柱底座天平 · 左盘「在我」与右盘「不在我」',
    description:
      '把 12 张日常生活事件卡逐一放上石制天平左右两盘，在倾仰之间对照爱比克泰德《手册》第一章，区分可掌控的判断与外部偶然。',
    concepts: ['控制二分法', '宁静无扰', '理性判断'],
  },
  nihilism: {
    title: '熄灭的四角星',
    subtitle: '星体裂隙与循环之环 · 三阶段进程演进',
    description:
      '凝视一颗星体依次经历开裂、崩塌与燃尽，随滚动走过「上帝死了」「价值重估」与「永恒轮回」，观察余烬重新聚拢为循环之环。',
    concepts: ['价值重估', '永恒轮回', '积极虚无主义'],
  },
  psychoanalysis: {
    title: '冰山剖切',
    subtitle: '水线上下三维剖面 · 第一拓扑与第二拓扑双视图',
    description:
      '沿水线拖动剖切平面，依次显露意识、前意识与潜意识，并切换本我、自我、超我结构与防御机制发挥作用的边界位置。',
    concepts: ['潜意识', '本我·自我·超我', '防御机制'],
  },
  behaviorism: {
    title: '斯金纳箱与累积记录器',
    subtitle: '杠杆、信号灯、食丸槽与实时反应曲线',
    description:
      '切换 FR、VR、FI、VI 四种强化程序与消退阶段，观察累积记录器如何即时绘出扇贝形或高而稳的斜线反应轨迹。',
    concepts: ['操作性条件作用', '强化程序', '消退与塑造'],
  },
  'positive-psychology': {
    title: 'PERMA 生长之树',
    subtitle: '五维共生幼苗 · 枝、叶、花、根、光联动生长',
    description:
      '调节积极情绪（P）、投入（E）、关系（R）、意义（M）与成就（A）五组维度，观察树冠形态演变与对应实证研究出处。',
    concepts: ['PERMA 模型', '心流', '品格优势'],
  },
};

const BURST_SPARKS = Array.from({ length: 24 }, (_, i) => {
  const angleDeg = Math.round((360 / 24) * i + (i % 2 === 0 ? 5 : -5));
  const distPx = 150 + (i % 3) * 115;
  return {
    angleDeg,
    angle: `${angleDeg}deg`,
    distPx,
    dist: `${distPx}px`,
    size: i % 3 === 0 ? 5 : 3.5,
  };
});

export function IsmHeroShell({
  world,
  ism,
  activeIsmId,
  manifest,
  onOpenSearch,
}: IsmHeroShellProps) {
  const navigate = useNavigate();
  const [bursting, setBursting] = useState(false);
  const [pathLevel, setPathLevel] = useState<'primer' | 'beginner' | 'intermediate' | 'primary'>('primer');
  const burstTimerRef = useRef<number | null>(null);
  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  useEffect(() => {
    setBursting(false);
    setPathLevel('primer');
    return () => {
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
        burstTimerRef.current = null;
      }
    };
  }, [world, ism?.id]);

  const worldIsms = useMemo(() => {
    const order = WORLD_ORDER[world];
    return (manifest?.isms.filter((m) => m.world === world) ?? []).sort(
      (a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9),
    );
  }, [manifest, world]);

  const otherIsms = useMemo(
    () => (ism ? worldIsms.filter((m) => m.id !== ism.id) : []),
    [worldIsms, ism],
  );

  const primer = useMemo(() => (ism ? pickTenMinutePrimer(ism) : null), [ism]);

  const readingNodes = useMemo(() => {
    if (!ism) return [];
    const byId = new Map(ism.nodes.map((n) => [n.id, n]));
    return (ism.readingPath?.steps ?? [])
      .map((id: string) => byId.get(id))
      .filter((n): n is KnowledgeNode => Boolean(n));
  }, [ism]);

  const isSea = world === 'sea';

  if (!ism) {
    return (
      <HeroPageSkeleton
        world={world}
        manifest={manifest}
        activeIsmId={activeIsmId}
        onOpenSearch={onOpenSearch}
      />
    );
  }

  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const progressPct = ism.nodes.length > 0 ? Math.round((litCount / ism.nodes.length) * 100) : 0;

  const handleEnterGraph = () => {
    if (ism.status !== 'ready' || bursting) return;
    void preloadGraphChunk();
    void loadIsmCached(ism.id);

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const ox = vw * 0.5;
    const oy = vh * 0.5;
    recordHeroBurst({
      ismId: ism.id,
      timestamp: performance.now(),
      originX: ox,
      originY: oy,
      points: BURST_SPARKS.map((sp) => {
        const rad = (sp.angleDeg * Math.PI) / 180;
        return {
          x: ox + Math.cos(rad) * sp.distPx,
          y: oy + Math.sin(rad) * sp.distPx,
        };
      }),
    });

    setBursting(true);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 160 : 600;
    burstTimerRef.current = window.setTimeout(() => {
      navigate(`/${world}/${ism.id}/graph`);
    }, duration);
  };

  // Unified primer + reading paths (§4.2 & §5.2)
  const primerNodes: KnowledgeNode[] = [];
  if (primer) {
    primerNodes.push(...primer.concepts);
    if (primer.figure) primerNodes.push(primer.figure);
    if (primer.book) primerNodes.push(primer.book);
  }

  const v2Paths = READING_PATHS_V2[ism.id] ?? [];
  const byId = new Map(ism.nodes.map((n) => [n.id, n]));
  const activeStepNodes: KnowledgeNode[] =
    pathLevel === 'primer'
      ? primerNodes.length > 0
        ? primerNodes
        : readingNodes
      : (v2Paths.find((p) => p.level === pathLevel)?.stepIds ?? [])
          .map((id) => byId.get(id))
          .filter((n): n is KnowledgeNode => Boolean(n));

  const activePathSubtitle =
    pathLevel === 'primer'
      ? '先读懂 3 个核心概念、1 位代表人物、1 本入门著作与 1 个生活例子，约 10 分钟建立整体坐标系。'
      : v2Paths.find((p) => p.level === pathLevel)?.subtitle ?? ism.summary;

  const everyday = EVERYDAY_EXAMPLES[ism.id];
  const installation = INSTALLATION_PREVIEWS[ism.id];

  return (
    <div
      className="min-h-screen w-full text-[var(--text-primary)]"
      style={{ background: 'var(--bg-canvas-gradient)' }}
    >
      <TopHudBar mode="hero" activeWorld={world} onOpenSearch={onOpenSearch} />

      {/* Radial Star Burst Overlay */}
      {bursting && (
        <div
          data-testid="hero-burst-overlay"
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 overflow-hidden bg-[var(--bg-canvas)]/92 backdrop-blur-[2px]"
        >
          <div className="animate-star-burst-ring absolute left-1/2 top-1/2 h-[420px] w-[420px] rounded-full border border-[var(--accent-gold)]/65" />
          <div className="animate-star-burst-ring absolute left-1/2 top-1/2 h-[220px] w-[220px] rounded-full border-2 border-[var(--gold-bright)]/85" />
          {BURST_SPARKS.map((sp, idx) => (
            <span
              key={idx}
              className="animate-star-burst-particle absolute left-1/2 top-1/2 rounded-full bg-[var(--accent-gold)] shadow-[0_0_16px_var(--accent-gold-glow)]"
              style={
                {
                  width: sp.size,
                  height: sp.size,
                  '--burst-angle': sp.angle,
                  '--burst-dist': sp.dist,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <main className="pb-16">
        {/* Hero Fold — Full-Bleed Art-Pack Wallpaper + Idle Parallax + Left Safe-Zone + Hero Fine-Line Emblem Draw */}
        <section className="relative flex min-h-[76vh] w-full flex-col justify-center overflow-hidden">
          <WallpaperStage
            visual={ism.visual}
            ismId={ism.id}
            variant="contained"
            mode="fullbleed"
            parallax
            className="!absolute inset-0 z-0"
          />

          {/* Scattered Distant Stars for Sibling Isms */}
          {otherIsms.map((other, idx) => {
            const posClass =
              idx === 0 ? 'lg:right-[8vw] lg:top-[20%]' : 'lg:right-[14vw] lg:bottom-[20%]';
            return (
              <button
                key={other.id}
                type="button"
                data-testid={`scattered-ism-${other.id}`}
                onMouseEnter={() => void loadIsmCached(other.id)}
                onClick={() => navigate(`/${world}/${other.id}`)}
                className={`group hidden cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-left transition duration-200 hover:bg-[var(--gold-veil)] focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] lg:absolute lg:z-20 lg:flex ${posClass}`}
              >
                <span className="block h-2 w-2 rounded-full bg-[var(--accent-gold)] transition group-hover:bg-[var(--gold-bright)] glow-star" />
                <span className="font-serif-display text-[20px] tracking-[0.08em] text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                  {other.title}
                </span>
              </button>
            );
          })}

          {/* 12-Column Foreground Grid */}
          <div
            className={`relative z-10 mx-auto grid w-full max-w-[1360px] grid-cols-12 items-center gap-8 px-6 pb-14 pt-24 transition-all duration-600 ease-[var(--ease-standard)] md:px-10 ${
              bursting ? 'scale-[1.04] opacity-0 blur-[4px]' : 'scale-100 opacity-100'
            }`}
          >
            <div className="col-span-12 lg:col-span-7">
              {/* Breadcrumb (§5.2) */}
              <nav
                aria-label="面包屑导航"
                className="mb-4 flex items-center gap-2 text-[14px] text-[var(--text-muted)]"
              >
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="cursor-pointer hover:text-[var(--text-primary)]"
                >
                  {isSea ? '深海' : '星空'}
                </button>
                <span aria-hidden="true">›</span>
                <span className="text-[var(--accent-gold-light)]">{ism.title}</span>
              </nav>

              {/* Hero Title paired with ≥160px -hero.svg Emblem Draw Animation (§6.1) */}
              <div className="flex flex-wrap items-center gap-6">
                <div className="min-w-0">
                  <h1
                    data-testid="hero-ism-heading"
                    className="font-serif-display text-[clamp(48px,5.6vw,72px)] font-bold leading-[1.08] tracking-[0.06em] text-[var(--text-ivory)]"
                  >
                    <button
                      type="button"
                      data-testid="hero-giant-title-btn"
                      onMouseEnter={() => {
                        void preloadGraphChunk();
                        void loadIsmCached(ism.id);
                      }}
                      onClick={handleEnterGraph}
                      className="cursor-pointer text-left transition duration-200 hover:text-[var(--gold-bright)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)]"
                    >
                      {ism.title}
                    </button>
                  </h1>
                </div>

                <div className="hidden shrink-0 opacity-90 sm:block" aria-hidden="true">
                  <EmblemDraw
                    ismId={ism.id}
                    size={160}
                    playKey={ism.id}
                    duration={1000}
                    stagger={180}
                    delay={140}
                  />
                </div>
              </div>

              <p className="mt-4 max-w-[36em] text-[17px] leading-[1.7] text-[var(--text-secondary)]">
                {ism.epigraph}
              </p>

              {/* Clean Metrics Row (NO duplicated litCount/24 here — kept strictly once in bottom path bar!) */}
              <div className="mt-5 flex flex-wrap items-center gap-3 text-[14px] text-[var(--text-muted)]">
                <span>
                  共 <span className="num text-[var(--text-primary)]">{ism.nodes.length}</span> 个节点
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  预计阅读 <span className="num text-[var(--text-primary)]">{ism.estimatedMinutes ?? 25}</span> 分钟
                </span>
                {ism.visual.depthMeters && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>深度 {ism.visual.depthMeters}</span>
                  </>
                )}
              </div>

              {/* Primary CTA («从这里开始») + Secondary Action */}
              <div className="mt-7 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  data-testid={isSea ? 'burst-sea-graph-btn' : 'enter-sky-graph-btn'}
                  onMouseEnter={() => {
                    void preloadGraphChunk();
                    void loadIsmCached(ism.id);
                  }}
                  onClick={handleEnterGraph}
                  className="inline-flex h-11 cursor-pointer items-center gap-2.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-7 text-[15px] font-semibold text-[var(--text-on-accent)] transition duration-200 ease-[var(--ease-standard)] hover:bg-[var(--accent-gold-light)] glow-cta-hover active:scale-[0.98]"
                >
                  <span>从这里开始</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('unified-reading-section')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] px-5 text-[15px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
                >
                  <span>10 分钟读懂</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Unified 12-Column Editorial Section: 10 分钟读懂 + 阅读路径 + 代表人物铜版画 + 生活例子 (§5.2) */}
        <div
          id="unified-reading-section"
          className="mx-auto w-full max-w-[1360px] px-6 pt-12 md:px-10 md:pt-14"
        >
          <section className="grid grid-cols-12 gap-8 border-t border-[var(--border-subtle)] pt-10">
            {/* Left 4 Columns: Heading, Path Level Tabs, Representative Figure Copperplate Portrait */}
            <div className="col-span-12 space-y-6 lg:col-span-4">
              <div>
                <h2 className="font-serif-display text-[24px] font-bold text-[var(--text-primary)] md:text-[32px]">
                  10 分钟读懂与阅读路径
                </h2>
                <p className="mt-2 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                  {activePathSubtitle}
                </p>
              </div>

              {/* Unified Path Level Selector */}
              <div role="tablist" aria-label="阅读路径阶段" className="flex flex-wrap gap-2">
                {(
                  [
                    {
                      id: 'primer',
                      label: '10 分钟速览',
                      count: primerNodes.length || readingNodes.length,
                    },
                    ...v2Paths.map((p) => ({
                      id: p.level,
                      label: p.levelLabel,
                      count: p.stepIds.length,
                    })),
                  ] as Array<{
                    id: 'primer' | 'beginner' | 'intermediate' | 'primary';
                    label: string;
                    count: number;
                  }>
                ).map((tab) => {
                  const active = pathLevel === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPathLevel(tab.id)}
                      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border px-3.5 text-[14px] transition ${
                        active
                          ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="num text-[14px] text-[var(--text-muted)]">{tab.count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Representative Figure Spotlight with Art-Pack Copperplate Portrait */}
              {primer?.figure && (
                <button
                  type="button"
                  onClick={() => navigate(`/${world}/${ism.id}/node/${primer.figure!.slug}`)}
                  className="folio-card group flex w-full cursor-pointer items-center gap-4 rounded-[var(--radius-card)] p-4 text-left transition hover:border-[var(--accent-gold)]"
                >
                  <PortraitFrame
                    slug={primer.figure.slug}
                    ismId={ism.id}
                    name={primer.figure.title}
                    enName={primer.figure.enTitle}
                    compact
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <span className="inline-block rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2 py-0.5 text-[14px] text-[var(--accent-gold-light)]">
                      代表人物
                    </span>
                    <div className="font-serif-display text-[20px] font-bold text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                      {primer.figure.title}
                    </div>
                    <p className="line-clamp-3 text-[14px] leading-[1.6] text-[var(--text-secondary)]">
                      {primer.figure.definition}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Right 8 Columns: Unified Numbered Step Cards + 1 Everyday-Life Example (§5.2) */}
            <div className="col-span-12 space-y-6 lg:col-span-8">
              <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                {activeStepNodes.map((node, idx) => {
                  const lit = Boolean(visitedNodeIds[node.id]);
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => navigate(`/${world}/${ism.id}/node/${node.slug}`)}
                      className="group grid w-full cursor-pointer grid-cols-[44px_1fr_auto] items-center gap-4 py-4 text-left transition hover:bg-[var(--gold-veil)] md:px-4"
                    >
                      <span
                        className={`num text-[14px] font-medium ${
                          lit ? 'text-[var(--accent-gold-light)]' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-serif-display text-[17px] font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--gold-bright)]">
                            {node.title}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] px-2 py-0.5 text-[14px] text-[var(--text-muted)]">
                            <NodeTypeIcon type={node.type} className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                            <span>{TYPE_LABEL_CN[node.type]}</span>
                          </span>
                          {lit && (
                            <span className="text-[14px] text-[var(--accent-gold-light)]">
                              已点亮
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[15px] leading-[1.65] text-[var(--text-secondary)]">
                          {node.definition}
                        </p>
                      </div>

                      <ArrowRight
                        className="h-4 w-4 shrink-0 text-[var(--text-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--accent-gold-light)]"
                        strokeWidth={1.5}
                      />
                    </button>
                  );
                })}
              </div>

              {/* 1 Everyday-Life Example (§5.2) */}
              {everyday && (
                <CornerFrame
                  testId="hero-everyday-example"
                  seaSurface={isSea}
                  className="p-6"
                >
                  <div className="flex items-center gap-2 text-[14px] text-[var(--accent-gold-light)]">
                    <Lightbulb className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
                    <span>生活例子 · 把概念放回日常</span>
                  </div>
                  <h3 className="font-serif-display mt-2 text-[20px] font-bold text-[var(--text-primary)]">
                    {everyday.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                    {everyday.body}
                  </p>
                  <p className="mt-3 border-l-2 border-[var(--accent-gold)] pl-3 text-[14px] font-medium text-[var(--accent-gold-light)]">
                    {everyday.takeaway}
                  </p>
                </CornerFrame>
              )}
            </div>
          </section>

          <Divider className="my-12" />

          {/* 思想装置区（位于正文之后 — 项目书 §5.2 & §7 C 组） */}
          {installation && (
            <section
              data-testid="hero-installation-section"
              aria-labelledby="installation-heading"
              className="grid grid-cols-12 gap-8"
            >
              <div className="col-span-12">
                <CornerFrame
                  seaSurface={isSea}
                  className="relative overflow-hidden p-8 md:p-10"
                >
                  <AstrolabeRing
                    size={360}
                    opacity={0.14}
                    className="absolute -bottom-24 -right-20"
                  />

                  <div className="relative z-10 grid grid-cols-12 items-center gap-8">
                    <div className="col-span-12 space-y-4 lg:col-span-8">
                      <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
                        <span className="rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-2.5 py-0.5 text-[var(--accent-gold-light)]">
                          思想装置 · 桌面 3D 蓝图
                        </span>
                        <span className="text-[var(--text-muted)]">
                          可拆解交互装置将在 v3.0 阶段二（P3）上线
                        </span>
                      </div>

                      <h2
                        id="installation-heading"
                        className="font-serif-display text-[24px] font-bold text-[var(--text-primary)] md:text-[32px]"
                      >
                        {installation.title}
                      </h2>
                      <p className="text-[15px] text-[var(--accent-gold-light)]">
                        {installation.subtitle}
                      </p>
                      <p className="max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                        {installation.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {installation.concepts.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 px-2.5 py-1 text-[14px] text-[var(--text-secondary)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="col-span-12 flex flex-col items-start gap-3 lg:col-span-4 lg:items-end">
                      <button
                        type="button"
                        onClick={handleEnterGraph}
                        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-6 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
                      >
                        <Compass className="h-4 w-4" strokeWidth={1.5} />
                        <span>进入 2D 思想星图</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate('/lab')}
                        className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] px-5 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
                      >
                        <FlaskConical className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                        <span>前往思想实验</span>
                      </button>
                    </div>
                  </div>
                </CornerFrame>
              </div>
            </section>
          )}

          {/* Single Canonical Bottom Reading Path Progress Bar (Project Book §4.3 & §5.2 — appears exactly ONCE!) */}
          <section
            data-testid="ism-progress-single"
            aria-label="当前主义阅读路径进度"
            className="mt-12 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 text-[15px]">
              <div className="flex items-center gap-3">
                <span className="font-medium text-[var(--text-primary)]">
                  {ism.title} · 阅读路径进度
                </span>
                <span className="num font-medium text-[var(--accent-gold-light)]">
                  {litCount} / {ism.nodes.length}
                </span>
              </div>
              <div className="flex items-center gap-5 text-[14px]">
                <button
                  type="button"
                  onClick={handleEnterGraph}
                  className="cursor-pointer font-medium text-[var(--accent-gold-light)] hover:underline"
                >
                  打开全部 24 节点星图 →
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/quick/${ism.id}`)}
                  className="cursor-pointer text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  长图速览 →
                </button>
              </div>
            </div>
            <div className="mt-3.5 h-2 w-full overflow-hidden rounded-[var(--radius-tag)] bg-[var(--border-subtle)]">
              <div
                className="h-full bg-[var(--accent-gold)] transition-[width] duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
