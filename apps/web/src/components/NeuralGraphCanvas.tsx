import { useEffect, useMemo, useRef, useState } from 'react';
import { forceCollide, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import { quadtree } from 'd3-quadtree';
import type {
  CrossWorldLink,
  GraphEdge,
  KnowledgeNode,
  NodeType,
  ReadingPath,
  WorldId,
} from '@starlight/schema';
import { consumeHeroBurst, type BurstSeedPoint } from '../utils/burstBridge';

export interface PreviewGraphNode {
  id: string;
  slug: string;
  title: string;
  type: NodeType;
  x: number;
  y: number;
  lit?: boolean;
  hasVideo?: boolean;
}

interface NeuralGraphCanvasProps {
  world: WorldId;
  centerLabel: string;
  centerId: string;
  nodes: KnowledgeNode[];
  edges: GraphEdge[];
  readingPath?: ReadingPath;
  crossWorldLinks?: CrossWorldLink[];
  visitedNodeIds: Record<string, string>;
  selectedNodeId?: string | null;
  activeTypes?: Set<NodeType>;
  videoOnly?: boolean;
  highlightPath?: boolean;
  rightInsetPx?: number;
  leftInsetPx?: number;
  zoomMultiplier?: number;
  resetCounter?: number;
  onZoomChange?: (zoom: number) => void;
  onSelectNode?: (node: KnowledgeNode) => void;
  onCrossWorldClick?: (link: CrossWorldLink) => void;
  onClearSelection?: () => void;
}

interface LayoutNode extends SimulationNodeDatum {
  id: string;
  kind: 'center' | 'node' | 'cross';
  node?: KnowledgeNode;
  crossLink?: CrossWorldLink;
  label: string;
  nodeType?: NodeType;
  ring: number;
  angleDeg: number;
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  r: number;
}

function createGlowSprite(rgb: string, size = 140): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, `rgba(${rgb}, 0.95)`);
  g.addColorStop(0.24, `rgba(${rgb}, 0.40)`);
  g.addColorStop(0.55, `rgba(${rgb}, 0.11)`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
}

function drawStarBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 4,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

interface LabelRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface RenderedHit {
  node: LayoutNode;
  px: number;
  py: number;
  hitR: number;
  labelBox: LabelRect | null;
  visible: boolean;
}

interface DebugHitboxItem {
  id: string;
  slug: string;
  title: string;
  kind: 'node' | 'cross';
  px: number;
  py: number;
  labelCenterX: number | null;
  labelCenterY: number | null;
  visible: boolean;
}

declare global {
  interface Window {
    __STARLIGHT_GRAPH_HITBOXES__?: DebugHitboxItem[];
  }
}

const DRAG_THRESHOLD_PX = 8;

