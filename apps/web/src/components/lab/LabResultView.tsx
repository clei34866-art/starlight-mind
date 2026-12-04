import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  Compass,
  Download,
  Image as ImageIcon,
  RotateCcw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { renderCoordinatePoster, type NodeLookupEntry } from '../../lab/posterRenderer';
import { buildLabShareUrl, type SharedLabProfile } from '../../lab/urlCodec';
import { useToastStore } from '../../ui';
import { DualWorldRadarSvg } from './DualWorldRadarSvg';

interface LabResultViewProps {
  result: SharedLabProfile;
  nodeLookup: Record<string, NodeLookupEntry>;
  compareProfile?: SharedLabProfile | null;
  isSharedPreview?: boolean;
  onRetake: () => void;
}

const ISM_DISPLAY: Record<string, { title: string }> = {
  stoicism: { title: '斯多葛主义' },
  existentialism: { title: '存在主义' },
  nihilism: { title: '虚无主义' },
  behaviorism: { title: '行为主义' },
  'positive-psychology': { title: '积极心理学' },
  psychoanalysis: { title: '精神分析' },
};

export function LabResultView({
  result,
  nodeLookup,
  compareProfile = null,
  isSharedPreview = false,
  onRetake,
}: LabResultViewProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [posterLoading, setPosterLoading] = useState(false);

  const shareResultUrl = buildLabShareUrl(result, 'r');
  const shareCompareUrl = buildLabShareUrl(result, 'compare');

  const handleOpenPoster = async () => {
    setPosterLoading(true);
    try {
      const dataUrl = await renderCoordinatePoster(result, nodeLookup, shareResultUrl);
      if (dataUrl) setPosterUrl(dataUrl);
    } finally {
      setPosterLoading(false);
    }
  };

  const handleDownloadPoster = async () => {
    const url = posterUrl || (await renderCoordinatePoster(result, nodeLookup, shareResultUrl));
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `starlight-coordinate-${result.archetypeId}.png`;
    a.click();
    pushToast('海报 PNG 已开始下载', 'success');
  };

  const handleCopyCompareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareCompareUrl);
      pushToast('好友对比链接已复制，分享给朋友即可在雷达图上叠加比对', 'success');
    } catch {
      pushToast('请从地址栏手动复制链接分享', 'warning');
    }
  };

  const skyMeta = ISM_DISPLAY[result.topSkyIsmId];
  const seaMeta = ISM_DISPLAY[result.topSeaIsmId];

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-5">
      {/* Main Result Card */}
      <section className="rounded-3xl border border-white/14 bg-[#070c17]/88 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.68)] backdrop-blur-2xl">
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
          {/* Left Narrative Column */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#e4b363]/45 bg-[#e4b363]/14 px-3 py-1 text-[13px] text-[#f6dfb2]">
                  星空主峰 · {skyMeta?.title}
                </span>
                <span className="text-[13px] text-[#7c89a0]">×</span>
                <span className="rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/14 px-3 py-1 text-[13px] text-[#bff6fa]">
                  深海潜流 · {seaMeta?.title}
                </span>
                {isSharedPreview && (
                  <span className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[13px] text-[#dce3ef]">
                    来自好友分享档案
                  </span>
                )}
              </div>

              <div>
                <div className="font-mono text-[12px] uppercase tracking-[0.14em] text-[#7c89a0]">
                  {result.archetypeEnTitle}
                </div>
                <h1
                  data-testid="lab-result-archetype"
                  className="font-serif-display mt-1 text-[36px] font-bold leading-tight text-[#f6f3ec] md:text-[42px]"
                >
                  {result.archetypeTitle}
                </h1>
                <p className="mt-1.5 text-[15px] font-medium text-[#e4b363]">
                  {result.archetypeTagline}
                </p>
              </div>

              <p className="text-[15px] leading-[1.7] text-[#dce3ef]">{result.archetypePortrait}</p>

              <blockquote className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5">
                <p className="font-serif-display text-[15px] leading-relaxed text-[#f5f2eb]">
                  {result.tensionQuote.text}
                </p>
                <footer className="mt-1.5 text-[13px] text-[#98a6bd]">
                  —— {result.tensionQuote.attribution}
                </footer>
              </blockquote>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="lab-goto-universe-btn"
                onClick={() => navigate('/universe?profile=1')}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#e4b363]/65 bg-gradient-to-r from-[#e4b363]/25 to-[#5ce1e6]/25 px-5 py-2.5 text-[14px] font-semibold text-[#f6f3ec] transition hover:scale-[1.02]"
              >
                <Compass className="h-4 w-4 text-[#e4b363]" />
                <span>在 3D 星海中点亮坐标</span>
              </button>

              <button
                type="button"
                data-testid="lab-open-poster-btn"
                disabled={posterLoading}
                onClick={() => void handleOpenPoster()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#5ce1e6]/45 bg-[#5ce1e6]/14 px-4 py-2.5 text-[13px] font-medium text-[#bff6fa] transition hover:bg-[#5ce1e6]/24 disabled:opacity-60"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>{posterLoading ? '生成海报中…' : '生成扫码海报'}</span>
              </button>

              <button
                type="button"
                data-testid="lab-copy-compare-btn"
                onClick={() => void handleCopyCompareLink()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/6 px-4 py-2.5 text-[13px] text-[#dce3ef] transition hover:bg-white/12"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>复制好友对比链接</span>
              </button>

              <button
                type="button"
                onClick={onRetake}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3.5 py-2.5 text-[13px] text-[#b9c3d4] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isSharedPreview ? '我也要测一次' : '重测实验'}</span>
              </button>
            </div>
          </div>

          {/* Right Radar Column (Equal height, zero debug labels) */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#040812]/80 p-5 lg:col-span-5">
            <div className="mb-2 text-[13px] font-medium text-[#b9c3d4]">
              六维双界共鸣图谱
            </div>
            <DualWorldRadarSvg
              scores={result.scores}
              primaryLabel={isSharedPreview ? `好友 · ${result.archetypeTitle}` : '我的坐标'}
              compareScores={compareProfile?.scores}
              compareLabel={compareProfile ? `对比 · ${compareProfile.archetypeTitle}` : undefined}
            />
            <p className="mt-2 text-center text-[13px] text-[#7c89a0]">
              仅供自我探索与哲学思辨启发 · 非专业心理测评
            </p>
          </div>
        </div>
      </section>

      {/* Connected 5-Step Personal Reading Trail */}
      <section className="rounded-3xl border border-white/12 bg-[#070c17]/84 p-5 backdrop-blur-xl">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[15px] font-medium text-[#f5f2eb]">
            <Sparkles className="h-4 w-4 text-[#e4b363]" />
            <span>为你连结的 5 步专属思想路径</span>
          </div>
          <span className="text-[13px] text-[#98a6bd]">点击任意站直达对应知识节点</span>
        </div>

        <div className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
          {result.recommendedNodeIds.slice(0, 5).map((nid, idx) => {
            const meta = nodeLookup[nid];
            const isSky = meta ? meta.world === 'sky' : idx < 2;
            const slug = meta?.slug ?? nid.split(':').pop() ?? '';
            const ismId = meta?.ismId ?? nid.split(':')[0] ?? 'existentialism';
            const world = meta?.world ?? (isSky ? 'sky' : 'sea');
            return (
              <div key={nid} className="flex flex-1 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/${world}/${ismId}/node/${slug}`)}
                  className={`flex h-full w-full flex-1 cursor-pointer flex-col justify-between rounded-2xl border p-3.5 text-left transition hover:scale-[1.02] ${
                    isSky
                      ? 'border-[#e4b363]/35 bg-[#e4b363]/10 hover:border-[#e4b363]/70'
                      : 'border-[#5ce1e6]/35 bg-[#5ce1e6]/10 hover:border-[#5ce1e6]/70'
                  }`}
                >
                  <div>
                    <div className="font-mono text-[12px] text-[#b9c3d4]">STEP 0{idx + 1}</div>
                    <div className="font-serif-display mt-1 text-[16px] font-bold text-[#f5f2eb]">
                      {meta ? meta.title : nid}
                    </div>
                  </div>
                  <div
                    className={`mt-2 text-[13px] ${
                      isSky ? 'text-[#f6dfb2]' : 'text-[#bff6fa]'
                    }`}
                  >
                    {meta ? meta.ismTitle : ''}
                  </div>
                </button>
                {idx < 4 && (
                  <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#7c89a0] lg:block" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Poster Preview & PNG Download Modal */}
      {posterUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-md md:p-6">
          <div className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-3xl border border-white/18 bg-[#090e1a] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div className="text-[14px] font-medium text-[#f5f2eb]">
                个人精神坐标海报（含分享二维码 · 1080 × 1520）
              </div>
              <button
                type="button"
                aria-label="关闭海报预览"
                onClick={() => setPosterUrl(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-white/12 bg-white/5 text-[#b9c3d4] hover:text-white"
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
                className="cursor-pointer rounded-full border border-white/12 px-4 py-1.5 text-[13px] text-[#b9c3d4] hover:text-white"
              >
                关闭
              </button>
              <button
                type="button"
                data-testid="lab-download-poster-btn"
                onClick={() => void handleDownloadPoster()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#e4b363]/60 bg-[#e4b363]/20 px-4 py-1.5 text-[13px] font-medium text-[#f6dfb2] hover:bg-[#e4b363]/30"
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
