import type { IsmData, KnowledgeNode, NodeType, WorldId } from '@starlight/schema';

export interface IsmClusterConfig {
  id: string;
  world: WorldId;
  center: [number, number, number];
  accent: string;
  glow: string;
  subtitle: string;
}

export const ISM_CLUSTER_CONFIG: Record<string, IsmClusterConfig> = {
  stoicism: {
    id: 'stoicism',
    world: 'sky',
    center: [-54, 42, -14],
    accent: '#D9A441',
    glow: '#F2DCA8',
    subtitle: '哲学天穹 · 古典秩序',
  },
  existentialism: {
    id: 'existentialism',
    world: 'sky',
    center: [0, 62, 10],
    accent: '#E8C47A',
    glow: '#F2DCA8',
    subtitle: '哲学天穹 · 自由眩晕',
  },
  nihilism: {
    id: 'nihilism',
    world: 'sky',
    center: [54, 42, -16],
    accent: '#9A7432',
    glow: '#E8C47A',
    subtitle: '哲学天穹 · 静夜星岭',
  },
  behaviorism: {
    id: 'behaviorism',
    world: 'sea',
    center: [-52, -24, 14],
    accent: '#D9A441',
    glow: '#F2DCA8',
    subtitle: '0–50m 浅滩 · 可观测行为',
  },
  'positive-psychology': {
    id: 'positive-psychology',
    world: 'sea',
    center: [52, -38, 12],
    accent: '#E8C47A',
    glow: '#F2DCA8',
    subtitle: '50–200m 阳光层 · 蓬勃心流',
  },
  psychoanalysis: {
    id: 'psychoanalysis',
    world: 'sea',
    center: [0, -68, -10],
    accent: '#9A7432',
    glow: '#E8C47A',
    subtitle: '1000m+ 深海 · 无意识冰山',
  },
};

