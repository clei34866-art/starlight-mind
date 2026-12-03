import type { WorldId } from '@starlight/schema';
import type { LabResult } from '../store/useUserStore';

export interface NodeLookupEntry {
  title: string;
  ismTitle: string;
  world: WorldId;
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

export function renderCoordinatePoster(
  result: LabResult,
  nodeLookup: Record<string, NodeLookupEntry>,
): string {
  const W = 1080;
  const H = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Split Midnight Sky -> Horizon -> Bioluminescent Deep Sea Backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#03060f');
  bg.addColorStop(0.42, '#081227');
  bg.addColorStop(0.51, '#0b2238');
  bg.addColorStop(1, '#020710');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle top amber nebula & bottom cyan glow
  const topGlow = ctx.createRadialGradient(W * 0.5, 220, 20, W * 0.5, 240, 440);
  topGlow.addColorStop(0, 'rgba(228, 179, 99, 0.16)');
  topGlow.addColorStop(1, 'rgba(228, 179, 99, 0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, W, H * 0.55);

  const botGlow = ctx.createRadialGradient(W * 0.5, 1180, 20, W * 0.5, 1180, 520);
  botGlow.addColorStop(0, 'rgba(92, 225, 230, 0.14)');
  botGlow.addColorStop(1, 'rgba(92, 225, 230, 0)');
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
    ctx.fillStyle = rand() > 0.72 ? 'rgba(228,179,99,0.55)' : 'rgba(225,236,255,0.45)';
    ctx.fill();
  }
  for (let i = 0; i < 65; i++) {
    const px = rand() * W;
    const py = H * 0.52 + rand() * (H * 0.46);
    ctx.beginPath();
    ctx.arc(px, py, 1 + rand() * 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(92,225,230,0.34)';
    ctx.fill();
  }

  // Border frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Header Badge
  ctx.fillStyle = 'rgba(228, 179, 99, 0.88)';
  ctx.font = '600 20px "Noto Sans SC", "Microsoft YaHei UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STARLIGHT MIND · 个人双界思想坐标图', W / 2, 102);

  // Archetype Title
  ctx.fillStyle = '#f6f3ec';
  ctx.font = '700 68px "Noto Serif SC", "Songti SC", serif';
  ctx.fillText(result.archetypeTitle, W / 2, 192);

  ctx.fillStyle = 'rgba(185, 195, 212, 0.78)';
  ctx.font = '400 22px "JetBrains Mono", monospace';
  ctx.fillText(result.archetypeEnTitle.toUpperCase(), W / 2, 236);

  // Sky x Sea Coordinate Pills
  const skyName = ISM_SHORT_NAMES[result.topSkyIsmId] ?? result.topSkyIsmId;
  const seaName = ISM_SHORT_NAMES[result.topSeaIsmId] ?? result.topSeaIsmId;
  ctx.fillStyle = '#f6dfb2';
  ctx.font = '600 24px "Noto Sans SC", sans-serif';
  ctx.fillText(`↑ 天穹锚点：${skyName}    ×    ↓ 深海潜层：${seaName}`, W / 2, 294);

  // Horizon hairline behind radar center
  const radarCx = W / 2;
  const radarCy = 602;
  const radarR = 196;

  const horizonGrad = ctx.createLinearGradient(80, radarCy, W - 80, radarCy);
  horizonGrad.addColorStop(0, 'rgba(92, 225, 230, 0)');
  horizonGrad.addColorStop(0.5, 'rgba(245, 242, 235, 0.42)');
  horizonGrad.addColorStop(1, 'rgba(228, 179, 99, 0)');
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
    ctx.strokeStyle = ringFrac === 1 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  for (const ax of RADAR_AXES) {
    const a = (ax.angleDeg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(radarCx, radarCy);
    ctx.lineTo(radarCx + Math.cos(a) * radarR, radarCy + Math.sin(a) * radarR);
    ctx.strokeStyle =
      ax.world === 'sky' ? 'rgba(228, 179, 99, 0.25)' : 'rgba(92, 225, 230, 0.25)';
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
  polyGrad.addColorStop(0, 'rgba(228, 179, 99, 0.42)');
  polyGrad.addColorStop(0.5, 'rgba(245, 242, 235, 0.22)');
  polyGrad.addColorStop(1, 'rgba(92, 225, 230, 0.44)');

  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = polyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 243, 236, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Vertices & Axis Labels
  for (const p of pts) {
    const col = p.ax.world === 'sky' ? '#e4b363' : '#5ce1e6';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.font = '600 22px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p.ax.label} · ${p.score}`, p.labelX, p.labelY);
  }
  ctx.textBaseline = 'alphabetic';

  // Tension Quote Card
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(84, 882, W - 168, 174, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5f2eb';
  ctx.font = '600 27px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  const quoteLines = wrapText(ctx, result.tensionQuote.text, W - 240);
  quoteLines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, W / 2, 944 + idx * 42);
  });

  ctx.fillStyle = 'rgba(185, 195, 212, 0.72)';
  ctx.font = '400 20px "Noto Sans SC", sans-serif';
  ctx.fillText(`—— ${result.tensionQuote.attribution}`, W / 2, 1028);

  // Recommended 5-Star Path Box
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bff6fa';
  ctx.font = '600 22px "Noto Sans SC", sans-serif';
  ctx.fillText('✦ 为你点亮的 5 颗双界导览星辰', 96, 1118);

  result.recommendedNodeIds.slice(0, 5).forEach((nodeId, idx) => {
    const meta = nodeLookup[nodeId];
    const rowY = 1168 + idx * 46;
    const isSky = meta ? meta.world === 'sky' : idx < 2;
    ctx.fillStyle = isSky ? 'rgba(228,179,99,0.9)' : 'rgba(92,225,230,0.9)';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`0${idx + 1}`, 96, rowY);

    ctx.fillStyle = '#f5f2eb';
    ctx.font = '600 22px "Noto Sans SC", sans-serif';
    ctx.fillText(meta ? meta.title : nodeId, 148, rowY);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(185,195,212,0.72)';
    ctx.font = '400 19px "Noto Sans SC", sans-serif';
    ctx.fillText(meta ? meta.ismTitle : '', W - 96, rowY);
    ctx.textAlign = 'left';
  });

  // Footer Telemetry
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(185, 195, 212, 0.55)';
  ctx.font = '400 18px "JetBrains Mono", monospace';
  const [x3, y3, z3] = result.position3D;
  ctx.fillText(
    `3D COORD (${x3.toFixed(1)}, ${y3.toFixed(1)}, ${z3.toFixed(1)})  ·  STARLIGHT MIND 双界知识星海`,
    W / 2,
    1448,
  );

  return canvas.toDataURL('image/png');
}
