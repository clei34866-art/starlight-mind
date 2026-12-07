import QRCode from 'qrcode';
import type { WorldId } from '@starlight/schema';
import type { SharedLabProfile } from './urlCodec';

export interface NodeLookupEntry {
  title: string;
  ismTitle: string;
  world: WorldId;
  ismId?: string;
  slug?: string;
}

const ISM_SHORT_NAMES: Record<string, string> = {
  stoicism: '斯多葛主义',
  existentialism: '存在主义',
  nihilism: '虚无主义',
  'positive-psychology': '积极心理学',
  psychoanalysis: '精神分析',
  behaviorism: '行为主义',
};

const RADAR_AXES: Array<{ key: string; label: string; world: WorldId; angleDeg: number }> = [
  { key: 'existentialism', label: '存在主义', world: 'sky', angleDeg: -90 },
  { key: 'nihilism', label: '虚无主义', world: 'sky', angleDeg: -30 },
  { key: 'positive-psychology', label: '积极心理', world: 'sea', angleDeg: 30 },
  { key: 'psychoanalysis', label: '精神分析', world: 'sea', angleDeg: 90 },
  { key: 'behaviorism', label: '行为主义', world: 'sea', angleDeg: 150 },
  { key: 'stoicism', label: '斯多葛', world: 'sky', angleDeg: 210 },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function renderCoordinatePoster(
  result: SharedLabProfile,
  nodeLookup: Record<string, NodeLookupEntry>,
  shareUrl?: string,
): Promise<string> {
  const W = 1080;
  const H = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Split Sky (#070B1A -> #0A0F24) -> Sea (#04141C -> #030F15) Backdrop (DESIGN.md v1.5.1)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#070B1A');
  bg.addColorStop(0.44, '#0A0F24');
  bg.addColorStop(0.56, '#04141C');
  bg.addColorStop(1, '#030F15');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle top antique-gold nebula & bottom deep-sea atmospheric glow
  const topGlow = ctx.createRadialGradient(W * 0.5, 220, 20, W * 0.5, 240, 440);
  topGlow.addColorStop(0, 'rgba(217, 164, 65, 0.14)');
  topGlow.addColorStop(1, 'rgba(217, 164, 65, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H * 0.55);

  const botGlow = ctx.createRadialGradient(W * 0.5, 1180, 20, W * 0.5, 1180, 520);
  botGlow.addColorStop(0, 'rgba(11, 61, 68, 0.28)');
  botGlow.addColorStop(1, 'rgba(11, 61, 68, 0)');
  ctx.fillStyle = botGlow;
  ctx.fillRect(0, H * 0.45, W, H * 0.55);

  // Deterministic star dust & deep sea particles
  let seed = 918273;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 160; i++) {
    const px = rand() * W;
    const py = rand() * (H * 0.48);
    ctx.beginPath();
    ctx.arc(px, py, 0.6 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.72 ? 'rgba(217, 164, 65, 0.55)' : 'rgba(245, 241, 230, 0.42)';
    ctx.fill();
  }
  for (let i = 0; i < 65; i++) {
    const px = rand() * W;
    const py = H * 0.52 + rand() * (H * 0.46);
    ctx.beginPath();
    ctx.arc(px, py, 1 + rand() * 2, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.65 ? 'rgba(232, 196, 122, 0.36)' : 'rgba(245, 241, 230, 0.22)';
    ctx.fill();
  }

  // Border frame
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header Badge
  ctx.fillStyle = '#E8C47A';
  ctx.font = '600 22px "Source Han Sans SC", "Noto Sans SC", "Microsoft YaHei UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT MIND · 个人精神坐标海报', W / 2, 102);

  // Archetype Title
  ctx.fillStyle = '#F5F1E6';
  ctx.font = '700 68px "Source Han Serif SC", "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(result.archetypeTitle, W / 2, 192);

  ctx.fillStyle = 'rgba(245, 241, 230, 0.72)';
  ctx.font = '400 22px "JetBrains Mono", monospace';
  ctx.fillText(result.archetypeEnTitle.toUpperCase(), W / 2, 236);

  // Sky x Sea Coordinate Pills
  const skyName = ISM_SHORT_NAMES[result.topSkyIsmId] ?? result.topSkyIsmId;
  const seaName = ISM_SHORT_NAMES[result.topSeaIsmId] ?? result.topSeaIsmId;
  ctx.fillStyle = '#F2DCA8';
  ctx.font = '600 24px "Source Han Sans SC", "Noto Sans SC", sans-serif';
  ctx.fillText(`哲学星空主峰：${skyName}    ×    心理深海潜流：${seaName}`, W / 2, 294);

  // Horizon hairline behind radar center
  const radarCx = W / 2;
  const radarCy = 592;
  const radarR = 190;

  const horizonGrad = ctx.createLinearGradient(80, radarCy, W - 80, radarCy);
  horizonGrad.addColorStop(0, 'rgba(217, 164, 65, 0)');
  horizonGrad.addColorStop(0.5, 'rgba(242, 220, 168, 0.42)');
  horizonGrad.addColorStop(1, 'rgba(217, 164, 65, 0)');
  ctx.strokeStyle = horizonGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, radarCy);
  ctx.lineTo(W - 80, radarCy);
  ctx.stroke();

  // Radar Rings & Spokes
  for (const ringFrac of [0.33, 0.66, 1.0]) {
    ctx.beginPath();
    RADAR_AXES.forEach((ax, idx) => {
      const a = (ax.angleDeg * Math.PI) / 180;
      const x = radarCx + Math.cos(a) * radarR * ringFrac;
      const y = radarCy + Math.sin(a) * radarR * ringFrac;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = ringFrac === 1 ? 'rgba(217, 164, 65, 0.28)' : 'rgba(217, 164, 65, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  for (const ax of RADAR_AXES) {
    const a = (ax.angleDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(radarCx, radarCy);
    ctx.lineTo(radarCx + Math.cos(a) * radarR, radarCy + Math.sin(a) * radarR);
    ctx.strokeStyle =
      ax.world === 'sky' ? 'rgba(217, 164, 65, 0.30)' : 'rgba(232, 196, 122, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Filled Dual-World Polygon
  const pts = RADAR_AXES.map((ax) => {
    const score = result.scores[ax.key] ?? 50;
    const r = (score / 100) * radarR;
    const a = (ax.angleDeg * Math.PI) / 180;
    return {
      x: radarCx + Math.cos(a) * r,
      y: radarCy + Math.sin(a) * r,
      labelX: radarCx + Math.cos(a) * (radarR + 48),
      labelY: radarCy + Math.sin(a) * (radarR + 42),
      ax,
      score,
    };
  });

  const polyGrad = ctx.createLinearGradient(0, radarCy - radarR, 0, radarCy + radarR);
  polyGrad.addColorStop(0, 'rgba(217, 164, 65, 0.40)');
  polyGrad.addColorStop(0.5, 'rgba(245, 241, 230, 0.18)');
  polyGrad.addColorStop(1, 'rgba(232, 196, 122, 0.36)');

  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = polyGrad;
  ctx.fill();
  ctx.strokeStyle = '#F2DCA8';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Vertices & Axis Labels
  for (const p of pts) {
    const col = p.ax.world === 'sky' ? '#D9A441' : '#E8C47A';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#F5F1E6';
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.font = '600 22px "Source Han Sans SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p.ax.label} · ${p.score}`, p.labelX, p.labelY);
  }
  ctx.textBaseline = 'alphabetic';

  // Tension Quote Card
  ctx.fillStyle = 'rgba(217, 164, 65, 0.05)';
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.20)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(84, 868, W - 168, 166, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F5F1E6';
  ctx.font = '600 26px "Source Han Serif SC", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  const quoteLines = wrapText(ctx, result.tensionQuote.text, W - 240);
  quoteLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, W / 2, 926 + idx * 42);
  });

  ctx.fillStyle = 'rgba(245, 241, 230, 0.72)';
  ctx.font = '400 20px "Source Han Sans SC", "Noto Sans SC", sans-serif';
  ctx.fillText(`—— ${result.tensionQuote.attribution}`, W / 2, 1008);

  // Recommended 5-Star Path Box (Left Footer Area)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2DCA8';
  ctx.font = '600 22px "Source Han Sans SC", "Noto Sans SC", sans-serif';
  ctx.fillText('为你点亮的 5 步延展阅读坐标', 84, 1094);

  result.recommendedNodeIds.slice(0, 5).forEach((nodeId, idx) => {
    const meta = nodeLookup[nodeId];
    const rowY = 1144 + idx * 44;
    const isSky = meta ? meta.world === 'sky' : idx < 2;
    ctx.fillStyle = isSky ? '#D9A441' : '#E8C47A';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`0${idx + 1}`, 84, rowY);

    ctx.fillStyle = '#F5F1E6';
    ctx.font = '600 22px "Source Han Sans SC", "Noto Sans SC", sans-serif';
    ctx.fillText(meta ? meta.title : nodeId, 134, rowY);

    ctx.fillStyle = 'rgba(245, 241, 230, 0.72)';
    ctx.font = '400 18px "Source Han Sans SC", "Noto Sans SC", sans-serif';
    ctx.fillText(meta ? meta.ismTitle : '', 520, rowY);
  });

  // Scannable QR Code Card (Bottom Right)
  if (shareUrl) {
    try {
      const qrDataUrl = await QRCode.toDataURL(shareUrl, {
        width: 180,
        margin: 1,
        color: { dark: '#070B1A', light: '#F5F1E6' },
      });
      const qrImg = await loadImage(qrDataUrl);
      if (qrImg) {
        ctx.fillStyle = '#F5F1E6';
        ctx.beginPath();
        ctx.roundRect(W - 268, 1110, 184, 212, 16);
        ctx.fill();

        ctx.drawImage(qrImg, W - 256, 1122, 160, 160);
        ctx.fillStyle = '#070B1A';
        ctx.textAlign = 'center';
        ctx.font = '600 16px "Source Han Sans SC", "Noto Sans SC", sans-serif';
        ctx.fillText('扫码对比或查看星图', W - 176, 1308);
      }
    } catch {
      // ignore QR encode error gracefully
    }
  }

  // Disclaimer Footer (No technical debug vector string)
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(245, 241, 230, 0.68)';
  ctx.font = '400 19px "Source Han Sans SC", "Noto Sans SC", sans-serif';
  ctx.fillText(
    '仅供自我探索与哲学心理学思辨参考 · 非专业心理测评  ·  STARLIGHT MIND',
    W / 2,
    1448,
  );

  return canvas.toDataURL('image/png');
}
