import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import type { IsmData, Manifest } from '@starlight/schema';
import { ambientAudio } from '../audio/ambientAudio';
import { TopHudBar } from '../components/TopHudBar';
import { WallpaperStage } from '../components/WallpaperStage';
import { dataProvider } from '../data/provider';
import { useUserStore } from '../store/useUserStore';

interface SkyHeroPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

export function SkyHeroPage({ manifest, onOpenSearch }: SkyHeroPageProps) {
  const { ismId = 'existentialism' } = useParams();
  const navigate = useNavigate();
  const [ism, setIsm] = useState<IsmData | null>(null);
  const [bursting, setBursting] = useState(false);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);

  useEffect(() => {
    ambientAudio.setContext('sky');
    let cancelled = false;
    setBursting(false);
    void dataProvider.getIsm(ismId).then((data) => {
      if (!cancelled) setIsm(data);
    });
    return () => {
      cancelled = true;
    };
  }, [ismId]);

  if (!ism) {
    return (
      <main className="grid h-screen w-screen place-items-center bg-[#05070e] text-[#b9c3d4]">
        正在加载星空世界…
      </main>
    );
  }

  const skyIsms = manifest?.isms.filter((m) => m.world === 'sky') ?? [];
  const otherIsms = skyIsms.filter((m) => m.id !== ism.id);
  const litCount = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
  const isRightAnchor = ism.visual.titleAnchor === 'right';

  const handleBurstEnter = () => {
    if (ism.status !== 'ready') return;
    setBursting(true);
    setTimeout(() => {
      navigate(`/sky/${ism.id}/graph`);
    }, 520);
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#05070e]">
      <WallpaperStage visual={ism.visual} />
      <TopHudBar mode="hero" activeWorld="sky" onOpenSearch={onOpenSearch} />

      {/* Peripheral Distant Stars (organic scattered margins, clear of pillars & top HUD) */}
      {otherIsms.map((other, idx) => {
        const coords =
          idx === 0
            ? { right: '27%', top: '16%' }
            : { left: '44%', top: '14%' };
        return (
          <button
            key={other.id}
            type="button"
            onClick={() => navigate(`/sky/${other.id}`)}
            style={coords}
            className="group absolute z-20 flex cursor-pointer items-center gap-2.5 rounded-full px-3 py-1.5 text-left opacity-78 transition duration-300 hover:scale-105 hover:bg-[#080c16]/68 hover:opacity-100 hover:backdrop-blur-md"
          >
            <span
              className={`relative block rounded-full transition ${
                other.status === 'ready'
                  ? 'h-2.5 w-2.5 bg-[#e4b363] shadow-[0_0_16px_rgba(228,179,99,0.9)]'
                  : 'h-2 w-2 bg-[#e1e8f5]/55 shadow-[0_0_10px_rgba(200,218,250,0.45)]'
              }`}
            >
              <span className="absolute -inset-1.5 rounded-full border border-white/15 transition group-hover:border-[#e4b363]/50" />
            </span>
            <span className="flex flex-col">
              <span className="font-serif-display text-[15px] tracking-[0.12em] text-[#e1e8f5]/65 group-hover:text-[#f5f2eb]">
                {other.title}
              </span>
              <span className="text-[10.5px] tracking-[0.08em] text-[#a4b2cc]/48">
                {other.enTitle} · {other.status === 'ready' ? '已开放' : '筹备中'}
              </span>
            </span>
          </button>
        );
      })}

      {/* Main Hero Block (anchored left to protect right-side Milky Way & silhouette) */}
      <section
        className={`absolute top-1/2 z-20 max-w-[630px] -translate-y-1/2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isRightAnchor ? 'right-[7vw] text-right' : 'left-[clamp(48px,6vw,112px)] text-left'
        } ${bursting ? 'scale-110 opacity-0 blur-sm' : 'scale-100 opacity-100'}`}
      >
        <div className="mb-4 inline-flex items-center gap-2.5 text-[12.5px] uppercase tracking-[0.22em] text-[#e4b363]">
          <span className="h-px w-6 bg-[#e4b363]/70" />
          <span>{ism.enTitle} · 哲学 / 星空世界</span>
        </div>

        <h1
          onClick={handleBurstEnter}
          className={`font-serif-display text-[clamp(56px,6.2vw,116px)] font-bold leading-[1.06] tracking-[0.08em] text-[#f6f3ec] drop-shadow-[0_8px_40px_rgba(0,0,0,0.65)] ${
            ism.status === 'ready' ? 'cursor-pointer transition hover:text-[#fff8e8]' : ''
          }`}
        >
          {ism.title}
        </h1>

        <p className="mt-5 max-w-[540px] text-[clamp(15px,1.15vw,19px)] font-light leading-[1.75] text-[#e8ecf5]/88">
          {ism.epigraph}
        </p>

        <div className="mt-9">
          {ism.status === 'ready' ? (
            <button
              type="button"
              data-testid="burst-graph-btn"
              onClick={handleBurstEnter}
              className="group inline-flex cursor-pointer items-center gap-4 rounded-full border border-[#e4b363]/45 bg-[#e4b363]/12 py-3 pl-4 pr-7 text-left shadow-[0_0_40px_rgba(228,179,99,0.14)] backdrop-blur-md transition duration-300 hover:scale-[1.02] hover:border-[#e4b363]/80 hover:bg-[#e4b363]/20"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full border border-[#f6dfb0]/60 bg-[#e4b363]/30 text-[#fae5b8] transition duration-300 group-hover:rotate-45">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-[15.5px] font-medium tracking-[0.08em] text-[#f8eed9]">
                  点击炸开神经网络
                </span>
                <span className="mt-0.5 block text-[12px] tracking-[0.04em] text-[#dcccae]/80">
                  {ism.nodes.length} 个真实文献与概念节点 · 约 {ism.estimatedMinutes ?? 25} 分钟探索 · 已点亮 {litCount}/{ism.nodes.length} ★
                </span>
              </span>
            </button>
          ) : (
            <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-white/14 bg-[#080c16]/70 px-5 py-3.5 backdrop-blur-md">
              <div>
                <div className="text-[14px] font-medium text-[#f5f2eb]">
                  {ism.title}图谱正在编撰与来源核验中（即将开放）
                </div>
                <div className="mt-0.5 text-[12px] text-[#b9c3d4]/75">{ism.summary}</div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sky/existentialism')}
                className="cursor-pointer rounded-full border border-[#e4b363]/45 bg-[#e4b363]/16 px-4 py-1.5 text-[12.5px] text-[#f6dfb2] transition hover:bg-[#e4b363]/25"
              >
                前往已开放：存在主义
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Whisper Caption */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex items-center justify-between px-[clamp(48px,6vw,112px)] text-[12px] tracking-[0.06em] text-[#b9c3d4]/58">
        <span>
          {ism.visual.video?.caption ?? `${ism.title} · 极简深空底`}（无音轨无缝循环）
        </span>
        <span className="hidden sm:inline">点击右上散落星辰可切换其他哲学主义</span>
      </div>
    </main>
  );
}
