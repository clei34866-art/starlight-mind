/**
 * Art-Pack v1.5.1 下潜/上浮转场纯渲染函数（移植自 demos/dive-transition.html）
 * 项目书 §6.1：「dive-transition 下潜转场 — 抽成纯函数 render(p)，由路由驱动」
 * - 进度 p ∈ [0, 1]：0 = 哲学星空（#0A0F24 → #1B2350），1 = 心理学深海（#04141C → #0B3D44）
 * - 70 颗金色四角星随下潜向上浮起并化作气泡，深度 0m → 300m
 */

export interface DiveParticle {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  twinkle: number;
}

export interface DiveRenderOptions {
  width: number;
  height: number;
  timeMs: number;
  particles: DiveParticle[];
  reducedMotion: boolean;
}

export interface DiveFrameMeta {
  backgroundCss: string;
  depthMeters: number;
  title: string;
  subtitle: string;
  titleOpacity: number;
}

const SKY_GRADIENT: [[number, number, number], [number, number, number]] = [
  [10, 15, 36], // #0A0F24
  [27, 35, 80], // #1B2350
];

const SEA_GRADIENT: [[number, number, number], [number, number, number]] = [
  [4, 20, 28], // #04141C
  [11, 61, 68], // #0B3D44
];

const STAR_GOLD: [number, number, number] = [217, 164, 65]; // #D9A441
const BUBBLE_PALE: [number, number, number] = [245, 241, 230]; // #F5F1E6
const DEPTH_MAX = 300;

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): string {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

export function createDiveParticles(count = 70, seedInit = 20261206): DiveParticle[] {
  let seed = seedInit >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  return Array.from({ length: count }, () => ({
    x: rand(),
    y: rand(),
    r: 1.3 + rand() * 2.4,
    phase: rand() * Math.PI * 2,
    speed: 0.4 + rand() * 0.9,
    twinkle: 0.5 + rand() * 0.5,
  }));
}

export function computeDiveMeta(p: number): DiveFrameMeta {
  const clamped = Math.max(0, Math.min(1, p));
  const top = lerpRgb(SKY_GRADIENT[0], SEA_GRADIENT[0], clamped);
  const bottom = lerpRgb(SKY_GRADIENT[1], SEA_GRADIENT[1], clamped);
  const inSea = clamped >= 0.5;
  const depthMeters = Math.round(clamped * DEPTH_MAX);

  return {
    backgroundCss: `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`,
    depthMeters,
    title: inSea ? '潜入深海' : '仰望星空',
    subtitle:
      depthMeters === 0
        ? '哲学星空 · 海拔 0 m'
        : !inSea
          ? `穿越水线 · 深度 ${depthMeters} m`
          : `心理学深海 · 深度 ${depthMeters} m`,
    titleOpacity: 1 - 0.42 * Math.sin(Math.PI * clamped),
  };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  shrink: number,
) {
  const a = r * (1 - shrink * 0.85);
  const b = r * 0.28;
  ctx.beginPath();
  ctx.moveTo(x, y - a);
  ctx.quadraticCurveTo(x + b, y - b, x + a, y);
  ctx.quadraticCurveTo(x + b, y + b, x, y + a);
  ctx.quadraticCurveTo(x - b, y + b, x - a, y);
  ctx.quadraticCurveTo(x - b, y - b, x, y - a);
  ctx.closePath();
}

function drawBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(232, 196, 122, ${(alpha * 0.72).toFixed(2)})`;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(245, 241, 230, ${(alpha * 0.82).toFixed(2)})`;
  ctx.fill();
}

/**
 * 纯渲染函数 render(p)：将当前下潜/上浮进度 p（0=星空，1=深海）绘制到 2D 画布，并返回同帧元数据。
 */
export function render(
  ctx: CanvasRenderingContext2D,
  p: number,
  opts: DiveRenderOptions,
): DiveFrameMeta {
  const clamped = Math.max(0, Math.min(1, p));
  const { width, height, timeMs, particles, reducedMotion } = opts;

  ctx.clearRect(0, 0, width, height);

  // Subtle horizon line crossing near p = 0.5
  const horizonVisibility = Math.max(0, 1 - Math.abs(clamped - 0.5) * 4.2);
  if (horizonVisibility > 0.01) {
    const horizonY = height * (1 - clamped);
    const grad = ctx.createLinearGradient(0, horizonY, width, horizonY);
    grad.addColorStop(0, 'rgba(217, 164, 65, 0)');
    grad.addColorStop(0.3, `rgba(217, 164, 65, ${(0.55 * horizonVisibility).toFixed(2)})`);
    grad.addColorStop(0.5, `rgba(242, 220, 168, ${(0.9 * horizonVisibility).toFixed(2)})`);
    grad.addColorStop(0.7, `rgba(217, 164, 65, ${(0.55 * horizonVisibility).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(217, 164, 65, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();
  }

  for (const pt of particles) {
    const rise = clamped * 150 * pt.speed;
    const y = pt.y * height - rise;
    if (y < -24 || y > height + 24) continue;
    const sway = reducedMotion ? 0 : Math.sin(timeMs / 900 + pt.phase) * 6 * clamped;
    const x = pt.x * width + sway;
    const tw = reducedMotion
      ? 0.85
      : 0.65 + 0.35 * Math.sin(timeMs / 500 + pt.phase) * pt.twinkle;
    const alpha = Math.max(0, (1 - clamped * 0.55) * tw);

    ctx.fillStyle = lerpRgb(STAR_GOLD, BUBBLE_PALE, clamped);
    ctx.globalAlpha = alpha;
    drawFourPointStar(ctx, x, y, pt.r * (1 + clamped * 0.5), clamped);
    ctx.fill();

    if (clamped > 0.15) {
      drawBubble(ctx, x, y, pt.r * (1 + clamped * 0.6), (clamped - 0.15) * 0.85);
    }
    ctx.globalAlpha = 1;
  }

  return computeDiveMeta(clamped);
}