const HISTORICAL_YEAR_OVERRIDES: Record<string, number> = {
  // Stoicism
  'stoicism:figure:zeno-of-citium': -300,
  'stoicism:concept:virtue-as-sole-good': -300,
  'stoicism:concept:logos-and-nature': -280,
  'stoicism:figure:chrysippus': -240,
  'stoicism:concept:preferred-indifferents': -240,
  'stoicism:concept:oikeiosis-cosmopolitanism': -220,
  'stoicism:book:on-anger': 45,
  'stoicism:book:on-the-shortness-of-life': 49,
  'stoicism:figure:seneca': 55,
  'stoicism:book:letters-from-a-stoic': 65,
  'stoicism:concept:premeditatio-malorum': 65,
  'stoicism:concept:memento-mori': 65,
  'stoicism:figure:musonius-rufus': 75,
  'stoicism:book:discourses': 108,
  'stoicism:figure:epictetus': 115,
  'stoicism:concept:dichotomy-of-control': 125,
  'stoicism:book:enchiridion': 125,
  'stoicism:concept:apatheia': 130,
  'stoicism:figure:marcus-aurelius': 170,
  'stoicism:book:meditations': 175,
  'stoicism:article:sep-stoicism': 2023,
  'stoicism:article:sep-epictetus': 2024,
  'stoicism:article:sep-seneca': 2024,
  'stoicism:article:sep-marcus-aurelius': 2025,

  // Nihilism
  'nihilism:figure:gorgias': -430,
  'nihilism:concept:epistemological-nihilism': -420,
  'nihilism:figure:friedrich-jacobi': 1799,
  'nihilism:figure:arthur-schopenhauer': 1818,
  'nihilism:book:world-as-will-and-representation': 1818,
  'nihilism:concept:cosmic-indifference': 1819,
  'nihilism:figure:ivan-turgenev': 1862,
  'nihilism:book:fathers-and-sons': 1862,
  'nihilism:concept:existential-nihilism': 1862,
  'nihilism:figure:friedrich-nietzsche': 1882,
  'nihilism:book:gay-science': 1882,
  'nihilism:concept:death-of-god': 1882,
  'nihilism:concept:eternal-recurrence': 1882,
  'nihilism:book:on-the-genealogy-of-morality': 1887,
  'nihilism:concept:active-vs-passive-nihilism': 1887,
  'nihilism:concept:meaning-crisis': 1888,
  'nihilism:figure:emil-cioran': 1934,
  'nihilism:book:on-the-heights-of-despair': 1934,
  'nihilism:book:ethics-inventing-right-and-wrong': 1977,
  'nihilism:concept:moral-nihilism': 1977,
  'nihilism:article:iep-nihilism': 2021,
  'nihilism:article:sep-moral-anti-realism': 2022,
  'nihilism:article:sep-life-meaning': 2023,
  'nihilism:article:sep-schopenhauer': 2024,

  // Existentialism
  'existentialism:book:fear-and-trembling': 1843,
  'existentialism:figure:kierkegaard': 1844,
  'existentialism:concept:angst': 1844,
  'existentialism:concept:subjectivity': 1846,
  'existentialism:figure:nietzsche': 1885,
  'existentialism:figure:heidegger': 1927,
  'existentialism:book:being-and-time': 1927,
  'existentialism:concept:being-towards-death': 1927,
  'existentialism:figure:camus': 1942,
  'existentialism:book:myth-of-sisyphus': 1942,
  'existentialism:concept:absurd': 1942,
  'existentialism:book:being-and-nothingness': 1943,
  'existentialism:concept:bad-faith': 1943,
  'existentialism:concept:radical-freedom': 1943,
  'existentialism:figure:sartre': 1946,
  'existentialism:book:existentialism-is-a-humanism': 1946,
  'existentialism:concept:existence-precedes-essence': 1946,
  'existentialism:figure:beauvoir': 1949,
  'existentialism:book:the-second-sex': 1949,
  'existentialism:concept:the-other': 1949,
  'existentialism:article:sep-existentialism': 2023,
  'existentialism:article:sep-sartre': 2024,
  'existentialism:article:sep-camus': 2024,
  'existentialism:article:sep-kierkegaard': 2025,

  // Psychoanalysis
  'psychoanalysis:figure:sigmund-freud': 1899,
  'psychoanalysis:book:interpretation-of-dreams': 1900,
  'psychoanalysis:concept:dream-work': 1900,
  'psychoanalysis:concept:transference': 1912,
  'psychoanalysis:concept:unconscious': 1915,
  'psychoanalysis:book:ego-and-the-id': 1923,
  'psychoanalysis:concept:id-ego-superego': 1923,
  'psychoanalysis:concept:anxiety': 1926,
  'psychoanalysis:book:civilization-and-its-discontents': 1930,
  'psychoanalysis:figure:anna-freud': 1936,
  'psychoanalysis:book:ego-and-mechanisms-of-defense': 1936,
  'psychoanalysis:concept:defense-mechanisms': 1936,
  'psychoanalysis:figure:melanie-klein': 1932,
  'psychoanalysis:figure:jacques-lacan': 1953,
  'psychoanalysis:figure:carl-jung': 1959,
  'psychoanalysis:book:archetypes-collective-unconscious': 1959,
  'psychoanalysis:concept:collective-unconscious': 1959,
  'psychoanalysis:figure:donald-winnicott': 1971,
  'psychoanalysis:book:playing-and-reality': 1971,
  'psychoanalysis:concept:object-relations': 1971,
  'psychoanalysis:article:apa-psychoanalysis': 2022,
  'psychoanalysis:article:sep-lacan': 2023,
  'psychoanalysis:article:sep-dreams': 2024,
  'psychoanalysis:article:sep-self-deception': 2025,

  // Behaviorism
  'behaviorism:figure:edward-thorndike': 1911,
  'behaviorism:book:animal-intelligence': 1911,
  'behaviorism:concept:law-of-effect': 1911,
  'behaviorism:figure:john-watson': 1913,
  'behaviorism:article:watson-1913-manifesto': 1913,
  'behaviorism:book:behaviorism-watson': 1924,
  'behaviorism:figure:ivan-pavlov': 1927,
  'behaviorism:book:conditioned-reflexes': 1927,
  'behaviorism:concept:classical-conditioning': 1927,
  'behaviorism:concept:stimulus-generalization': 1927,
  'behaviorism:figure:bf-skinner': 1938,
  'behaviorism:book:behavior-of-organisms': 1938,
  'behaviorism:concept:operant-conditioning': 1938,
  'behaviorism:concept:extinction-and-shaping': 1938,
  'behaviorism:figure:edward-tolman': 1948,
  'behaviorism:article:tolman-cognitive-maps': 1948,
  'behaviorism:concept:reinforcement-schedules': 1957,
  'behaviorism:concept:radical-behaviorism': 1971,
  'behaviorism:book:beyond-freedom-and-dignity': 1971,
  'behaviorism:figure:albert-bandura': 1977,
  'behaviorism:book:social-learning-theory': 1977,
  'behaviorism:concept:observational-learning': 1977,
  'behaviorism:article:sep-behaviorism': 2023,
  'behaviorism:article:apa-behaviorism': 2024,

  // Positive Psychology
  'positive-psychology:figure:ed-diener': 1984,
  'positive-psychology:concept:self-determination': 1985,
  'positive-psychology:figure:mihaly-csikszentmihalyi': 1990,
  'positive-psychology:book:flow-book': 1990,
  'positive-psychology:concept:flow': 1990,
  'positive-psychology:figure:martin-seligman': 1991,
  'positive-psychology:book:learned-optimism-book': 1991,
  'positive-psychology:concept:learned-optimism': 1991,
  'positive-psychology:article:seligman-csikszentmihalyi-2000': 2000,
  'positive-psychology:figure:barbara-fredrickson': 2001,
  'positive-psychology:concept:broaden-and-build': 2001,
  'positive-psychology:article:fredrickson-2001-broaden-build': 2001,
  'positive-psychology:concept:resilience': 2001,
  'positive-psychology:figure:christopher-peterson': 2004,
  'positive-psychology:book:character-strengths-virtues': 2004,
  'positive-psychology:concept:character-strengths': 2004,
  'positive-psychology:figure:carol-dweck': 2006,
  'positive-psychology:book:mindset': 2006,
  'positive-psychology:concept:growth-mindset': 2006,
  'positive-psychology:book:positivity': 2009,
  'positive-psychology:book:flourish': 2011,
  'positive-psychology:concept:perma-model': 2011,
  'positive-psychology:article:sep-well-being': 2022,
  'positive-psychology:article:apa-positive-psychology': 2024,
};

