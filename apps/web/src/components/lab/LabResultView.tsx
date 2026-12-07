import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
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
import { getEmblemUrl } from '../../utils/artPack';
import { AstrolabeRing, CornerFrame, Divider, Quote } from '../art';
import { DualWorldRadarSvg } from './DualWorldRadarSvg';

interface LabResultViewProps {
  result: SharedLabProfile;
  nodeLookup: Record<string, NodeLookupEntry>;
  compareProfile?: SharedLabProfile | null;
  isSharedPreview?: boolean;
  onRetake: () => void;
}

const ISM_DISPLAY: Record<string, { title: string; instTitle: string }> = {
  stoicism: { title: '斯多葛主义', instTitle: '斯多葛 · 控制二分天平' },
  existentialism: { title: '存在主义', instTitle: '《禁闭》的房间' },
  nihilism: { title: '虚无主义', instTitle: '虚无主义 · 熄灭的四角星' },
  behaviorism: { title: '行为主义', instTitle: '斯金纳箱与累积记录器' },
  'positive-psychology': { title: '积极心理学', instTitle: '积极心理学 · PERMA 生长之树' },
  psychoanalysis: { title: '精神分析', instTitle: '精神分析 · 冰山剖切' },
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
  const skyEmblem = getEmblemUrl(result.topSkyIsmId, 24);
  const seaEmblem = getEmblemUrl(result.topSeaIsmId, 24);

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6">
      {/* Poster-Style Result Card (§5.5: 结果页人格卡为海报式大标题，标明「仅供自我探索，非心理测评」) */}
      <CornerFrame testId="lab-result-card" className="relative overflow-hidden p-7 md:p-9">
        <AstrolabeRing size={380} opacity={0.14} className="absolute -right-24 -top-24" />

        <div className="relative z-10 grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left Poster Narrative Column */}
          <div className="flex flex-col justify-between space-y-5 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 text-[14px]">
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3 py-1 text-[var(--accent-gold-light)]">
                  {skyEmblem && <img src={skyEmblem} alt="" aria-hidden="true" className="h-4 w-4" />}
                  <span>星空主峰 · {skyMeta?.title}</span>
                </span>
                <span className="text-[var(--text-muted)]">×</span>
                <span className="inline-flex items-center gap-1.5 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--bg-sea-deep)]/80 px-3 py-1 text-[var(--accent-gold-light)]">
                  {seaEmblem && <img src={seaEmblem} alt="" aria-hidden="true" className="h-4 w-4" />}
                  <span>深海潜流 · {seaMeta?.title}</span>
                </span>
                {isSharedPreview && (
                  <span className="rounded-[var(--radius-tag)] border border-[var(--border-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
                    好友分享档案
                  </span>
                )}
              </div>

              <div>
                <h2
                  data-testid="lab-result-archetype"
                  className="font-serif-display text-[40px] font-bold leading-[1.12] tracking-[0.06em] text-[var(--text-ivory)] md:text-[52px]"
                >
                  {result.archetypeTitle}
                </h2>
                <p className="mt-2 text-[17px] font-medium text-[var(--accent-gold-light)]">
                  {result.archetypeTagline}
                </p>
              </div>

              <p className="max-w-[36em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
                {result.archetypePortrait}
              </p>

              <Quote
                text={result.tensionQuote.text}
                citation={result.tensionQuote.attribution}
              />
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                data-testid="lab-goto-universe-btn"
                onClick={() => navigate('/universe?profile=1')}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-6 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)] glow-cta-hover"
              >
                <Compass className="h-4 w-4" strokeWidth={1.75} />
                <span>在全景星海点亮坐标</span>
              </button>

              <button
                type="button"
                data-testid="lab-open-poster-btn"
                disabled={posterLoading}
                onClick={() => void handleOpenPoster()}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-4 text-[14px] font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-gold)] disabled:opacity-60"
              >
                <ImageIcon className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                <span>{posterLoading ? '生成海报中…' : '生成扫码海报'}</span>
              </button>

              <button
                type="button"
                data-testid="lab-copy-compare-btn"
                onClick={() => void handleCopyCompareLink()}
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-secondary)] transition hover:border-[var(--accent-gold-border)] hover:text-[var(--text-primary)]"
              >
                <Share2 className="h-4 w-4" strokeWidth={1.5} />
                <span>复制对比链接</span>
              </button>

              <button
                type="button"
                onClick={onRetake}
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 text-[14px] text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                <span>{isSharedPreview ? '我也要测一次' : '重测实验'}</span>
              </button>
            </div>
          </div>

          {/* Right Radar Column */}
          <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-6 lg:col-span-5">
            <div className="mb-2 text-[14px] font-medium text-[var(--accent-gold-light)]">
              六维双界共鸣图谱
            </div>
            <DualWorldRadarSvg
              scores={result.scores}
              primaryLabel={isSharedPreview ? `好友 · ${result.archetypeTitle}` : '我的坐标'}
              compareScores={compareProfile?.scores}
              compareLabel={compareProfile ? `对比 · ${compareProfile.archetypeTitle}` : undefined}
            />
            <p
              data-testid="lab-disclaimer"
              className="mt-3 rounded-[var(--radius-tag)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-center text-[14px] text-[var(--text-muted)]"
            >
              仅供自我探索，非心理测评
            </p>
          </div>
        </div>
      </CornerFrame>

      <Divider />

      {/* Direct Resonant 3D Thought Installations CTA */}
      <section
        data-testid="lab-result-3d-recs"
        className="rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-6 backdrop-blur-md"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[17px] font-medium text-[var(--text-primary)]">
            <Box className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>走进与你最共鸣的 2 座 3D 思想装置</span>
          </div>
          <span className="text-[14px] text-[var(--text-muted)]">由双界得分最高主义直连 3D 交互空间</span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            { tag: '星空共鸣推荐', ismId: result.topSkyIsmId, meta: skyMeta, emblem: skyEmblem },
            { tag: '深海共鸣推荐', ismId: result.topSeaIsmId, meta: seaMeta, emblem: seaEmblem },
          ].map((rec) => (
            <button
              key={rec.ismId}
              type="button"
              data-testid={`lab-result-3d-rec-${rec.ismId}`}
              onClick={() => navigate(`/lab?mode=installations&inst=${rec.ismId}`)}
              className="group flex cursor-pointer items-center justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 text-left transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                {rec.emblem && (
                  <img
                    src={rec.emblem}
                    alt=""
                    aria-hidden="true"
                    className="h-9 w-9 shrink-0 rounded-[var(--radius-tag)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel)] p-1.5"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-[14px] text-[var(--accent-gold-light)]">{rec.tag}</div>
                  <div className="font-serif-display mt-0.5 truncate text-[18px] font-bold text-[var(--text-primary)]">
                    {rec.meta?.instTitle ?? rec.meta?.title ?? rec.ismId}
                  </div>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-medium text-[var(--accent-gold-light)]">
                <span>进入 3D</span>
                <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Connected 5-Step Personal Reading Trail */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 backdrop-blur-md">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[17px] font-medium text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-gold)]" strokeWidth={1.5} />
            <span>为你连结的 5 步专属思想路径</span>
          </div>
          <span className="text-[14px] text-[var(--text-muted)]">点击任意站直达对应知识节点</span>
        </div>

        <div className="flex flex-col items-stretch gap-2.5 lg:flex-row lg:items-center">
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
                  className="flex h-full w-full flex-1 cursor-pointer flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 text-left transition hover:border-[var(--accent-gold)] hover:bg-[var(--gold-veil)]"
                >
                  <div>
                    <div className="num text-[14px] text-[var(--accent-gold-light)]">
                      第 0{idx + 1} 站
                    </div>
                    <div className="font-serif-display mt-1 text-[17px] font-bold text-[var(--text-primary)]">
                      {meta ? meta.title : nid}
                    </div>
                  </div>
                  <div className="mt-2 text-[14px] text-[var(--text-muted)]">
                    {meta ? meta.ismTitle : ''}
                  </div>
                </button>
                {idx < 4 && (
                  <ChevronRight className="hidden h-4 w-4 shrink-0 text-[var(--text-muted)] lg:block" />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Poster Preview & PNG Download Modal */}
      {posterUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-md md:p-6">
          <div className="flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--accent-gold-border)] bg-[var(--bg-panel-solid)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div className="text-[15px] font-medium text-[var(--text-primary)]">
                个人精神坐标海报（1080 × 1520）
              </div>
              <button
                type="button"
                aria-label="关闭海报预览"
                onClick={() => setPosterUrl(null)}
                className="grid h-9 w-9 cursor-pointer place-items-center rounded-[var(--radius-control)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="thin-scroll flex-1 overflow-y-auto bg-[var(--bg-sky-obsidian)] p-4 text-center">
              <img
                data-testid="lab-poster-img"
                src={posterUrl}
                alt="个人双界思想坐标海报"
                className="mx-auto max-h-[62vh] w-auto rounded-[var(--radius-control)] border border-[var(--border-subtle)] shadow-xl"
              />
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setPosterUrl(null)}
                className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] px-4 py-2 text-[14px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                关闭
              </button>
              <button
                type="button"
                data-testid="lab-download-poster-btn"
                onClick={() => void handleDownloadPoster()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-5 py-2 text-[14px] font-semibold text-[var(--text-on-accent)] hover:bg-[var(--accent-gold-light)]"
              >
                <Download className="h-4 w-4" strokeWidth={1.75} />
                <span>下载高清 PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
