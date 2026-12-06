import type { WorldId } from '@starlight/schema';

interface DualWorldRadarSvgProps {
  scores: Record<string, number>;
  primaryLabel?: string;
  compareScores?: Record<string, number>;
  compareLabel?: string;
}

const AXES: Array<{ key: string; label: string; world: WorldId; angleDeg: number }> = [
  { key: 'existentialism', label: '存在主义', world: 'sky', angleDeg: -90 },
  { key: 'nihilism', label: '虚无主义', world: 'sky', angleDeg: -30 },
  { key: 'positive-psychology', label: '积极心理', world: 'sea', angleDeg: 30 },
  { key: 'psychoanalysis', label: '精神分析', world: 'sea', angleDeg: 90 },
  { key: 'behaviorism', label: '行为主义', world: 'sea', angleDeg: 150 },
  { key: 'stoicism', label: '斯多葛', world: 'sky', angleDeg: 210 },
];

export function DualWorldRadarSvg({
  scores,
  primaryLabel = '我的坐标',
  compareScores,
  compareLabel = '好友坐标',
}: DualWorldRadarSvgProps) {
  const cx = 190;
  const cy = 160;
  const maxR = 104;

  const mapScores = (src: Record<string, number>) =>
    AXES.map((ax) => {
      const val = Math.max(10, Math.min(100, src[ax.key] ?? 50));
      const r = (val / 100) * maxR;
      const rad = (ax.angleDeg * Math.PI) / 180;
      return {
        ...ax,
        score: val,
        x: cx + Math.cos(rad) * r,
        y: cy + Math.sin(rad) * r,
        rimX: cx + Math.cos(rad) * maxR,
        rimY: cy + Math.sin(rad) * maxR,
        lblX: cx + Math.cos(rad) * (maxR + 32),
        lblY: cy + Math.sin(rad) * (maxR + 24),
      };
    });

  const polygonPoints = mapScores(scores);
  const pointsAttr = polygonPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const comparePoints = compareScores ? mapScores(compareScores) : null;
  const compareAttr = comparePoints
    ? comparePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    : '';

  return (
    <div className="w-full max-w-[380px]">
      <svg
        viewBox="0 0 380 320"
        role="img"
        aria-label="六大主义双界共鸣雷达图"
        className="h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="radar-fill-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D9A441" stopOpacity="0.42" />
            <stop offset="50%" stopColor="#E8C47A" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#9A7432" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="radar-horizon" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#D9A441" stopOpacity="0" />
            <stop offset="50%" stopColor="#F2DCA8" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#D9A441" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizon boundary */}
        <line
          x1={32}
          y1={cy}
          x2={348}
          y2={cy}
          stroke="url(#radar-horizon)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Concentric rings */}
        {[0.33, 0.66, 1].map((frac) => {
          const ringPts = AXES.map((ax) => {
            const rad = (ax.angleDeg * Math.PI) / 180;
            return `${(cx + Math.cos(rad) * maxR * frac).toFixed(1)},${(cy + Math.sin(rad) * maxR * frac).toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={frac}
              points={ringPts}
              fill="none"
              stroke={frac === 1 ? 'rgba(217,164,65,0.34)' : 'rgba(217,164,65,0.16)'}
              strokeWidth="1"
            />
          );
        })}

        {/* Spokes */}
        {polygonPoints.map((p) => (
          <line
            key={`spoke-${p.key}`}
            x1={cx}
            y1={cy}
            x2={p.rimX}
            y2={p.rimY}
            stroke="rgba(217,164,65,0.25)"
            strokeWidth="1"
          />
        ))}

        {/* Friend Comparison Polygon (if present) */}
        {comparePoints && (
          <polygon
            points={compareAttr}
            fill="rgba(245, 241, 230, 0.08)"
            stroke="#F5F1E6"
            strokeDasharray="5 4"
            strokeWidth="1.8"
          />
        )}

        {/* Primary Resonance Polygon */}
        <polygon
          points={pointsAttr}
          fill="url(#radar-fill-grad)"
          stroke="#F2DCA8"
          strokeWidth="2"
        />

        {/* Vertices & Labels */}
        {polygonPoints.map((p) => (
          <g key={p.key}>
            <circle cx={p.x} cy={p.y} r="4.2" fill="#D9A441" stroke="#F5F1E6" strokeWidth="1.4" />
            <text
              x={p.lblX}
              y={p.lblY}
              fill={p.world === 'sky' ? '#E8C47A' : '#F5F1E6'}
              fontSize="14"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              {p.label} {p.score}
            </text>
          </g>
        ))}
      </svg>

      {comparePoints && (
        <div className="mt-2 flex items-center justify-center gap-5 text-[14px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-gold)]" />
            <span>{primaryLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[var(--text-ivory)]" />
            <span>{compareLabel}</span>
          </span>
        </div>
      )}
    </div>
  );
}