export interface TimelineEra {
  id: string;
  label: string;
  shortLabel: string;
  startYear: number;
  endYear: number;
}

export const TIMELINE_ERAS: TimelineEra[] = [
  { id: 'antiquity', label: '古典先哲时期', shortLabel: '古典', startYear: -450, endYear: 185 },
  { id: 'nineteenth', label: '现代转型前夜', shortLabel: '19世纪', startYear: 186, endYear: 1899 },
  { id: 'early20', label: '潜意识与实验崛起', shortLabel: '1900–1939', startYear: 1900, endYear: 1939 },
  { id: 'mid20', label: '存在浪潮与结构', shortLabel: '1940–1969', startYear: 1940, endYear: 1969 },
  { id: 'late20', label: '意义重构与心流', shortLabel: '1970–1999', startYear: 1970, endYear: 1999 },
  { id: 'contemporary', label: '当代心智与综述', shortLabel: '2000–今', startYear: 2000, endYear: 2026 },
];

const SLIDER_KNOTS: Array<{ s: number; y: number }> = [
  { s: 0, y: -450 },
  { s: 18, y: 185 },
  { s: 36, y: 1899 },
  { s: 54, y: 1939 },
  { s: 72, y: 1969 },
  { s: 88, y: 1999 },
  { s: 100, y: 2026 },
];

export function sliderToYear(sliderValue: number): number {
  const s = Math.max(0, Math.min(100, sliderValue));
  for (let i = 0; i < SLIDER_KNOTS.length - 1; i++) {
    const a = SLIDER_KNOTS[i];
    const b = SLIDER_KNOTS[i + 1];
    if (s >= a.s && s <= b.s) {
      const ratio = (s - a.s) / (b.s - a.s);
      return Math.round(a.y + ratio * (b.y - a.y));
    }
  }
  return 2026;
}

export function yearToSlider(year: number): number {
  const y = Math.max(-450, Math.min(2026, year));
  for (let i = 0; i < SLIDER_KNOTS.length - 1; i++) {
    const a = SLIDER_KNOTS[i];
    const b = SLIDER_KNOTS[i + 1];
    if (y >= a.y && y <= b.y) {
      const ratio = (y - a.y) / (b.y - a.y);
      return Math.round(a.s + ratio * (b.s - a.s));
    }
  }
  return 100;
}

export function getEraForYear(year: number): TimelineEra {
  for (const era of TIMELINE_ERAS) {
    if (year <= era.endYear) return era;
  }
  return TIMELINE_ERAS[TIMELINE_ERAS.length - 1];
}

export function formatHistoricalYear(year: number): string {
  if (year < 0) return `公元前 ${Math.abs(year)} 年`;
  return `${year} 年`;
}

export interface UniverseNode {
  id: string;
  slug: string;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  title: string;
  enTitle: string;
  type: NodeType;
  position: [number, number, number];
  accent: string;
  historicalYear: number;
  rawNode: KnowledgeNode;
}

export interface UniverseHub {
  id: string; // ism:<ismId>
  ismId: string;
  title: string;
  enTitle: string;
  world: WorldId;
  subtitle: string;
  position: [number, number, number];
  accent: string;
  historicalYear: number;
  nodeCount: number;
}

export interface UniverseEdge {
  id: string;
  from: string;
  to: string;
  ismId: string;
  kind: 'belong' | 'related';
  label?: string;
  minYear: number;
}

