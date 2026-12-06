import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { IsmData, KnowledgeNode, RelatedNodeSummary } from '@starlight/schema';
import { useToastStore } from '../ui';

interface StarCardModalProps {
  ism: IsmData;
  node: KnowledgeNode;
  related: RelatedNodeSummary[];
  catalogNum: string;
  onClose: () => void;
}

const CARD_W = 1080;
const CARD_H = 1440;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines) {
        const last = lines[lines.length - 1];
        lines[lines.length - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
        return lines;
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function StarCardModal({
  ism,
  node,
  related,
  catalogNum,
  onClose,
}: StarCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dataUrl, setDataUrl] = useState<string>('');
  const pushToast = useToastStore((s) => s.push);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const renderCard = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = CARD_W;
      canvas.height = CARD_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isSea = ism.world === 'sea';
      const accent = isSea ? '#D9A441' : '#D9A441';
      const accentSoft = isSea ? 'rgba(111, 214, 210, 0.45)' : 'rgba(242, 196, 109, 0.45)';
      const bgTop = isSea ? '#041723' : '#0c0f1e';
      const bgBottom = isSea ? '#020d14' : '#05070f';

      // Background vertical gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CARD_H);
      bgGrad.addColorStop(0, bgTop);
      bgGrad.addColorStop(1, bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CARD_W, CARD_H);

      // Subtle starfield / bubbles dust
      let seed = 0;
      for (let i = 0; i < node.id.length; i++) seed = (seed * 31 + node.id.charCodeAt(i)) >>> 0;
      const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

      for (let i = 0; i < 65; i++) {
        const x = rand() * CARD_W;
        const y = rand() * (CARD_H * 0.65);
        const r = 1 + rand() * 2.2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = isSea
          ? `rgba(111, 214, 210, ${0.08 + rand() * 0.22})`
          : `rgba(245, 240, 230, ${0.08 + rand() * 0.22})`;
        ctx.fill();
      }

      // Outer hairline frame
      ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.26)' : 'rgba(242, 196, 109, 0.26)';
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, CARD_W - 96, CARD_H - 96);

      // Local constellation diagram in upper third
      const cx = CARD_W / 2;
      const cy = 320;
      const neighborNodes = related.slice(0, 6);
      const count = Math.max(4, neighborNodes.length);
      const points = Array.from({ length: count }, (_, idx) => {
        const angle = (Math.PI * 2 * idx) / count - Math.PI / 3 + (rand() - 0.5) * 0.35;
        const dist = 145 + rand() * 90;
        return {
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist * 0.72,
          title: neighborNodes[idx]?.node.title ?? '',
        };
      });

      // Faint orbital circle
      ctx.beginPath();
      ctx.arc(cx, cy, 185, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.setLineDash([6, 10]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      // Edges from center node to neighbors
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 1.6;
      for (const p of points) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      // Neighbor stars
      for (const p of points) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#f3ead8';
        ctx.fill();

        if (p.title) {
          ctx.font = '400 22px "Noto Serif SC", "Songti SC", serif';
          ctx.fillStyle = 'rgba(236, 230, 216, 0.58)';
          ctx.textAlign = p.x >= cx ? 'left' : 'right';
          ctx.fillText(p.title, p.x + (p.x >= cx ? 16 : -16), p.y + 7);
        }
      }

      // Focal star glow + core
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 88);
      glow.addColorStop(0, isSea ? 'rgba(111, 214, 210, 0.55)' : 'rgba(242, 196, 109, 0.58)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Hairline divider
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.fillRect(108, 565, CARD_W - 216, 1.5);

      // Catalog mono label
      ctx.textAlign = 'left';
      ctx.font = '500 24px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.fillText(
        `${ism.enTitle.toUpperCase()}  ·  ${catalogNum}`,
        108,
        626,
      );

      // Node serif title
      ctx.font = '700 84px "Noto Serif SC", "Songti SC", serif';
      ctx.fillStyle = '#f5f0e6';
      const titleLines = wrapText(ctx, node.title, CARD_W - 216, 2);
      let cursorY = 730;
      for (const line of titleLines) {
        ctx.fillText(line, 108, cursorY);
        cursorY += 98;
      }

      if (node.enTitle) {
        ctx.font = '400 24px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = 'rgba(220, 214, 200, 0.52)';
        ctx.fillText(node.enTitle, 108, cursorY - 12);
        cursorY += 46;
      } else {
        cursorY += 16;
      }

      // Quote with left gold/sea hairline
      const quoteTop = Math.max(cursorY + 26, 865);
      ctx.font = 'italic 400 38px "Noto Serif SC", "Songti SC", serif';
      const quoteLines = wrapText(ctx, `“${node.quote.text}”`, CARD_W - 260, 4);
      const quoteBlockH = quoteLines.length * 58 + 50;

      ctx.fillStyle = accent;
      ctx.fillRect(108, quoteTop - 32, 4, quoteBlockH);

      ctx.fillStyle = 'rgba(245, 240, 230, 0.90)';
      quoteLines.forEach((line, i) => {
        ctx.fillText(line, 140, quoteTop + i * 58);
      });

      ctx.font = '400 24px "Noto Sans SC", sans-serif';
      ctx.fillStyle = 'rgba(220, 214, 200, 0.54)';
      ctx.fillText(`— ${node.quote.attribution}`, 140, quoteTop + quoteLines.length * 58 + 20);

      // Bottom footer & QR Code
      const footerY = CARD_H - 120;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.fillRect(108, footerY - 115, CARD_W - 216, 1.5);

      ctx.font = '600 36px "Noto Serif SC", "Songti SC", serif';
      ctx.fillStyle = accent;
      ctx.fillText('星空心灵', 108, footerY - 38);

      ctx.font = '400 22px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(220, 214, 200, 0.48)';
      ctx.fillText(
        isSea ? 'PSYCHOLOGY · SEA OBSERVATORY' : 'PHILOSOPHY · SKY OBSERVATORY',
        108,
        footerY + 6,
      );

      // Generate QR code pointing to live node URL
      const baseOrigin =
        typeof window !== 'undefined' && window.location.origin.startsWith('http')
          ? `${window.location.origin}${import.meta.env.BASE_URL}`
          : 'https://clei34866-art.github.io/starlight-mind/';
      const cleanBase = baseOrigin.endsWith('/') ? baseOrigin : `${baseOrigin}/`;
      const shareUrl = `${cleanBase}${ism.world}/${ism.id}/node/${node.slug}`;

      try {
        const qrDataUrl = await QRCode.toDataURL(shareUrl, {
          width: 156,
          margin: 1,
          color: { dark: '#ece6d8', light: '#00000000' },
        });
        if (!cancelled) {
          const qrImg = new Image();
          await new Promise<void>((resolve) => {
            qrImg.onload = () => resolve();
            qrImg.onerror = () => resolve();
            qrImg.src = qrDataUrl;
          });
          ctx.drawImage(qrImg, CARD_W - 108 - 148, footerY - 104, 148, 148);
        }
      } catch {
        // Ignore QR generation error
      }

      if (!cancelled) {
        setDataUrl(canvas.toDataURL('image/png'));
      }
    };

    void renderCard();
    return () => {
      cancelled = true;
    };
  }, [catalogNum, ism.enTitle, ism.id, ism.world, node, related]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `starlight-${node.slug}-card.png`;
    a.click();
    pushToast('星卡 PNG（1080×1440）已导出', 'success');
  };

  return (
    <div
      data-testid="starcard-modal"
      role="dialog"
      aria-modal="true"
      aria-label="星卡分享预览"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-lg"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-[420px] flex-col border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <div className="label-mono text-[var(--star)]">STAR CARD · 1080 × 1440</div>
            <div className="font-serif-display text-[17px] font-semibold text-[var(--text-primary)]">
              {node.title} · 星卡分享
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭星卡预览"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        <div className="flex flex-1 items-center justify-center overflow-hidden bg-black/40 p-2">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`${node.title} 星卡`}
              className="max-h-[62vh] w-auto object-contain shadow-2xl"
            />
          ) : (
            <div className="label-mono py-24 text-[var(--text-muted)]">RENDERING STAR CARD…</div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[14px] text-[var(--text-muted)]">
            3:4 竖版 · 适配小红书 / 朋友圈
          </span>
          <button
            type="button"
            data-testid="starcard-download-btn"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--star)] px-5 text-[14px] font-medium text-[var(--text-on-accent)] transition hover:brightness-105 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>导出 PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
