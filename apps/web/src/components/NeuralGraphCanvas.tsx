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
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    moved: boolean;
  }>({ mode: null, startX: 0, startY: 0, startPanX: 0, startPanY: 0, moved: false });
  const hoveredIdRef = useRef<string | null>(null);
  const focusedNodeIdRef = useRef<string | null>(null);
  const hoveredEdgeRef = useRef<GraphEdge | null>(null);
  const burstStartRef = useRef<number>(performance.now());
  const redrawRef = useRef<() => void>(() => {});

  useEffect(() => {
    focusedNodeIdRef.current = null;
  }, [centerId]);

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
        r: n.ring === 1 ? 11 : n.ring === 2 ? 10 : 9,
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
        const cx = src.x + Math.cos(rad) * 320;
        const cy = src.y + Math.sin(rad) * 195;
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

  // Burst entrance animation on ism mount
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [centerId]);

  const sprites = useMemo(() => {
    if (typeof document === 'undefined') return null;
    return {
      amber: createGlowSprite('228, 179, 99', 160),
      softBlue: createGlowSprite('138, 176, 232', 120),
      cyan: createGlowSprite('92, 225, 230', 150),
      mint: createGlowSprite('110, 243, 214', 120),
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

  // Compute responsive viewport center & fit scale so 1920x1080 and 1366x640 both frame cleanly
  const getWorldTransform = () => {
    const usableW = Math.max(320, size.width - leftInsetPx - rightInsetPx);
    const usableH = Math.max(240, size.height - 96);
    const baseFit = Math.min(usableW / 1140, usableH / 880, 1.06);
    const effScale = Math.max(0.45, baseFit * zoomRef.current);
    const cx = leftInsetPx + usableW / 2 + panRef.current.x;
    const cy = size.height / 2 + 6 + panRef.current.y;
    return { effScale, cx, cy, baseFit };
  };

  const transformParams = useMemo(
    () => getWorldTransform(),
    [size, leftInsetPx, rightInsetPx, zoomMultiplier, resetCounter],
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

      const isSea = world === 'sea';

      // Ambient star dust / plankton
      for (const d of bgDust) {
        ctx.beginPath();
        ctx.arc(d.nx * w, d.ny * h, d.r, 0, Math.PI * 2);
        if (isSea) {
          ctx.fillStyle = `rgba(92, 225, 230, ${d.a})`;
        } else {
          ctx.fillStyle = d.warm
            ? `rgba(228, 179, 99, ${d.a})`
            : `rgba(220, 232, 250, ${d.a})`;
        }
        ctx.fill();
      }

      // Faint orbital rings
      for (const rVal of [158, 274, 392]) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rVal * effScale * burstEase, 0, Math.PI * 2);
        ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.08)' : 'rgba(180, 200, 235, 0.065)';
        ctx.lineWidth = 1;
        if (rVal === 392) ctx.setLineDash([3, 6]);
        ctx.stroke();
        ctx.restore();
      }

      const posOf = (ln: LayoutNode) => ({
        x: cx + ln.x * effScale * burstEase,
        y: cy + ln.y * effScale * burstEase,
      });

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

      // Edges
      for (const e of edges) {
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

        ctx.save();
        if (dimFilter) ctx.globalAlpha = 0.08;
        ctx.beginPath();
        if (isSea) {
          const mx = (pa.x + pb.x) / 2;
          const my = (pa.y + pb.y) / 2 + (e.kind === 'related' ? -18 : 14) * effScale;
          ctx.moveTo(pa.x, pa.y);
          ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        } else {
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
        }
        if (e.kind === 'related') {
          ctx.setLineDash([5 * effScale, 5 * effScale]);
        }
        if (isSelEdge || isHovEdge) {
          ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.90)' : 'rgba(228, 179, 99, 0.88)';
          ctx.lineWidth = 1.9 * effScale;
        } else if (selectedNodeId) {
          ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.08)' : 'rgba(164, 186, 224, 0.09)';
          ctx.lineWidth = 1 * effScale;
        } else {
          const bothLit =
            (a.kind === 'center' || Boolean(visitedNodeIds[a.id])) &&
            (b.kind === 'center' || Boolean(visitedNodeIds[b.id]));
          if (e.kind === 'related' && !bothLit) {
            ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.15)' : 'rgba(168, 190, 228, 0.15)';
            ctx.lineWidth = 1.0 * effScale;
          } else {
            ctx.strokeStyle = bothLit
              ? isSea
                ? 'rgba(92, 225, 230, 0.42)'
                : 'rgba(228, 179, 99, 0.38)'
              : isSea
                ? 'rgba(92, 225, 230, 0.24)'
                : 'rgba(176, 196, 232, 0.24)';
            ctx.lineWidth = (bothLit ? 1.45 : 1.05) * effScale;
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // Recommended reading path trail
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
          ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.55)' : 'rgba(228, 179, 99, 0.56)';
          ctx.lineWidth = 2.1 * effScale;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Cross-world star bridge
      for (const ln of layout.list) {
        if (ln.kind !== 'cross' || !ln.crossLink) continue;
        const src = layout.byId.get(ln.crossLink.fromNodeId);
        if (!src) continue;
        const ps = posOf(src);
        const pt = posOf(ln);
        const isHov = hoveredIdRef.current === ln.id;

        ctx.save();
        ctx.globalAlpha = selectedNodeId ? 0.35 : 0.94;
        ctx.beginPath();
        ctx.moveTo(ps.x, ps.y);
        ctx.quadraticCurveTo(
          (ps.x + pt.x) / 2 + 22 * effScale,
          (ps.y + pt.y) / 2 - 12 * effScale,
          pt.x,
          pt.y,
        );
        ctx.setLineDash([6 * effScale, 5 * effScale]);
        ctx.strokeStyle = isSea ? 'rgba(228, 179, 99, 0.78)' : 'rgba(92, 225, 230, 0.76)';
        ctx.lineWidth = (isHov ? 2.2 : 1.6) * effScale;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.drawImage(
          isSea ? sprites.amber : sprites.cyan,
          pt.x - 32 * effScale,
          pt.y - 32 * effScale,
          64 * effScale,
          64 * effScale,
        );
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (isHov ? 8 : 6.5) * effScale, 0, Math.PI * 2);
        ctx.fillStyle = isSea ? '#e4b363' : '#5ce1e6';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.2 * effScale;
        ctx.stroke();

        ctx.font = `500 ${Math.max(13, Math.round(13 * effScale))}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = isSea ? '#fae0aa' : '#80ecef';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`↗ ${ln.label}`, pt.x + 12 * effScale, pt.y - 6 * effScale);
        ctx.font = `400 ${Math.max(13, Math.round(13 * effScale))}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = isSea ? 'rgba(250, 224, 170, 0.78)' : 'rgba(128, 236, 239, 0.78)';
        ctx.fillText(
          `跨世界星桥 · ${ln.crossLink.targetWorld === 'sea' ? '深海世界' : '星空世界'}`,
          pt.x + 12 * effScale,
          pt.y + 13 * effScale,
        );
        ctx.restore();
      }

      // Occupied label bounding boxes for collision avoidance across zoom levels
      const isDistant = zoomRef.current < 0.8;
      const occupiedLabelBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
      const claimLabelBox = (
        lx: number,
        ly: number,
        tw: number,
        th: number,
        align: CanvasTextAlign,
        force: boolean,
      ) => {
        const x1 = align === 'left' ? lx - 3 : align === 'right' ? lx - tw - 3 : lx - tw / 2 - 3;
        const x2 = x1 + tw + 6;
        const y1 = ly - th / 2 - 2;
        const y2 = ly + th / 2 + 2;
        if (!force) {
          for (const b of occupiedLabelBoxes) {
            if (!(x2 < b.x1 || x1 > b.x2 || y2 < b.y1 || y1 > b.y2)) return false;
          }
        }
        occupiedLabelBoxes.push({ x1, y1, x2, y2 });
        return true;
      };

      // Draw center & knowledge nodes
      for (const ln of layout.list) {
        if (ln.kind === 'cross') continue;
        const p = posOf(ln);

        if (ln.kind === 'center') {
          ctx.save();
          ctx.drawImage(
            isSea ? sprites.cyan : sprites.amber,
            p.x - 84 * effScale,
            p.y - 84 * effScale,
            168 * effScale,
            168 * effScale,
          );
          ctx.beginPath();
          ctx.arc(p.x, p.y, 25 * effScale, 0, Math.PI * 2);
          ctx.fillStyle = isSea ? 'rgba(92, 225, 230, 0.16)' : 'rgba(228, 179, 99, 0.16)';
          ctx.fill();
          ctx.strokeStyle = isSea ? 'rgba(92, 225, 230, 0.75)' : 'rgba(228, 179, 99, 0.75)';
          ctx.lineWidth = 1.5 * effScale;
          ctx.stroke();

          if (isSea) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 9 * effScale, 0, Math.PI * 2);
            ctx.fillStyle = '#c5fbff';
            ctx.fill();
          } else {
            drawStarBurst(ctx, p.x, p.y, 13 * effScale, 5 * effScale, 4);
            ctx.fillStyle = '#f8e3b8';
            ctx.fill();
          }

          const centerFontSize = Math.max(18, Math.round(18 * effScale));
          ctx.font = `700 ${centerFontSize}px "Noto Serif SC", serif`;
          ctx.fillStyle = '#f5f2eb';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const ctw = ctx.measureText(ln.label).width;
          claimLabelBox(p.x, p.y + 39 * effScale, ctw, centerFontSize + 4, 'center', true);
          ctx.fillText(ln.label, p.x, p.y + 30 * effScale);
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

        const alpha = !visibleByFilter
          ? 0.12
          : isSelected || isHovered || isFocused
            ? 1
            : isNeighbor
              ? 1
              : 0.34;

        ctx.save();
        ctx.globalAlpha = alpha;

        const r = ln.r * effScale * (isHovered || isFocused ? 1.15 : 1);
        if (isSelected || isHovered || isFocused) {
          ctx.drawImage(
            isSea ? sprites.cyan : sprites.amber,
            p.x - 62 * effScale,
            p.y - 62 * effScale,
            124 * effScale,
            124 * effScale,
          );
        } else if (isLit) {
          ctx.drawImage(
            isSea ? sprites.mint : sprites.amber,
            p.x - 36 * effScale,
            p.y - 36 * effScale,
            72 * effScale,
            72 * effScale,
          );
        } else {
          ctx.drawImage(
            sprites.softBlue,
            p.x - 24 * effScale,
            p.y - 24 * effScale,
            48 * effScale,
            48 * effScale,
          );
        }

        if (isSelected || isFocused) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + (isFocused ? 11 : 9) * effScale, 0, Math.PI * 2);
          ctx.strokeStyle = isFocused
            ? '#ffffff'
            : isSea
              ? 'rgba(92, 225, 230, 0.85)'
              : 'rgba(228, 179, 99, 0.85)';
          ctx.lineWidth = (isFocused ? 2 : 1.5) * effScale;
          ctx.stroke();
        }

        const fill = isSelected
          ? '#fde6b6'
          : isLit
            ? isSea
              ? '#72f2e8'
              : '#e4b363'
            : isSea
              ? '#18374f'
              : '#2a3750';
        const stroke = isSelected
          ? '#ffffff'
          : isLit
            ? isSea
              ? '#d4ffff'
              : '#f6dfb0'
            : 'rgba(176, 198, 232, 0.55)';

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = (isLit || isSelected ? 1.5 : 1.1) * effScale;

        if (n.type === 'concept') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (n.type === 'figure') {
          drawRoundedRect(ctx, p.x - r * 0.9, p.y - r * 0.9, r * 1.8, r * 1.8, 4 * effScale);
          ctx.fill();
          ctx.stroke();
        } else if (n.type === 'book') {
          drawDiamond(ctx, p.x, p.y, r * 1.15);
          ctx.fill();
          ctx.stroke();
        } else {
          drawRoundedRect(ctx, p.x - r * 1.05, p.y - r * 0.75, r * 2.1, r * 1.5, 2.5 * effScale);
          ctx.fill();
          ctx.stroke();
        }

        if (isLit) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.3 * effScale, 0, Math.PI * 2);
          ctx.fillStyle = '#fffaf0';
          ctx.fill();
        }

        if (n.videos.length > 0) {
          const bx = p.x + r * 0.95;
          const by = p.y + r * 0.85;
          ctx.beginPath();
          ctx.arc(bx, by, 5.1 * effScale, 0, Math.PI * 2);
          ctx.fillStyle = '#0c1322';
          ctx.fill();
          ctx.strokeStyle = isLit ? '#e4b363' : 'rgba(185, 195, 212, 0.75)';
          ctx.lineWidth = 1 * effScale;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx - 1.5 * effScale, by - 2.3 * effScale);
          ctx.lineTo(bx + 2.4 * effScale, by);
          ctx.lineTo(bx - 1.5 * effScale, by + 2.3 * effScale);
          ctx.closePath();
          ctx.fillStyle = isLit ? '#e4b363' : '#c9d4e8';
          ctx.fill();
        }

        const stepNum = highlightPath && !selectedNodeId ? stepIndexMap.get(n.id) : undefined;
        if (stepNum) {
          const sx = p.x - r * 1.15;
          const sy = p.y - r * 1.05;
          ctx.beginPath();
          ctx.arc(sx, sy, 7.2 * effScale, 0, Math.PI * 2);
          ctx.fillStyle = '#18130a';
          ctx.fill();
          ctx.strokeStyle = '#e4b363';
          ctx.lineWidth = 1.1 * effScale;
          ctx.stroke();
          ctx.font = `700 ${Math.round(9.5 * effScale)}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#f8dea8';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(stepNum), sx, sy + 0.5 * effScale);
        }

        // Zoom-level LOD + collision-avoided node labels (>= 13px Chinese floor)
        const priorityShow = isSelected || isHovered || isFocused;
        if (!isDistant || priorityShow) {
          const normAng = ((ln.angleDeg % 360) + 360) % 360;
          let align: CanvasTextAlign = 'center';
          let lx = p.x;
          let ly = p.y + r + 12 * effScale;
          if (normAng > 290 || normAng < 70) {
            align = 'left';
            lx = p.x + r + 9 * effScale;
            ly = p.y;
          } else if (normAng > 110 && normAng < 250) {
            align = 'right';
            lx = p.x - r - 9 * effScale;
            ly = p.y;
          } else if (normAng >= 250 && normAng <= 290) {
            align = 'center';
            lx = p.x;
            ly = p.y - r - 12 * effScale;
          }

          const fSize = Math.max(
            13,
            Math.round((isSelected || isFocused ? 15 : ln.ring === 1 ? 14 : 13) * effScale),
          );
          ctx.font = `${priorityShow || isLit ? 600 : 400} ${fSize}px "Noto Sans SC", sans-serif`;
          const tw = ctx.measureText(n.title).width;
          if (claimLabelBox(lx, ly, tw, fSize + 2, align, priorityShow)) {
            ctx.textAlign = align;
            ctx.textBaseline = 'middle';
            ctx.lineWidth = 3 * effScale;
            ctx.strokeStyle = 'rgba(5, 8, 16, 0.88)';
            ctx.strokeText(n.title, lx, ly);
            ctx.fillStyle = priorityShow ? '#fff6e0' : isLit ? '#f3ecd8' : '#b7c4da';
            ctx.fillText(n.title, lx, ly);
          }
        }

        ctx.restore();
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

  // Hit-testing with d3-quadtree
  const hitTest = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { node: null as LayoutNode | null, edge: null as GraphEdge | null, x: 0, y: 0 };
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const { effScale, cx, cy } = getWorldTransform();

    const qt = quadtree<LayoutNode>()
      .x((d) => cx + d.x * effScale)
      .y((d) => cy + d.y * effScale)
      .addAll(layout.list);

    const hitRadius = 22 * Math.max(0.8, effScale);
    const found = qt.find(mx, my, hitRadius);
    if (found && found.kind !== 'center') {
      return { node: found, edge: null, x: mx, y: my };
    }

    // Distance to edges for hover relation tooltip
    let closestEdge: GraphEdge | null = null;
    let bestDist = 10;
    for (const e of edges) {
      if (!e.label) continue;
      const a = layout.byId.get(e.from);
      const b = layout.byId.get(e.to);
      if (!a || !b) continue;
      const ax = cx + a.x * effScale;
      const ay = cy + a.y * effScale;
      const bx = cx + b.x * effScale;
      const by = cy + b.y * effScale;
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
            const curIdx = visible.findIndex((ln) => ln.id === (focusedNodeIdRef.current ?? selectedNodeId));
            const nextIdx =
              curIdx === -1
                ? e.shiftKey
                  ? visible.length - 1
                  : 0
                : (curIdx + step + visible.length) % visible.length;
            focusedNodeIdRef.current = visible[nextIdx].id;
            redrawRef.current();
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            const curIdx = visible.findIndex((ln) => ln.id === (focusedNodeIdRef.current ?? selectedNodeId));
            const nextIdx = curIdx <= 0 ? visible.length - 1 : curIdx - 1;
            focusedNodeIdRef.current = visible[nextIdx].id;
            redrawRef.current();
          } else if (e.key === 'Enter' && focusedNodeIdRef.current) {
            e.preventDefault();
            const hit = layout.byId.get(focusedNodeIdRef.current);
            if (hit?.node) onSelectNode?.(hit.node);
          } else if (e.key === 'Escape') {
            focusedNodeIdRef.current = null;
            redrawRef.current();
            onClearSelection?.();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          if (focusedNodeIdRef.current) {
            focusedNodeIdRef.current = null;
            redrawRef.current();
          }
        }}
        onPointerDown={(e) => {
          const hit = hitTest(e.clientX, e.clientY);
          e.currentTarget.setPointerCapture(e.pointerId);
          if (hit.node && hit.node.kind === 'node') {
            draggingRef.current = {
              mode: 'node',
              node: hit.node,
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
            if (Math.hypot(dx, dy) > 4) drag.moved = true;
            const { effScale } = getWorldTransform();
            drag.node.x = drag.startPanX + dx / effScale;
            drag.node.y = drag.startPanY + dy / effScale;
            redrawRef.current();
            return;
          }
          if (drag.mode === 'pan') {
            const dx = e.clientX - drag.startX;
            const dy = e.clientY - drag.startY;
            if (Math.hypot(dx, dy) > 4) drag.moved = true;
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
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
          if (!drag.moved) {
            const hit = hitTest(e.clientX, e.clientY);
            if (hit.node?.kind === 'node' && hit.node.node) {
              onSelectNode?.(hit.node.node);
            } else if (hit.node?.kind === 'cross' && hit.node.crossLink) {
              onCrossWorldClick?.(hit.node.crossLink);
            } else if (!hit.node) {
              onClearSelection?.();
            }
          }
          draggingRef.current.mode = null;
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