export interface UniverseBridge {
  id: string;
  fromNodeId: string;
  fromIsmId: string;
  fromWorld: WorldId;
  targetWorld: WorldId;
  targetIsmId: string;
  targetNodeId: string;
  targetLabel: string;
  relation: string;
  reverseRelation?: string;
  isCrossWorld: boolean;
  bidirectional: boolean;
  fromPos: [number, number, number];
  toPos: [number, number, number];
  controlPos: [number, number, number];
  horizonPoint: [number, number, number] | null;
  horizonT: number;
  minYear: number;
}

export interface ArmillaryIsmMeta {
  ismId: string;
  shapeName: string;
  ringRadius: number;
  ringTiltX: number;
  ringTiltZ: number;
}

export const ARMILLARY_META: Record<string, ArmillaryIsmMeta> = {
  existentialism: {
    ismId: 'existentialism',
    shapeName: '一叶孤舟',
    ringRadius: 27,
    ringTiltX: 0.28,
    ringTiltZ: -0.18,
  },
  stoicism: {
    ismId: 'stoicism',
    shapeName: '石柱与天平',
    ringRadius: 26,
    ringTiltX: -0.22,
    ringTiltZ: 0.24,
  },
  nihilism: {
    ismId: 'nihilism',
    shapeName: '裂隙四角星',
    ringRadius: 26,
    ringTiltX: 0.34,
    ringTiltZ: 0.22,
  },
  psychoanalysis: {
    ismId: 'psychoanalysis',
    shapeName: '深海冰山',
    ringRadius: 27,
    ringTiltX: -0.24,
    ringTiltZ: -0.16,
  },
  behaviorism: {
    ismId: 'behaviorism',
    shapeName: '斯金纳箱阶梯',
    ringRadius: 26,
    ringTiltX: 0.24,
    ringTiltZ: 0.22,
  },
  'positive-psychology': {
    ismId: 'positive-psychology',
    shapeName: '生长之树',
    ringRadius: 26,
    ringTiltX: -0.2,
    ringTiltZ: -0.24,
  },
};

export interface ConstellationSegment {
  ismId: string;
  fromId: string;
  toId: string;
}

export interface UniverseGraphData {
  ismsById: Map<string, IsmData>;
  hubs: UniverseHub[];
  hubById: Map<string, UniverseHub>;
  nodes: UniverseNode[];
  nodesById: Map<string, UniverseNode>;
  edges: UniverseEdge[];
  constellationSegments: ConstellationSegment[];
  bridges: UniverseBridge[];
  bridgesById: Map<string, UniverseBridge>;
}

const CONSTELLATION_SHAPES: Record<
  string,
  { pts: Array<[number, number, number]>; strokes: Array<[number, number]> }
