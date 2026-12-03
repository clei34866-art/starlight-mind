import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  Download,
  ExternalLink,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { renderCoordinatePoster, type NodeLookupEntry } from '../../lab/posterRenderer';
import type { LabResult } from '../../store/useUserStore';
import { DualWorldRadarSvg } from './DualWorldRadarSvg';

interface LabResultViewProps {
  result: LabResult;
  nodeLookup: Record<string, NodeLookupEntry>;
  onRetake: () => void;
}

const ISM_DISPLAY: Record<string, { title: string; worldLabel: string }> = {
  stoicism: { title: '斯多葛主义', worldLabel: '星空 · 古典秩序' },
  existentialism: { title: '存在主义', worldLabel: '星空 · 自由选择' },
  nihilism: { title: '虚无主义', worldLabel: '星空 · 重估清明' },
  behaviorism: { title: '行为主义', worldLabel: '浅滩 0–50m · 习惯反馈' },
  'positive-psychology': { title: '积极心理学', worldLabel: '阳光层 50–200m · 心流筑塔' },
  psychoanalysis: { title: '精神分析', worldLabel: '深海 1000m+ · 潜意识暗流' },
};

export function LabResultView({ result, nodeLookup, onRetake }: LabResultViewProps) {
  const navigate = useNavigate();
  const [posterUrl, setPosterUrl] = useState<string | null>(null);

  const handleOpenPoster = () => {
    const dataUrl = renderCoordinatePoster(result, nodeLookup);
    if (dataUrl) setPosterUrl(dataUrl);
  };

  const handleDownloadPoster = () => {
    const url = posterUrl || renderCoordinatePoster(result, nodeLookup);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `starlight-coordinate-${result.archetypeId}.png`;
    a.click();
  };

  const skyMeta = ISM_DISPLAY[result.topSkyIsmId];
  const seaMeta = ISM_DISPLAY[result.topSeaIsmId];

  return (
    <div className="mx-auto w-full max-w-[980px] space-y-5">
      {/* Main Result Card */}
      <section className="rounded-3xl border border-white/14 bg-[#070c17]/88 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.68)] backdrop-blur-2xl">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Left Narrative Column */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#e4b363]/45 bg-[#e4b363]/14 px-3 py-0.5 text-[11px] text-[#f6dfb2]">
                ↑ {skyMeta?.title}
              </span>
              <span className="text-xs text-[#7c89a0]">×</span>
              <span className="rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/14 px-3 py-0.5 text-[11px] text-[#bff6fa]">
                ↓ {seaMeta?.title}
              </span>
            </div>

            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#7c89a0]">
                {result.archetypeEnTitle}
              </div>
              <h1
                data-testid="lab-result-archetype"
                className="font-serif-display mt-1 text-[38px] font-bold leading-tight text-[#f6f3ec]"
              >
                {result.archetypeTitle}
              </h1>
              <p className="mt-1 text-[14px] font-medium text-[#e4b363]">{result.archetypeTagline}</p>
            </div>

            <p className="text-[13.5px] leading-relaxed text-[#dce3ef]">{result.archetypePortrait}</p>

            <blockquote className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
              <p className="font-serif-display text-[14px] text-[#f5f2eb]">{result.tensionQuote.text}</p>
              <footer className="mt-1 text-[11px] text-[#7c89a0]">
                —— {result.tensionQuote.attribution}
              </footer>
            </blockquote>

            {/* Primary Synergy CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="lab-goto-universe-btn"
                onClick={() => navigate('/universe?profile=1')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#e4b363]/65 bg-gradient-to-r from-[#e4b363]/25 to-[#5ce1e6]/25 px-5 py-2.5 text-[13px] font-semibold text-[#f6f3ec] shadow-[0_0_28px_rgba(228,179,99,0.2)] transition hover:scale-[1.02]"
              >
                <Compass className="h-4 w-4 text-[#e4b363]" />
                <span>在 3D 星海中点亮我的坐标</span>
              </button>

              <button
                type="button"
                data-testid="lab-open-poster-btn"
                onClick={handleOpenPoster}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/14 px-4 py-2.5 text-[12.5px] font-medium text-[#bff6fa] transition hover:bg-[#5ce1e6]/24"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>生成坐标分享海报</span>
              </button>

              <button
                type="button"
                onClick={onRetake}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3.5 py-2.5 text-[12px] text-[#b9c3d4] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重测实验</span>
              </button>
            </div>
          </div>

          {/* Right Radar Column */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#040812]/80 p-4 lg:col-span-5">
            <div className="mb-1 text-[11px] tracking-[0.14em] text-[#7c89a0]">
              六维双界共鸣图谱（上天穹 · 下深海）
            </div>
            <DualWorldRadarSvg scores={result.scores} />
            <div className="mt-1 font-mono text-[11px] text-[#7c89a0]">
              3D VECTOR ({result.position3D.join(', ')})
            </div>
          </div>
        </div>
      </section>

      {/* Recommended 5-Node Personal Constellation Path */}
      <section className="rounded-3xl border border-white/12 bg-[#070c17]/82 p-5 backdrop-blur-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[13.5px] font-medium text-[#f5f2eb]">
            <Sparkles className="h-4 w-4 text-[#e4b363]" />
            <span>为你生成的 5 步专属思想导览路径</span>
          </div>
          <span className="text-[11px] text-[#7c89a0]">点击任意卡片直接飞入 3D 节点详情</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {result.recommendedNodeIds.map((nid, idx) => {
            const meta = nodeLookup[nid];
            const isSky = meta ? meta.world === 'sky' : idx < 2;
            return (
              <button
                key={nid}
                type="button"
                onClick={() => navigate(`/universe?node=${encodeURIComponent(nid)}`)}
                className={`flex cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition hover:scale-[1.02] ${
                  isSky
                    ? 'border-[#e4b363]/30 bg-[#e4b363]/10 hover:border-[#e4b363]/65'
                    : 'border-[#5ce1e6]/30 bg-[#5ce1e6]/10 hover:border-[#5ce1e6]/65'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-[10.5px] text-[#b9c3d4]">
                    <span className="font-mono">STEP 0{idx + 1}</span>
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </div>
                  <div className="font-serif-display mt-1.5 text-[15px] font-bold text-[#f5f2eb]">
                    {meta ? meta.title : nid}
                  </div>
                </div>
                <div
                  className={`mt-2 text-[11px] ${
                    isSky ? 'text-[#f6dfb2]/85' : 'text-[#bff6fa]/85'
                  }`}
                >
                  {meta ? meta.ismTitle : ''}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Poster Preview & PNG Download Modal */}
      {posterUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-6 backdrop-blur-md">
          <div className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-3xl border border-white/18 bg-[#090e1a] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="text-[13.5px] font-medium text-[#f5f2eb]">
                双界坐标高清海报预览（1080 × 1520 PNG）
              </div>
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/12 bg-white/5 text-[#b9c3d4] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="thin-scroll flex-1 overflow-y-auto bg-[#040812] p-4 text-center">
              <img
                data-testid="lab-poster-img"
                src={posterUrl}
                alt="个人双界思想坐标海报"
                className="mx-auto max-h-[62vh] w-auto rounded-xl border border-white/10 shadow-xl"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 border-t border-white/10 px-5 py-3">
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="cursor-pointer rounded-full border border-white/12 px-4 py-1.5 text-[12px] text-[#b9c3d4] hover:text-white"
              >
                关闭
              </button>
              <button
                type="button"
                data-testid="lab-download-poster-btn"
                onClick={handleDownloadPoster}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#e4b363]/60 bg-[#e4b363]/20 px-4 py-1.5 text-[12.5px] font-medium text-[#f6dfb2] hover:bg-[#e4b363]/30"
              >
                <Download className="h-3.5 w-3.5" />
                <span>下载高清 PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