export function NeuralGraphCanvas({
  world,
  centerLabel,
  centerId,
  nodes,
  edges,
  readingPath,
  crossWorldLinks = [],
  visitedNodeIds,
  selectedNodeId = null,
  activeTypes,
  videoOnly = false,
  highlightPath = true,
  rightInsetPx = 0,
  leftInsetPx = 48,
  zoomMultiplier = 1,
  resetCounter = 0,
  onZoomChange,
  onSelectNode,
  onCrossWorldClick,
  onClearSelection,
}: NeuralGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 1280, height: 720 });
  const [liveFocusLabel, setLiveFocusLabel] = useState('');
  const [hoverInfo, setHoverInfo] = useState<{
    kind: 'node' | 'edge' | 'cross' | null;
    label?: string;
    x: number;
    y: number;
  }>({ kind: null, x: 0, y: 0 });

  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(zoomMultiplier);
  const draggingRef = useRef<{
    mode: 'pan' | 'node' | null;
    node?: LayoutNode;
    downNode: LayoutNode | null;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({ mode: null, downNode: null, startX: 0, startY: 0, startPanX: 0, startPanY: 0, moved: false });
  const hoveredIdRef = useRef<string | null>(null);
  const focusedNodeIdRef = useRef<string | null>(selectedNodeId ?? null);
  const hoveredEdgeRef = useRef<GraphEdge | null>(null);
  const burstStartRef = useRef<number>(performance.now());
  const burstEaseRef = useRef<number>(1);
  const burstSeedsRef = useRef<Map<string, BurstSeedPoint>>(new Map());
  const animPhaseRef = useRef<number>(0);
  const renderedHitsRef = useRef<RenderedHit[]>([]);
  const lastPointerUpTsRef = useRef<number>(0);
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    focusedNodeIdRef.current = selectedNodeId ?? null;
    redrawRef.current();
  }, [centerId, selectedNodeId]);

  useEffect(() => {
    zoomRef.current = zoomMultiplier;
    redrawRef.current();
  }, [zoomMultiplier]);

  useEffect(() => {
    panRef.current = { x: 0, y: 0 };
    redrawRef.current();
  }, [resetCounter]);

  // Observe container resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Deterministic d3-force layout settled into stable coordinates
  const layout = useMemo(() => {
    const ringRadius = { 1: 158, 2: 274, 3: 392 } as const;
    const list: LayoutNode[] = [
      {
        id: centerId,
        kind: 'center',
        label: centerLabel,
        ring: 0,
        angleDeg: 0,
        baseX: 0,
        baseY: 0,
        x: 0,
        y: 0,
        fx: 0,
        fy: 0,
        r: 26,
      },
    ];

    for (const n of nodes) {
      const rad = (n.angleDeg * Math.PI) / 180;
      const factor = n.ring === 3 ? (n.type === 'article' ? 1.07 : 0.98) : 1;
      const rx = ringRadius[n.ring] * factor * 1.12;
      const ry = ringRadius[n.ring] * factor * 0.94;
      const bx = Math.cos(rad) * rx;
      const by = Math.sin(rad) * ry;
      const magRadius: Record<NodeType, number> = {
        concept: 9,
        figure: 7,
        book: 5,
        article: 3.5,
      };
      list.push({
        id: n.id,
        kind: 'node',
        node: n,
        label: n.title,
        nodeType: n.type,
        ring: n.ring,
        angleDeg: n.angleDeg,
        baseX: bx,
        baseY: by,
        x: bx,
        y: by,
        r: magRadius[n.type],
      });
    }

    // Light collision pass with strong anchor forces preserves memorable polar positions
    const sim = forceSimulation(list)
      .force('x', forceX<LayoutNode>((d) => d.baseX).strength(0.85))
      .force('y', forceY<LayoutNode>((d) => d.baseY).strength(0.85))
      .force('collide', forceCollide<LayoutNode>((d) => d.r + 18).strength(0.75))
      .stop();

    for (let i = 0; i < 45; i++) sim.tick();

    // Add primary cross-world portal node along open cosmic lane (34 deg)
    const primaryCross = crossWorldLinks[0];
    if (primaryCross) {
      const src = list.find((item) => item.id === primaryCross.fromNodeId);
      if (src) {
        const rad = (34 * Math.PI) / 180;
        const cx = src.x + Math.cos(rad) * 290;
        const cy = src.y + Math.sin(rad) * 185;
        list.push({
          id: `cross:${primaryCross.targetNodeId}`,
          kind: 'cross',
          crossLink: primaryCross,
          label: primaryCross.targetLabel,
          ring: 3,
          angleDeg: 34,
          baseX: cx,
          baseY: cy,
          x: cx,
          y: cy,
          r: 8,
        });
      }
    }

    const byId = new Map(list.map((n) => [n.id, n]));
    return { list, byId };
  }, [centerId, centerLabel, nodes, crossWorldLinks]);

  // Burst entrance animation on ism mount (links Hero burst sparks -> graph node positions)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ismId = centerId.replace(/^ism:/, '');
    const payload = reduced ? null : consumeHeroBurst(ismId);
    const seedMap = new Map<string, BurstSeedPoint>();
    if (payload && payload.points.length > 0) {
      let idx = 0;
      for (const ln of layout.list) {
        if (ln.kind === 'node') {
          seedMap.set(ln.id, payload.points[idx % payload.points.length]);
          idx += 1;
        }
      }
    }
    burstSeedsRef.current = seedMap;
    burstStartRef.current = reduced ? performance.now() - 1000 : performance.now();
    if (reduced) {
      redrawRef.current();
      return;
    }

    let raf = 0;
    const step = () => {
      const elapsed = performance.now() - burstStartRef.current;
      redrawRef.current();
      if (elapsed < 720) {
        raf = requestAnimationFrame(step);
      } else {
        burstSeedsRef.current = new Map();
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [centerId, layout]);

  // Ambient flow ticker for selected-edge light pulses & deep-sea rising bubbles
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    if (!selectedNodeId && world !== 'sea') return;

    let raf = 0;
    const tick = (ts: number) => {
      animPhaseRef.current = ts * 0.001;
      redrawRef.current();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [selectedNodeId, world]);

  const sprites = useMemo(() => {
    if (typeof document === 'undefined') return null;
    return {
      amber: createGlowSprite('242, 196, 109', 160),
      warmWhite: createGlowSprite('243, 234, 216', 120),
      softBlue: createGlowSprite('176, 194, 224', 110),
      cyan: createGlowSprite('111, 214, 210', 160),
      mint: createGlowSprite('111, 214, 210', 125),
    };
  }, []);

  const stepIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    readingPath?.steps.forEach((id, i) => map.set(id, i + 1));
    return map;
  }, [readingPath]);

  const bgDust = useMemo(() => {
    let s = 20261203;
    const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    return Array.from({ length: 140 }, () => ({
      nx: rand(),
      ny: rand(),
      r: 0.6 + rand() * 1.3,
      a: 0.08 + rand() * 0.25,
      warm: rand() > 0.78,
    }));
  }, []);

  // Compute responsive viewport center & fit scale so 1920x1080 and 1366x768 both frame cleanly
  const getWorldTransform = () => {
    const usableW = Math.max(320, size.width - leftInsetPx - rightInsetPx);
    const usableH = Math.max(240, size.height - 96);
    const refW = selectedNodeId
      ? usableW < 960
        ? 1420
        : 1280
      : size.width < 1440
        ? 1260
        : 1200;
    const labelSafeFitW = usableW < 780 ? Math.max(0.36, (usableW - 260) / 900) : Infinity;
    const baseFit = Math.min(usableW / refW, labelSafeFitW, usableH / 920, 1.06);
    const effScale = Math.max(0.38, baseFit * zoomRef.current);
    const rightBias =
      rightInsetPx > 0 && usableW < 780
        ? -24
        : rightInsetPx > leftInsetPx
          ? -Math.min(18, (rightInsetPx - leftInsetPx) * 0.04)
          : 0;
    const cx = leftInsetPx + usableW / 2 + rightBias + panRef.current.x;
    const cy = size.height / 2 + 6 + panRef.current.y;
    return { effScale, cx, cy, baseFit };
  };

  const transformParams = useMemo(
    () => getWorldTransform(),
    [size, leftInsetPx, rightInsetPx, selectedNodeId, zoomMultiplier, resetCounter],
  );

  // Main render callback
  useEffect(() => {
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas || !sprites) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.floor(size.width);
      const h = Math.floor(size.height);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const { effScale, cx, cy } = getWorldTransform();
      const rawT = Math.min(1, Math.max(0, (performance.now() - burstStartRef.current) / 680));
      const burstEase = 1 - Math.pow(1 - rawT, 3);
      burstEaseRef.current = burstEase;
      const frameHits: RenderedHit[] = [];

      const isSea = world === 'sea';
      const phase = animPhaseRef.current;
      const isNarrowMobile = w < 768;

      // Ambient star dust (Sky) / gentle rising bubbles (Sea)
      for (let di = 0; di < bgDust.length; di++) {
        const d = bgDust[di];
        if (isSea) {
          const rise = (d.ny - phase * (0.012 + (di % 4) * 0.004)) % 1;
          const by = (rise < 0 ? rise + 1 : rise) * h;
          const bx = d.nx * w + Math.sin(phase * 0.9 + di) * 4;
          ctx.beginPath();
          ctx.arc(bx, by, d.r * 1.15, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(111, 214, 210, ${d.a * 0.65})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(d.nx * w, d.ny * h, d.r * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = d.warm
            ? `rgba(242, 196, 109, ${d.a * 0.75})`
            : `rgba(236, 230, 216, ${d.a * 0.65})`;
          ctx.fill();
        }
      }

      // Faint orbital rings
      for (const rVal of [158, 274, 392]) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rVal * effScale * burstEase, 0, Math.PI * 2);
        ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.06)' : 'rgba(255, 255, 255, 0.045)';
        ctx.lineWidth = 0.75;
        if (rVal === 392) ctx.setLineDash([2, 6]);
        ctx.stroke();
        ctx.restore();
      }

      const posOf = (ln: LayoutNode) => {
        const tx = cx + ln.x * effScale;
        const ty = cy + ln.y * effScale;
        if (burstEase >= 0.999) {
          return { x: tx, y: ty };
        }
        const seed = burstSeedsRef.current.get(ln.id);
        if (seed) {
          return {
            x: seed.x + (tx - seed.x) * burstEase,
            y: seed.y + (ty - seed.y) * burstEase,
          };
        }
        return {
          x: cx + ln.x * effScale * burstEase,
          y: cy + ln.y * effScale * burstEase,
        };
      };

      const isNodeVisibleByFilter = (ln: LayoutNode) => {
        if (ln.kind !== 'node' || !ln.node) return true;
        if (activeTypes && !activeTypes.has(ln.node.type)) return false;
        if (videoOnly && ln.node.videos.length === 0) return false;
        return true;
      };

      const neighbors = new Set<string>();
      if (selectedNodeId) {
        neighbors.add(selectedNodeId);
        for (const e of edges) {
          if (e.from === selectedNodeId) neighbors.add(e.to);
          if (e.to === selectedNodeId) neighbors.add(e.from);
        }
      }

      // Edges: 0.75px solid / 0.5px dashed, 25% default opacity; flowing light dot on selected edges
      for (let ei = 0; ei < edges.length; ei++) {
        const e = edges[ei];
        const a = layout.byId.get(e.from);
        const b = layout.byId.get(e.to);
        if (!a || !b) continue;

        const aVis = isNodeVisibleByFilter(a);
        const bVis = isNodeVisibleByFilter(b);
        const dimFilter = !aVis || !bVis;

        const pa = posOf(a);
        const pb = posOf(b);
        const activeFocusId = hoveredIdRef.current ?? focusedNodeIdRef.current;
        const isSelEdge = selectedNodeId && (e.from === selectedNodeId || e.to === selectedNodeId);
        const isHovEdge =
          hoveredEdgeRef.current === e ||
          (activeFocusId !== null && (e.from === activeFocusId || e.to === activeFocusId));

        const ctrlX = (pa.x + pb.x) / 2;
        const ctrlY =
          (pa.y + pb.y) / 2 +
          (isSea
            ? (e.kind === 'related' ? -18 : 14) * effScale + Math.sin(phase * 1.1 + ei) * 3.5
            : 0);

        ctx.save();
        if (dimFilter) ctx.globalAlpha = 0.06;
        ctx.beginPath();
        if (isSea) {
          ctx.moveTo(pa.x, pa.y);
          ctx.quadraticCurveTo(ctrlX, ctrlY, pb.x, pb.y);
        } else {
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
        }
        if (e.kind === 'related') {
          ctx.setLineDash([3, 4]);
        }
        if (isSelEdge || isHovEdge) {
          ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.82)' : 'rgba(242, 196, 109, 0.82)';
          ctx.lineWidth = 1.25;
        } else if (selectedNodeId) {
          ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.08)' : 'rgba(255, 255, 255, 0.07)';
          ctx.lineWidth = e.kind === 'related' ? 0.5 : 0.75;
        } else {
          ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.25)' : 'rgba(255, 255, 255, 0.25)';
          ctx.lineWidth = e.kind === 'related' ? 0.5 : 0.75;
        }
        ctx.stroke();

        // Flowing light dot traveling along selected edges
        if (isSelEdge && !dimFilter) {
          const t = (phase * 0.42 + ei * 0.19) % 1;
          let lx: number;
          let ly: number;
          if (isSea) {
            const mt = 1 - t;
            lx = mt * mt * pa.x + 2 * mt * t * ctrlX + t * t * pb.x;
            ly = mt * mt * pa.y + 2 * mt * t * ctrlY + t * t * pb.y;
          } else {
            lx = pa.x + (pb.x - pa.x) * t;
            ly = pa.y + (pb.y - pa.y) * t;
          }
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = isSea ? '#c8fffc' : '#fff2cf';
          ctx.fill();
        }
        ctx.restore();
      }

      // Recommended reading path trail (subtle hairline accent)
      if (highlightPath && readingPath && !selectedNodeId) {
        const trail = [centerId, ...readingPath.steps]
          .map((id) => layout.byId.get(id))
          .filter((x): x is LayoutNode => Boolean(x));
        if (trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          trail.forEach((ln, idx) => {
            const p = posOf(ln);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.34)' : 'rgba(242, 196, 109, 0.36)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ctx.restore();
        }
      }

      // N3 · Cross-World Light Pillar (vertical gradient beam toward Sea bottom / Sky top)
      for (const ln of layout.list) {
        if (ln.kind !== 'cross' || !ln.crossLink) continue;
        const src = layout.byId.get(ln.crossLink.fromNodeId);
        if (!src) continue;
        const ps = posOf(src);
        const rawPt = posOf(ln);
        // Clamp pillar cleanly inside [leftInset + 40, w - rightInset - 150]
        const pt = {
          x: Math.min(Math.max(leftInsetPx + 50, rawPt.x), w - rightInsetPx - 140),
          y: Math.min(Math.max(96, rawPt.y), h - 130),
        };
        const isHov = hoveredIdRef.current === ln.id;
        const targetIsSea = ln.crossLink.targetWorld === 'sea';
        const beamRgb = targetIsSea ? '111, 214, 210' : '242, 196, 109';
        const beamHex = targetIsSea ? '#6fd6d2' : '#f2c46d';
        const beamEndY = targetIsSea ? h : 0;

        ctx.save();
        ctx.globalAlpha = selectedNodeId && !isHov ? 0.42 : 1;

        // Subtle dashed tether from source node to pillar anchor
        ctx.beginPath();
        ctx.moveTo(ps.x, ps.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.setLineDash([2, 4]);
        ctx.strokeStyle = `rgba(${beamRgb}, ${isHov ? 0.72 : 0.36})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.setLineDash([]);

        // Vertical luminous gradient pillar
        const beamW = isHov ? 22 : 14;
        const beamGrad = ctx.createLinearGradient(pt.x, pt.y, pt.x, beamEndY);
        beamGrad.addColorStop(0, `rgba(${beamRgb}, ${isHov ? 0.65 : 0.48})`);
        beamGrad.addColorStop(0.55, `rgba(${beamRgb}, ${isHov ? 0.28 : 0.16})`);
        beamGrad.addColorStop(1, `rgba(${beamRgb}, 0.03)`);
        ctx.fillStyle = beamGrad;
        ctx.fillRect(
          pt.x - beamW / 2,
          Math.min(pt.y, beamEndY),
          beamW,
          Math.abs(beamEndY - pt.y),
        );

        // Inner bright filament line
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x, beamEndY);
        ctx.strokeStyle = `rgba(${beamRgb}, ${isHov ? 0.9 : 0.58})`;
        ctx.lineWidth = isHov ? 1.5 : 1;
        ctx.stroke();

        // Anchor focal star
        ctx.drawImage(
          targetIsSea ? sprites.cyan : sprites.amber,
          pt.x - 24,
          pt.y - 24,
          48,
          48,
        );
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isHov ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = beamHex;
        ctx.fill();

        // Editorial label beside pillar
        const labelY = targetIsSea ? Math.min(pt.y + 42, h - 88) : Math.max(pt.y - 36, 68);
        const dirText = targetIsSea ? '↓ 深海' : '↑ 星空';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        ctx.fillStyle = beamHex;
        const w1 = ctx.measureText(dirText).width;
        ctx.fillText(dirText, pt.x + 14, labelY);

        ctx.font = '500 12.5px "Noto Serif SC", serif';
        ctx.fillStyle = `rgba(${beamRgb}, ${isHov ? 1 : 0.88})`;
        const w2 = ctx.measureText(ln.label).width;
        ctx.fillText(ln.label, pt.x + 14, labelY + 17);

        frameHits.push({
          node: ln,
          px: pt.x,
          py: pt.y,
          hitR: 28,
          labelBox: {
            x1: pt.x - 14,
            y1: Math.min(pt.y - 12, labelY - 12),
            x2: pt.x + 18 + Math.max(w1, w2, 24),
            y2: Math.max(pt.y + 60, labelY + 30),
          },
          visible: true,
        });
        ctx.restore();
      }

      // Occupied label bounding boxes for collision avoidance across zoom levels
      const isDistant = zoomRef.current < 0.75;
      const showArticleByZoom =
        zoomRef.current > 1.2 || (activeTypes?.size === 1 && activeTypes.has('article'));
      const occupiedLabelBoxes: LabelRect[] = [];
      const claimLabelBox = (
        lx: number,
        ly: number,
        tw: number,
        th: number,
        align: CanvasTextAlign,
        force: boolean,
      ): LabelRect | null => {
        const x1 = align === 'left' ? lx - 3 : align === 'right' ? lx - tw - 3 : lx - tw / 2 - 3;
        const x2 = x1 + tw + 6;
        const y1 = ly - th / 2 - 2;
        const y2 = ly + th / 2 + 2;
        if (!force) {
          for (const b of occupiedLabelBoxes) {
            if (!(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2)) return null;
          }
        }
        const rect = { x1, y1, x2, y2 };
        occupiedLabelBoxes.push(rect);
        return rect;
      };

      // Draw center & knowledge nodes using 4-Tier Stellar Magnitude System
      for (const ln of layout.list) {
        if (ln.kind === 'cross') continue;
        const p = posOf(ln);

        if (ln.kind === 'center') {
          ctx.save();
          const pulse = isSea ? 1 + Math.sin(phase * 1.4) * 0.08 : 1;
          const haloSize = 152 * effScale * pulse;
          ctx.drawImage(
            isSea ? sprites.cyan : sprites.amber,
            p.x - haloSize / 2,
            p.y - haloSize / 2,
            haloSize,
            haloSize,
          );
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16 * effScale, 0, Math.PI * 2);
          ctx.fillStyle = isSea ? 'rgba(111, 214, 210, 0.16)' : 'rgba(242, 196, 109, 0.14)';
          ctx.fill();
          ctx.strokeStyle = isSea ? 'rgba(111, 214, 210, 0.65)' : 'rgba(242, 196, 109, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();

          if (isSea) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 7.5 * effScale, 0, Math.PI * 2);
            ctx.fillStyle = '#d4fbf8';
            ctx.fill();
          } else {
            drawStarBurst(ctx, p.x, p.y, 11 * effScale, 4.2 * effScale, 4);
            ctx.fillStyle = '#f2c46d';
            ctx.fill();
          }

          const centerFontSize = Math.max(16, Math.round(18 * effScale));
          ctx.font = `700 ${centerFontSize}px "Noto Serif SC", "Songti SC", serif`;
          ctx.fillStyle = '#f5f0e6';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const ctw = ctx.measureText(ln.label).width;
          claimLabelBox(p.x, p.y + 32 * effScale, ctw, centerFontSize + 4, 'center', true);
          ctx.fillText(ln.label, p.x, p.y + 24 * effScale);
          ctx.restore();
          continue;
        }

        const n = ln.node;
        if (!n) continue;
        const visibleByFilter = isNodeVisibleByFilter(ln);
        const isSelected = selectedNodeId === n.id;
        const isNeighbor = !selectedNodeId || neighbors.has(n.id);
        const isHovered = hoveredIdRef.current === n.id;
        const isFocused = focusedNodeIdRef.current === n.id;
        const isLit = Boolean(visitedNodeIds[n.id]);
        const priorityShow = isSelected || isHovered || isFocused;

        // Node visual magnitude alpha (no scale jump on hover; brightness & glow only)
        const baseMagAlpha =
          n.type === 'concept'
            ? 0.96
            : n.type === 'figure'
              ? 0.88
              : n.type === 'book'
                ? 0.62
                : 0.44;
        const nodeAlpha = !visibleByFilter
          ? 0.10
          : priorityShow
            ? 1
            : selectedNodeId
              ? isNeighbor
                ? Math.min(1, baseMagAlpha + 0.1)
                : 0.34
              : isLit
                ? Math.min(1, baseMagAlpha + 0.12)
                : baseMagAlpha;

        ctx.save();
        ctx.globalAlpha = nodeAlpha;

        const r = Math.max(3, ln.r * Math.max(0.76, effScale));
        const jellyfishPulse = isSea ? 1 + Math.sin(phase * 1.6 + ln.angleDeg) * 0.1 : 1;

        // Glow halos strictly following Stellar Magnitude & single-focal-light principle
        if (isSelected || isHovered || isFocused) {
          const hs = 96 * Math.max(0.75, effScale) * jellyfishPulse;
          ctx.drawImage(
            isSea ? sprites.cyan : sprites.amber,
            p.x - hs / 2,
            p.y - hs / 2,
            hs,
            hs,
          );
        } else if (n.type === 'concept' && !selectedNodeId) {
          const hs = (isLit ? 64 : 46) * Math.max(0.75, effScale) * jellyfishPulse;
          ctx.drawImage(
            isSea ? sprites.cyan : sprites.amber,
            p.x - hs / 2,
            p.y - hs / 2,
            hs,
            hs,
          );
        } else if (n.type === 'figure' && (isLit || !selectedNodeId)) {
          const hs = 36 * Math.max(0.75, effScale);
          ctx.drawImage(
            isSea ? sprites.mint : sprites.warmWhite,
            p.x - hs / 2,
            p.y - hs / 2,
            hs,
            hs,
          );
        }

        // Crisp focus / selection orbital ring
        if (isSelected || isFocused) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + 7 * Math.max(0.8, effScale), 0, Math.PI * 2);
          ctx.strokeStyle = isFocused && !isSelected
            ? 'rgba(255, 255, 255, 0.9)'
            : isSea
              ? 'rgba(111, 214, 210, 0.85)'
              : 'rgba(242, 196, 109, 0.85)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }

        // Stellar Magnitude body rendering
        if (n.type === 'concept') {
          // Mag 1: bright focal star circle (--star / --accent-sea)
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fillStyle = isSelected
            ? '#fff3d4'
            : isSea
              ? '#6fd6d2'
              : '#f2c46d';
          ctx.fill();
        } else if (n.type === 'figure') {
          // Mag 2: warm white circle (#f3ead8)
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fillStyle = isSelected
            ? '#ffffff'
            : isSea
              ? '#d4f5f4'
              : '#f3ead8';
          ctx.fill();
        } else if (n.type === 'book') {
          // Mag 3: smaller muted diamond
          drawDiamond(ctx, p.x, p.y, r * 1.15);
          ctx.fillStyle = isSelected
            ? isSea
              ? '#6fd6d2'
              : '#f2c46d'
            : '#cfc8b8';
          ctx.fill();
        } else {
          // Mag 4: pinpoint dim star dot (article)
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fillStyle = priorityShow
            ? isSea
              ? '#6fd6d2'
              : '#f2c46d'
            : '#cfc8b8';
          ctx.fill();
        }

        // Tiny bright core dot for visited (lit) stars
        if (isLit && n.type !== 'article') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }

        // Label visibility by Stellar Magnitude:
        // - Mag 4 (article): hidden by default; shown on hover / selected / focused / filter='article' / zoom > 1.2
        // - Mobile (< 768px): hide Mag 3 & Mag 4 labels unless selected / focused
        const allowLabelByMagnitude =
          priorityShow ||
          (n.type === 'article'
            ? !isNarrowMobile && showArticleByZoom
            : n.type === 'book'
              ? !isNarrowMobile && !isDistant
              : !isDistant);

        let drawnLabelBox: LabelRect | null = null;
        if (allowLabelByMagnitude) {
          const normAng = ((ln.angleDeg % 360) + 360) % 360;
          let align: CanvasTextAlign = 'center';
          let lx = p.x;
          let ly = p.y + r + 13 * Math.max(0.85, effScale);
          if (normAng > 290 || normAng < 70) {
            align = 'left';
            lx = p.x + r + 9 * Math.max(0.85, effScale);
            ly = p.y;
          } else if (normAng > 110 && normAng < 250) {
            align = 'right';
            lx = p.x - r - 9 * Math.max(0.85, effScale);
            ly = p.y;
          } else if (normAng >= 250 && normAng <= 290) {
            align = 'center';
            lx = p.x;
            ly = p.y - r - 12 * Math.max(0.85, effScale);
          }

          const baseFont =
            n.type === 'concept'
              ? 14
              : n.type === 'figure'
                ? 13
                : n.type === 'book'
                  ? 12
                  : 11.5;
          const fSize = Math.max(
            11.5,
            Math.round((priorityShow ? baseFont + 1 : baseFont) * Math.max(0.88, Math.min(1.06, effScale))),
          );
          ctx.font = `${priorityShow ? 700 : n.type === 'concept' ? 600 : 400} ${fSize}px "Noto Serif SC", "Songti SC", serif`;
          const tw = ctx.measureText(n.title).width;
          const rect = claimLabelBox(lx, ly, tw, fSize + 2, align, priorityShow);
          if (rect) {
            drawnLabelBox = rect;
            // 3-tier label brightness: selected 100% / neighbor 85% / others 45%
            const labelAlpha = !visibleByFilter
              ? 0.16
              : priorityShow
                ? 1.0
                : selectedNodeId
                  ? isNeighbor
                    ? 0.85
                    : 0.45
                  : n.type === 'concept'
                    ? 0.92
                    : n.type === 'figure'
                      ? 0.78
                      : 0.50;
            ctx.globalAlpha = labelAlpha;
            ctx.textAlign = align;
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(5, 7, 15, 0.92)';
            ctx.strokeText(n.title, lx, ly);
            ctx.fillStyle = priorityShow ? '#ffffff' : '#ece6d8';
            ctx.fillText(n.title, lx, ly);
          }
        }

        frameHits.push({
          node: ln,
          px: p.x,
          py: p.y,
          hitR: Math.max(26, (ln.r + 14) * Math.max(0.85, effScale)),
          labelBox: drawnLabelBox,
          visible: visibleByFilter,
        });

        ctx.restore();
      }

      renderedHitsRef.current = frameHits;
      if (typeof window !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        window.__STARLIGHT_GRAPH_HITBOXES__ = frameHits.map((h) => ({
          id: h.node.id,
          slug: h.node.node?.slug ?? h.node.crossLink?.targetNodeId ?? h.node.id,
          title: h.node.label,
          kind: h.node.kind === 'cross' ? 'cross' : 'node',
          px: Math.round(rect.left + h.px),
          py: Math.round(rect.top + h.py),
          labelCenterX: h.labelBox ? Math.round(rect.left + (h.labelBox.x1 + h.labelBox.x2) / 2) : null,
          labelCenterY: h.labelBox ? Math.round(rect.top + (h.labelBox.y1 + h.labelBox.y2) / 2) : null,
          visible: h.visible,
        }));
      }

      ctx.restore();
    };

    redrawRef.current = render;
    render();
  }, [
    size,
    sprites,
    layout,
    edges,
    readingPath,
    visitedNodeIds,
    selectedNodeId,
    activeTypes,
    videoOnly,
    highlightPath,
    world,
    bgDust,
    transformParams,
    stepIndexMap,
  ]);

  // Activate node or cross-world bridge from click / keyboard uniformly
  const activateHitNode = (target: LayoutNode | null) => {
    if (!target) return false;
    if (target.kind === 'node' && target.node) {
      focusedNodeIdRef.current = target.id;
      hoveredIdRef.current = target.id;
      setLiveFocusLabel(`已打开节点：${target.node.title}`);
      redrawRef.current();
      onSelectNode?.(target.node);
      return true;
    }
    if (target.kind === 'cross' && target.crossLink) {
      onCrossWorldClick?.(target.crossLink);
      return true;
    }
    return false;
  };

  // Hit-testing rendered node circles + expanded text label rects before edge lines
  const hitTest = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { node: null as LayoutNode | null, edge: null as GraphEdge | null, x: 0, y: 0 };
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { effScale, cx, cy } = getWorldTransform();
    const ease = burstEaseRef.current;

    const findInHits = (items: RenderedHit[]): LayoutNode | null => {
      // 1. Circle hit (closest center wins)
      let bestCircle: RenderedHit | null = null;
      let bestDist = Infinity;
      for (const item of items) {
        const d = Math.hypot(mx - item.px, my - item.py);
        if (d <= item.hitR && d < bestDist) {
          bestDist = d;
          bestCircle = item;
        }
      }
      if (bestCircle) return bestCircle.node;

      // 2. Expanded text label box hit (closest box center wins)
      let bestLabel: RenderedHit | null = null;
      let bestBoxDist = Infinity;
      for (const item of items) {
        const b = item.labelBox;
        if (!b) continue;
        if (mx >= b.x1 - 10 && mx <= b.x2 + 10 && my >= b.y1 - 8 && my <= b.y2 + 8) {
          const d = Math.hypot(mx - (b.x1 + b.x2) / 2, my - (b.y1 + b.y2) / 2);
          if (d < bestBoxDist) {
            bestBoxDist = d;
            bestLabel = item;
          }
        }
      }
      return bestLabel?.node ?? null;
    };

    const hits = renderedHitsRef.current;
    if (hits.length > 0) {
      const visibleHit = findInHits(hits.filter((h) => h.visible));
      if (visibleHit) {
        return { node: visibleHit, edge: null, x: mx, y: my };
      }
      const anyHit = findInHits(hits);
      if (anyHit) {
        return { node: anyHit, edge: null, x: mx, y: my };
      }
    } else {
      const qt = quadtree<LayoutNode>()
        .x((d) => cx + d.x * effScale * ease)
        .y((d) => cy + d.y * effScale * ease)
        .addAll(layout.list);

      const hitRadius = 28 * Math.max(0.85, effScale);
      const found = qt.find(mx, my, hitRadius);
      if (found && found.kind !== 'center') {
        return { node: found, edge: null, x: mx, y: my };
      }
    }

    // Distance to edges for hover relation tooltip
    let closestEdge: GraphEdge | null = null;
    let bestDist = 10;
    for (const e of edges) {
      if (!e.label) continue;
      const a = layout.byId.get(e.from);
      const b = layout.byId.get(e.to);
      if (!a || !b) continue;
      const ax = cx + a.x * effScale * ease;
      const ay = cy + a.y * effScale * ease;
      const bx = cx + b.x * effScale * ease;
      const by = cy + b.y * effScale * ease;
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) continue;
      const t = Math.max(0, Math.min(1, ((mx - ax) * dx + (my - ay) * dy) / lenSq));
      const px = ax + t * dx;
      const py = ay + t * dy;
      const dist = Math.hypot(mx - px, my - py);
      if (dist < bestDist) {
        bestDist = dist;
        closestEdge = e;
      }
    }

    return { node: null, edge: closestEdge, x: mx, y: my };
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden"
      style={{
        cursor:
          draggingRef.current.mode === 'pan' || draggingRef.current.mode === 'node'
            ? 'grabbing'
            : hoverInfo.kind
              ? 'pointer'
              : 'grab',
      }}
    >
      <span className="sr-only" aria-live="polite">
        {liveFocusLabel}
      </span>
      <canvas
        ref={canvasRef}
        data-testid="neural-graph-canvas"
        tabIndex={0}
        aria-label={`${centerLabel} 知识网络图，使用 Tab 或方向键切换节点，Enter 打开详情，Esc 清除`}
        className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        onKeyDown={(e) => {
          const visible = layout.list.filter((ln) => {
            if (ln.kind !== 'node' || !ln.node) return false;
            if (activeTypes && !activeTypes.has(ln.node.type)) return false;
            if (videoOnly && ln.node.videos.length === 0) return false;
            return true;
          });
          if (visible.length === 0) return;

          if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            const step = e.shiftKey ? -1 : 1;
            const curId = focusedNodeIdRef.current ?? hoveredIdRef.current ?? selectedNodeId;
            const curIdx = visible.findIndex((ln) => ln.id === curId);
            const nextIdx =
              curIdx === -1
                ? e.shiftKey
                  ? visible.length - 1
                  : 0
                : (curIdx + step + visible.length) % visible.length;
            const next = visible[nextIdx];
            focusedNodeIdRef.current = next.id;
            setLiveFocusLabel(next.label);
            redrawRef.current();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            const curId = focusedNodeIdRef.current ?? hoveredIdRef.current ?? selectedNodeId;
            const curIdx = visible.findIndex((ln) => ln.id === curId);
            const nextIdx = curIdx <= 0 ? visible.length - 1 : curIdx - 1;
            const next = visible[nextIdx];
            focusedNodeIdRef.current = next.id;
            setLiveFocusLabel(next.label);
            redrawRef.current();
          } else if (e.key === 'Enter') {
            const targetId = focusedNodeIdRef.current ?? hoveredIdRef.current ?? selectedNodeId;
            if (!targetId) return;
            e.preventDefault();
            const hit = layout.byId.get(targetId) ?? null;
            activateHitNode(hit);
          } else if (e.key === 'Escape') {
            focusedNodeIdRef.current = null;
            redrawRef.current();
            onClearSelection?.();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          focusedNodeIdRef.current = selectedNodeId ?? null;
          redrawRef.current();
        }}
        onPointerDown={(e) => {
          const hit = hitTest(e.clientX, e.clientY);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic/non-capturable pointers
          }
          if (hit.node?.kind === 'node') {
            focusedNodeIdRef.current = hit.node.id;
            hoveredIdRef.current = hit.node.id;
            setLiveFocusLabel(hit.node.label);
            redrawRef.current();
            draggingRef.current = {
              mode: 'node',
              node: hit.node,
              downNode: hit.node,
              startX: e.clientX,
              startY: e.clientY,
              startPanX: hit.node.x,
              startPanY: hit.node.y,
              moved: false,
            };
          } else {
            draggingRef.current = {
              mode: 'pan',
              node: hit.node ?? undefined,
              downNode: hit.node ?? null,
              startX: e.clientX,
              startY: e.clientY,
              startPanX: panRef.current.x,
              startPanY: panRef.current.y,
              moved: false,
            };
          }
        }}
        onPointerMove={(e) => {
          const drag = draggingRef.current;
          if (drag.mode === 'node' && drag.node) {
            const dx = e.clientX - drag.startX;
            const dy = e.clientY - drag.startY;
            if (!drag.moved && Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) {
              return;
            }
            drag.moved = true;
            const { effScale } = getWorldTransform();
            const denom = Math.max(0.2, effScale * burstEaseRef.current);
            drag.node.x = drag.startPanX + dx / denom;
            drag.node.y = drag.startPanY + dy / denom;
            redrawRef.current();
            return;
          }
          if (drag.mode === 'pan') {
            const dx = e.clientX - drag.startX;
            const dy = e.clientY - drag.startY;
            if (!drag.moved && Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) {
              return;
            }
            drag.moved = true;
            panRef.current = { x: drag.startPanX + dx, y: drag.startPanY + dy };
            redrawRef.current();
            return;
          }

          const hit = hitTest(e.clientX, e.clientY);
          hoveredIdRef.current = hit.node?.id ?? null;
          hoveredEdgeRef.current = hit.edge;
          if (hit.node) {
            setHoverInfo({
              kind: hit.node.kind === 'cross' ? 'cross' : 'node',
              label:
                hit.node.kind === 'cross'
                  ? `${hit.node.crossLink?.targetLabel}（点击跨世界前往）`
                  : hit.node.label,
              x: hit.x,
              y: hit.y,
            });
          } else if (hit.edge) {
            const fromTitle = layout.byId.get(hit.edge.from)?.label ?? '';
            const toTitle = layout.byId.get(hit.edge.to)?.label ?? '';
            setHoverInfo({
              kind: 'edge',
              label: `${fromTitle} — ${hit.edge.label} → ${toTitle}`,
              x: hit.x,
              y: hit.y,
            });
          } else {
            setHoverInfo((prev) => (prev.kind === null ? prev : { kind: null, x: 0, y: 0 }));
          }
          redrawRef.current();
        }}
        onPointerUp={(e) => {
          const drag = draggingRef.current;
          try {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          } catch {
            // Ignore pointer capture release errors on synthetic pointers
          }
          lastPointerUpTsRef.current = performance.now();
          if (!drag.moved) {
            const hitNode = drag.downNode ?? hitTest(e.clientX, e.clientY).node;
            if (!activateHitNode(hitNode)) {
              onClearSelection?.();
            }
          }
          draggingRef.current.mode = null;
          draggingRef.current.downNode = null;
          draggingRef.current.moved = false;
        }}
        onPointerCancel={() => {
          draggingRef.current.mode = null;
          draggingRef.current.downNode = null;
          draggingRef.current.moved = false;
        }}
        onClick={(e) => {
          if (performance.now() - lastPointerUpTsRef.current < 150) return;
          const hit = hitTest(e.clientX, e.clientY);
          if (!activateHitNode(hit.node)) {
            onClearSelection?.();
          }
        }}
        onWheel={(e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.1 : 0.9;
          const next = Math.min(2.2, Math.max(0.55, Number((zoomRef.current * factor).toFixed(2))));
          zoomRef.current = next;
          onZoomChange?.(next);
          redrawRef.current();
        }}
      />

      {hoverInfo.kind === 'edge' && hoverInfo.label && (
        <div
          className="pointer-events-none absolute z-20 -translate-y-8 rounded-full border border-[#e4b363]/55 bg-[#0b0f1a]/94 px-3 py-1 text-[12px] text-[#fae5b8] shadow-lg"
          style={{ left: hoverInfo.x + 12, top: hoverInfo.y }}
        >
          {hoverInfo.label}
        </div>
      )}
    </div>
  );
}