> = {
  // 一叶孤舟 (0-7 hull curve, 8-12 mast, 13-19 billowing sail, 20-23 wake stars)
  existentialism: {
    pts: [
      [-18, -3, 2], [-13, -8, 4], [-6, -11, 3], [0, -11, 0], [6, -11, -3], [13, -8, -4], [18, -3, -2], [10, -4, 1],
      [0, -9, 0], [0, -2, 1], [0, 5, 0], [0, 12, -1], [0, 18, 0],
      [3, 15, 2], [9, 10, 5], [13, 3, 6], [11, -2, 4], [4, -2, 2], [-6, 4, -5], [-10, 9, -6],
      [-15, 3, -4], [-21, -7, 5], [-10, -14, 2], [14, -14, -4],
    ],
    strokes: [
      [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
      [8, 9], [9, 10], [10, 11], [11, 12],
      [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 9],
      [12, 19], [19, 18], [18, 10],
    ],
  },
  // 石柱与天平 (0-7 vertical Doric shaft, 8-14 cross-beam, 15-19 left pan, 20-23 right pan)
  stoicism: {
    pts: [
      [-6, -14, 2], [6, -14, -2], [0, -14, 0], [0, -7, 1], [0, 0, 0], [0, 7, -1], [0, 14, 0], [-4, 12, 2],
      [-16, 10, 3], [-10, 10, 2], [-4, 10, 1], [4, 10, -1], [10, 10, -2], [16, 10, -3], [4, 12, -2],
      [-19, 2, 5], [-13, 2, 4], [-16, -4, 3], [-12, -4, 2], [-20, -4, 4],
      [13, 4, -4], [19, 4, -5], [16, -2, -3], [12, -2, -2],
    ],
    strokes: [
      [0, 2], [2, 1], [2, 3], [3, 4], [4, 5], [5, 6],
      [8, 9], [9, 10], [10, 6], [6, 11], [11, 12], [12, 13],
      [8, 15], [8, 16], [15, 19], [19, 18], [18, 16],
      [13, 20], [13, 21], [20, 23], [23, 22], [22, 21],
    ],
  },
  // 裂隙四角星 + 循环环 (0-11 outer/inner 4-pt star tips, 12-23 recurrence loop)
  nihilism: {
    pts: [
      [0, 18, 0], [5, 6, 3], [17, 2, 2], [6, -4, -3], [2, -16, 0], [-4, -5, -4], [-17, 0, 3], [-5, 5, 2],
      [0, 0, 0], [3, 10, -5], [10, -9, 5], [-10, -9, -5],
      [-19, 8, 2], [-14, 15, -3], [-6, 19, 4], [7, 18, -4], [15, 13, 5], [20, 6, -3],
      [19, -7, 4], [14, -15, -3], [6, -19, 3], [-7, -18, -4], [-15, -13, 4], [-20, -5, -3],
    ],
    strokes: [
      [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
      [8, 9], [8, 10], [8, 11],
      [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 12],
    ],
  },
  // 深海冰山 (0-7 emergent peak & waterline, 8-23 deep submerged wedge)
  psychoanalysis: {
    pts: [
      [0, 16, 0], [-5, 10, 3], [6, 9, -3], [-10, 4, 4], [11, 4, -4], [-16, 2, 2], [17, 2, -2], [0, 3, 2],
      [-18, -3, 3], [-8, -4, 5], [2, -4, -4], [13, -3, -3], [19, -5, 2],
      [-14, -10, 4], [-5, -11, 6], [6, -10, -5], [14, -11, -2],
      [-10, -16, 3], [0, -18, 0], [9, -16, -3], [-4, -22, 2], [4, -22, -2], [0, -25, 0], [0, -12, 2],
    ],
    strokes: [
      [0, 1], [1, 3], [3, 5], [5, 7], [7, 6], [6, 4], [4, 2], [2, 0],
      [5, 8], [8, 13], [13, 17], [17, 20], [20, 22], [22, 21], [21, 19], [19, 16], [16, 12], [12, 6],
      [8, 9], [9, 10], [10, 11], [11, 12], [23, 18],
    ],
  },
  // 斯金纳箱与累积曲线阶梯 (0-11 chamber outline, 12-23 rising cumulative stair)
  behaviorism: {
    pts: [
      [-16, -12, 2], [16, -12, -2], [16, 12, -2], [-16, 12, 2], [-16, 0, 3], [16, 0, -3],
      [-16, -12, -5], [16, -12, 5], [16, 12, 5], [-16, 12, -5], [0, 13, 0], [0, -13, 0],
      [-13, -9, 1], [-8, -9, 2], [-8, -4, 2], [-2, -4, 3], [-2, 1, 1], [4, 1, -1],
      [4, 6, -2], [9, 6, -3], [9, 10, -2], [14, 10, -1], [0, -3, 5], [6, -3, -5],
    ],
    strokes: [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19], [19, 20], [20, 21],
    ],
  },
  // PERMA 生长之树 (0-6 roots, 7-11 trunk, 12-23 triple canopy)
  'positive-psychology': {
    pts: [
      [0, -12, 0], [-7, -16, 3], [7, -16, -3], [-13, -18, -2], [13, -18, 2], [-4, -18, 4], [4, -18, -4],
      [0, -6, 1], [0, 0, 0], [-6, 5, 3], [6, 5, -3], [0, 8, -1],
      [-14, 8, 4], [-10, 14, 3], [-3, 17, 2], [3, 17, -2], [10, 14, -3], [14, 8, -4],
      [-9, 3, -5], [9, 3, 5], [-4, 11, -5], [4, 11, 5], [0, 20, 0], [0, 13, 3],
    ],
    strokes: [
      [1, 0], [2, 0], [3, 1], [4, 2], [0, 7], [7, 8],
      [8, 9], [8, 10], [8, 11],
      [9, 12], [12, 13], [13, 14], [14, 22], [22, 15], [15, 16], [16, 17], [17, 10],
      [11, 23], [23, 22],
    ],
  },
};

function inferFallbackYear(node: KnowledgeNode): number {
  for (const src of node.sources) {
    if (typeof src.year === 'number' && Number.isFinite(src.year)) {
      return src.year;
    }
  }
  return 2020;
}

function computeNodePosition(
  cluster: IsmClusterConfig,
  node: KnowledgeNode,
  indexInIsm: number,
): [number, number, number] {
  const tmpl = CONSTELLATION_SHAPES[cluster.id]?.pts;
  let x: number;
  let y: number;
  let z: number;

  if (tmpl && tmpl[indexInIsm]) {
    const [dx, dy, dz] = tmpl[indexInIsm];
    x = cluster.center[0] + dx;
    y = cluster.center[1] + dy;
    z = cluster.center[2] + dz;
  } else {
    const ringRadius = node.ring === 1 ? 11.5 : node.ring === 2 ? 18.5 : 25.5;
    const rad = (node.angleDeg * Math.PI) / 180;
    const tilt = Math.sin(rad * 1.5 + indexInIsm * 0.72) * 0.34;
    x = cluster.center[0] + Math.cos(rad) * ringRadius * Math.cos(tilt);
    y = cluster.center[1] + Math.sin(rad) * ringRadius * 0.62;
    z = cluster.center[2] + Math.sin(rad) * ringRadius * 0.92;
  }

  // Enforce strict Sky (Y >= 14) vs Sea (Y <= -14) separation across Y = 0 water plane
  if (cluster.world === 'sky') {
    y = Math.max(14, y);
  } else {
    y = Math.min(-14, y);
  }

  return [Number(x.toFixed(2)), Number(y.toFixed(2)), Number(z.toFixed(2))];
}

export function buildUniverseGraph(isms: IsmData[]): UniverseGraphData {
  const ismsById = new Map<string, IsmData>();
  const hubs: UniverseHub[] = [];
  const hubById = new Map<string, UniverseHub>();
  const nodes: UniverseNode[] = [];
  const nodesById = new Map<string, UniverseNode>();
  const edges: UniverseEdge[] = [];
  const constellationSegments: ConstellationSegment[] = [];
  const bridges: UniverseBridge[] = [];
  const bridgesById = new Map<string, UniverseBridge>();

  for (const ism of isms) {
    ismsById.set(ism.id, ism);
    const cluster = ISM_CLUSTER_CONFIG[ism.id] ?? {
      id: ism.id,
      world: ism.world,
      center: [0, ism.world === 'sky' ? 42 : -42, 0] as [number, number, number],
      accent: ism.visual.palette.accent,
      glow: '#ffffff',
      subtitle: ism.enTitle,
    };

    let earliestYear = 2026;
    const ismNodes: UniverseNode[] = [];
    ism.nodes.forEach((rawNode, idx) => {
      const historicalYear = HISTORICAL_YEAR_OVERRIDES[rawNode.id] ?? inferFallbackYear(rawNode);
      if (historicalYear < earliestYear) earliestYear = historicalYear;
      const uNode: UniverseNode = {
        id: rawNode.id,
        slug: rawNode.slug,
        ismId: ism.id,
        ismTitle: ism.title,
        world: ism.world,
        title: rawNode.title,
        enTitle: rawNode.enTitle,
        type: rawNode.type,
        position: computeNodePosition(cluster, rawNode, idx),
        accent: cluster.accent,
        historicalYear,
        rawNode,
      };
      ismNodes.push(uNode);
      nodes.push(uNode);
      nodesById.set(uNode.id, uNode);
    });

    const shapeStrokes = CONSTELLATION_SHAPES[ism.id]?.strokes ?? [];
    for (const [aIdx, bIdx] of shapeStrokes) {
      const aNode = ismNodes[aIdx];
      const bNode = ismNodes[bIdx];
      if (aNode && bNode) {
        constellationSegments.push({ ismId: ism.id, fromId: aNode.id, toId: bNode.id });
      }
    }

    const hub: UniverseHub = {
      id: `ism:${ism.id}`,
      ismId: ism.id,
      title: ism.title,
      enTitle: ism.enTitle,
      world: ism.world,
      subtitle: cluster.subtitle,
      position: [...cluster.center],
      accent: cluster.accent,
      historicalYear: earliestYear,
      nodeCount: ism.nodes.length,
    };
    hubs.push(hub);
    hubById.set(hub.id, hub);
  }

  // Collect raw cross-world links first and merge reciprocal pairs into dual-strand bridges
  interface MergedLink {
    fromNode: UniverseNode;
    toNode: UniverseNode;
    relation: string;
    reverseRelation?: string;
    bidirectional: boolean;
    targetLabel: string;
  }
  const mergedMap = new Map<string, MergedLink>();

  for (const ism of isms) {
    ism.edges.forEach((edge, idx) => {
      const fromYear =
        nodesById.get(edge.from)?.historicalYear ?? hubById.get(edge.from)?.historicalYear ?? 2026;
      const toYear =
        nodesById.get(edge.to)?.historicalYear ?? hubById.get(edge.to)?.historicalYear ?? 2026;
      edges.push({
        id: `${ism.id}:edge:${idx}`,
        from: edge.from,
        to: edge.to,
        ismId: ism.id,
        kind: edge.kind,
        label: edge.label,
        minYear: Math.max(fromYear, toYear),
      });
    });

    for (const cl of ism.crossWorldLinks) {
      const aNode = nodesById.get(cl.fromNodeId);
      const bNode = nodesById.get(cl.targetNodeId);
      if (!aNode || !bNode) continue;

      const pairKey = [aNode.id, bNode.id].sort().join('<->');
      const existing = mergedMap.get(pairKey);
      if (existing) {
        existing.bidirectional = true;
        if (cl.relation !== existing.relation) {
          existing.reverseRelation = cl.relation;
        }
        continue;
      }

      // Canonicalize cross-world bridges so Sky is always Start (uv.x=0) and Sea is End (uv.x=1)
      const isCross = aNode.world !== bNode.world;
      const fromNode = isCross ? (aNode.world === 'sky' ? aNode : bNode) : aNode;
      const toNode = isCross ? (aNode.world === 'sky' ? bNode : aNode) : bNode;

      mergedMap.set(pairKey, {
        fromNode,
        toNode,
        relation: cl.relation,
        bidirectional: false,
        targetLabel: cl.targetLabel,
      });
    }
  }

  // Track cluster-pair counts so bridges between the same two clusters fan apart gracefully
  const pairFanIndex = new Map<string, number>();
  let bridgeCounter = 0;

  for (const link of mergedMap.values()) {
    const { fromNode, toNode, relation, reverseRelation, bidirectional, targetLabel } = link;
    const isCrossWorld = fromNode.world !== toNode.world;
    const clusterKey = [fromNode.ismId, toNode.ismId].sort().join('::');
    const fanIdx = pairFanIndex.get(clusterKey) ?? 0;
    pairFanIndex.set(clusterKey, fanIdx + 1);

    const [fx, fy, fz] = fromNode.position;
    const [tx, ty, tz] = toNode.position;
    const mx = (fx + tx) * 0.5;
    const mz = (fz + tz) * 0.5;
    const radialLen = Math.hypot(mx, mz) || 1;
    const pushOut = isCrossWorld ? 18 : 14;

    // Perpendicular lateral vector in XZ plane to spread sibling bridges like architectural ribs
    const dx = tx - fx;
    const dz = tz - fz;
    const dLen = Math.hypot(dx, dz) || 1;
    const perpX = -dz / dLen;
    const perpZ = dx / dLen;
    const signedSpread =
      (fanIdx % 2 === 0 ? 1 : -1) * Math.ceil((fanIdx + 0.5) / 2) * (isCrossWorld ? 11 : 8);

    const cx = Number((mx + (mx / radialLen) * pushOut + perpX * signedSpread).toFixed(2));
    const cz = Number((mz + (mz / radialLen) * pushOut + perpZ * signedSpread).toFixed(2));
    const cy = Number(
      (
        (fy + ty) * 0.5 +
        (isCrossWorld ? signedSpread * 0.25 : fromNode.world === 'sky' ? 14 : -14)
      ).toFixed(2),
    );

    // Solve Y(t) = 0 on quadratic Bezier B(t) for Sky <-> Sea water-piercing ripple coordinates
    let horizonT = 0.5;
    let horizonPoint: [number, number, number] | null = null;
    if (isCrossWorld) {
      let lo = 0;
      let hi = 1;
      for (let it = 0; it < 18; it++) {
        const mid = (lo + hi) * 0.5;
        const omt = 1 - mid;
        const yAt = omt * omt * fy + 2 * omt * mid * cy + mid * mid * ty;
        if (yAt > 0) lo = mid;
        else hi = mid;
      }
      horizonT = Number(((lo + hi) * 0.5).toFixed(4));
      const omt = 1 - horizonT;
      const hx = omt * omt * fx + 2 * omt * horizonT * cx + horizonT * horizonT * tx;
      const hz = omt * omt * fz + 2 * omt * horizonT * cz + horizonT * horizonT * tz;
      horizonPoint = [Number(hx.toFixed(2)), 0, Number(hz.toFixed(2))];
    }

    const id = `bridge:${bridgeCounter++}:${fromNode.ismId}:${toNode.ismId}`;
    const bridge: UniverseBridge = {
      id,
      fromNodeId: fromNode.id,
      fromIsmId: fromNode.ismId,
      fromWorld: fromNode.world,
      targetWorld: toNode.world,
      targetIsmId: toNode.ismId,
      targetNodeId: toNode.id,
      targetLabel,
      relation,
      reverseRelation,
      isCrossWorld,
      bidirectional,
      fromPos: fromNode.position,
      toPos: toNode.position,
      controlPos: [cx, cy, cz],
      horizonPoint,
      horizonT,
      minYear: Math.max(fromNode.historicalYear, toNode.historicalYear),
    };
    bridges.push(bridge);
    bridgesById.set(bridge.id, bridge);
  }

  return { ismsById, hubs, hubById, nodes, nodesById, edges, constellationSegments, bridges, bridgesById };
}

export interface PathStep {
  fromId: string;
  toId: string;
  kind: 'related' | 'belong' | 'bridge';
  label: string;
}

export interface UniversePathResult {
  fromId: string;
  toId: string;
  nodeIds: string[];
  steps: PathStep[];
  edgeIds: Set<string>;
  bridgeIds: Set<string>;
}

interface AdjEntry {
  to: string;
  weight: number;
  kind: 'related' | 'belong' | 'bridge';
  label: string;
  refId: string;
}

export function findMindPath(
  graph: UniverseGraphData,
  fromNodeId: string,
  toNodeId: string,
): UniversePathResult | null {
  if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) return null;
  if (!graph.nodesById.has(fromNodeId) || !graph.nodesById.has(toNodeId)) return null;

  const adj = new Map<string, AdjEntry[]>();
  const pushAdj = (u: string, entry: AdjEntry) => {
    let list = adj.get(u);
    if (!list) {
      list = [];
      adj.set(u, list);
    }
    list.push(entry);
  };

  for (const edge of graph.edges) {
    const weight = edge.kind === 'belong' ? 2.4 : 1.0;
    const label =
      edge.label || (edge.kind === 'belong' ? '归属思想核心' : '同流派思想关联');
    pushAdj(edge.from, { to: edge.to, weight, kind: edge.kind, label, refId: edge.id });
    pushAdj(edge.to, { to: edge.from, weight, kind: edge.kind, label, refId: edge.id });
  }

  for (const bridge of graph.bridges) {
    pushAdj(bridge.fromNodeId, {
      to: bridge.targetNodeId,
      weight: 1.05,
      kind: 'bridge',
      label: `跨界星桥 · ${bridge.relation}`,
      refId: bridge.id,
    });
    pushAdj(bridge.targetNodeId, {
      to: bridge.fromNodeId,
      weight: 1.05,
      kind: 'bridge',
      label: `跨界星桥 · ${bridge.relation}`,
      refId: bridge.id,
    });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; via: AdjEntry }>();
  const visited = new Set<string>();
  const queue: Array<{ id: string; d: number }> = [{ id: fromNodeId, d: 0 }];
  dist.set(fromNodeId, 0);

  while (queue.length > 0) {
    queue.sort((a, b) => a.d - b.d);
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.add(current.id);
    if (current.id === toNodeId) break;

    for (const neighbor of adj.get(current.id) ?? []) {
      const alt = current.d + neighbor.weight;
      const old = dist.get(neighbor.to) ?? Infinity;
      if (alt < old) {
        dist.set(neighbor.to, alt);
        prev.set(neighbor.to, { nodeId: current.id, via: neighbor });
        queue.push({ id: neighbor.to, d: alt });
      }
    }
  }

  if (!prev.has(toNodeId)) return null;

  const nodeIds: string[] = [toNodeId];
  const steps: PathStep[] = [];
  const edgeIds = new Set<string>();
  const bridgeIds = new Set<string>();

  let cursor = toNodeId;
  while (cursor !== fromNodeId) {
    const link = prev.get(cursor);
    if (!link) break;
    nodeIds.push(link.nodeId);
    steps.push({
      fromId: link.nodeId,
      toId: cursor,
      kind: link.via.kind,
      label: link.via.label,
    });
    if (link.via.kind === 'bridge') bridgeIds.add(link.via.refId);
    else edgeIds.add(link.via.refId);
    cursor = link.nodeId;
  }

  nodeIds.reverse();
  steps.reverse();
  return { fromId: fromNodeId, toId: toNodeId, nodeIds, steps, edgeIds, bridgeIds };
}

export interface CuratedPathPreset {
  id: string;
  title: string;
  subtitle: string;
  fromNodeId: string;
  toNodeId: string;
}

export const CURATED_PATHS: CuratedPathPreset[] = [
  {
    id: 'pavlov-to-recurrence',
    title: '巴甫洛夫 → 永恒轮回',
    subtitle: '条件反射如何跨越浅滩与虚空，抵达尼采的命运之爱',
    fromNodeId: 'behaviorism:figure:ivan-pavlov',
    toNodeId: 'nihilism:concept:eternal-recurrence',
  },
  {
    id: 'unconscious-to-control',
    title: '潜意识 → 控制二分法',
    subtitle: '从弗洛伊德 1000m 深海潜行到爱比克泰德的心灵边界',
    fromNodeId: 'psychoanalysis:concept:unconscious',
    toNodeId: 'stoicism:concept:dichotomy-of-control',
  },
  {
    id: 'death-of-god-to-flow',
    title: '上帝已死 → 心流',
    subtitle: '当旧价值悬空后，人如何在投入与创造中重铸意义',
    fromNodeId: 'nihilism:concept:death-of-god',
    toNodeId: 'positive-psychology:concept:flow',
  },
];
