import type { LabResult, SeaIsmId, SkyIsmId } from '../store/useUserStore';
import { ISM_CLUSTER_CONFIG } from '../universe/universeModel';
import {
  BEHAVIORISM_OPTIONS,
  CONTROL_SORT_ITEMS,
  EXISTENTIALISM_OPTIONS,
  NIHILISM_OPTIONS,
  PERMA_TOKENS,
  PSYCHOANALYSIS_OPTIONS,
  STOIC_REACTION_OPTIONS,
} from './experimentsData';

export interface LabAnswers {
  controlSorted: Record<string, 'controllable' | 'external'>;
  stoicChoiceId: string | null;
  skinnerMode: 'FR' | 'VR' | 'SHAPING';
  skinnerPresses: number;
  behaviorismChoiceId: string | null;
  icebergDepth: number; // 0..1200
  psychoanalysisChoiceId: string | null;
  nihilismChoiceId: string | null;
  freedomTension: number; // 0..100 (higher = radical freedom)
  existentialismChoiceId: string | null;
  flowCoord: { skill: number; challenge: number }; // 0..100
  permaAllocation: Array<'P' | 'E' | 'R' | 'M' | 'A'>; // up to 3 tokens
}

export const DEFAULT_LAB_ANSWERS: LabAnswers = {
  controlSorted: {},
  stoicChoiceId: STOIC_REACTION_OPTIONS[0].id,
  skinnerMode: 'VR',
  skinnerPresses: 0,
  behaviorismChoiceId: BEHAVIORISM_OPTIONS[0].id,
  icebergDepth: 640,
  psychoanalysisChoiceId: PSYCHOANALYSIS_OPTIONS[0].id,
  nihilismChoiceId: NIHILISM_OPTIONS[0].id,
  freedomTension: 66,
  existentialismChoiceId: EXISTENTIALISM_OPTIONS[0].id,
  flowCoord: { skill: 72, challenge: 76 },
  permaAllocation: ['E', 'M', 'A'],
};

interface ArchetypeMeta {
  id: string;
  title: string;
  enTitle: string;
  tagline: string;
  portrait: string;
  quote: { text: string; attribution: string };
  bridgeNodeId: string;
}

const ARCHETYPE_MATRIX: Record<`${SkyIsmId}::${SeaIsmId}`, ArchetypeMeta> = {
  'stoicism::psychoanalysis': {
    id: 'deep-watchman',
    title: '深海守夜人',
    enTitle: 'The Abyssal Watchman',
    tagline: '以理性划清边界，却也不惧凝视潜意识深流',
    portrait:
      '你在外境动荡时习惯保持斯多葛式的镇定与克制，同时不满足于表面借口——你会拎着理性提灯潜入暗潮，分辨哪些恐惧来自真实抉择，哪些只是旧日创伤的回声。',
    quote: {
      text: '「把控制权留给自己，把倾听留给内心未被言说的风声。」',
      attribution: '星空心灵 · 斯多葛 × 精神分析共振',
    },
    bridgeNodeId: 'psychoanalysis:concept:anxiety',
  },
  'stoicism::positive-psychology': {
    id: 'amber-architect',
    title: '暖金筑塔者',
    enTitle: 'The Aureate Architect',
    tagline: '在克制与秩序的底座上，稳稳种出向上的生命力',
    portrait:
      '古典哲学赋予你清醒的抗压边框，而积极心理学让你不陷入苦行式的冷硬：你在最坏处做好预案，在当下微小的全神投入里持续蓄积温暖与品格力量。',
    quote: {
      text: '「逆境预演铸就坚固地基，全神投入点亮其上的每一座灯塔。」',
      attribution: '星空心灵 · 斯多葛 × 积极心理学共振',
    },
    bridgeNodeId: 'positive-psychology:concept:resilience',
  },
  'stoicism::behaviorism': {
    id: 'precision-helmsman',
    title: '精密舵手',
    enTitle: 'The Precision Helmsman',
    tagline: '控制二分做战略罗盘，行为塑形作微步引擎',
    portrait:
      '你极少耽溺于空想或无解的情绪内耗。面对困境时，你先砍掉不可控噪音，再用清晰的提示—行动—反馈机制把宏大志向拆解成每天都能落地的精准舵角。',
    quote: {
      text: '「哲学划定何事可为，科学教会我如何稳步完成它。」',
      attribution: '星空心灵 · 斯多葛 × 行为主义共振',
    },
    bridgeNodeId: 'stoicism:concept:dichotomy-of-control',
  },
  'existentialism::psychoanalysis': {
    id: 'abyss-igniter',
    title: '暗渊点火者',
    enTitle: 'The Abyssal Igniter',
    tagline: '既看见无意识重力，仍亲手签下存在主义的自由契约',
    portrait:
      '你直觉到人心深处满是复杂冲突与微妙自欺，却拒绝用「原生经历决定一切」来开脱此刻的责任。正因深知人性的幽微，你的每一次真实选择才格外有分量。',
    quote: {
      text: '「哪怕携带千钧往事，下一笔自我定义依然握在你手中。」',
      attribution: '星空心灵 · 存在主义 × 精神分析共振',
    },
    bridgeNodeId: 'existentialism:concept:bad-faith',
  },
  'existentialism::positive-psychology': {
    id: 'absurd-starmaker',
    title: '荒诞造星者',
    enTitle: 'The Absurd Starmaker',
    tagline: '承认宇宙并无预设剧本，偏要在山坡上走出满目心流',
    portrait:
      '你拥有一种明亮的反叛精神：并不需要天降的终极答案作为借口，只要认清存在先于本质，你便能在投入创造、真挚联结与自主选择里自洽地发出光来。',
    quote: {
      text: '「既然意义不是等待发掘的矿石，那就亲手把它炼成星光。」',
      attribution: '星空心灵 · 存在主义 × 积极心理学共振',
    },
    bridgeNodeId: 'positive-psychology:concept:self-determination',
  },
  'existentialism::behaviorism': {
    id: 'wall-breaker',
    title: '破壁实验家',
    enTitle: 'The Sovereign Experimenter',
    tagline: '警惕外部驯化，并亲自重写自己的环境实验台',
    portrait:
      '一方面你用存在主义警惕任何现成剧本对自由的吞噬，另一方面你又懂得行为主义的底层规律——所以你不做盲目反抗者，而是自己设计环境、亲自重塑习惯回路的实验主人。',
    quote: {
      text: '「看清刺激与强化的齿轮，然后由我决定将自己投向哪座山峰。」',
      attribution: '星空心灵 · 存在主义 × 行为主义共振',
    },
    bridgeNodeId: 'behaviorism:concept:radical-behaviorism',
  },
  'nihilism::psychoanalysis': {
    id: 'void-diver',
    title: '虚空潜航员',
    enTitle: 'The Void Submariner',
    tagline: '穿透宏大叙事的幻觉，直抵最深沉澄澈的清醒之海',
    portrait:
      '你对廉价鸡汤和虚饰共识有着极高的免疫力。无论是外在的意义泡沫还是内在的自我防御，都很难逃过你冷静敏锐的 X 光，这种彻底的诚实是你独特的定力来源。',
    quote: {
      text: '「剥去一切借来的光环，方能看清真实深海里的微弱坐标。」',
      attribution: '星空心灵 · 虚无主义 × 精神分析共振',
    },
    bridgeNodeId: 'nihilism:concept:cosmic-indifference',
  },
  'nihilism::positive-psychology': {
    id: 'ash-rebuilder',
    title: '灰烬重构者',
    enTitle: 'The Phoenix Builder',
    tagline: '走过「旧意义归零」的凛冬，用实证光亮重建温柔',
    portrait:
      '你并非盲目乐观者，而是在深刻体会过意义荒原与价值悬空之后，依然选择主动培育韧性、连接他人并拥抱心流体验的重建者——经过怀疑洗礼的蓬勃最难动摇。',
    quote: {
      text: '「越过虚无之巅后种下的每一株善意，都由你自己亲自担保。」',
      attribution: '星空心灵 · 虚无主义 × 积极心理学共振',
    },
    bridgeNodeId: 'nihilism:concept:meaning-crisis',
  },
  'nihilism::behaviorism': {
    id: 'disenchanted-observer',
    title: '去魅观察者',
    enTitle: 'The Lucid Empiricist',
    tagline: '放下形而上学执念，只信赖清醒洞察与真实行动反馈',
    portrait:
      '你不为虚无焦虑，也不被宏大口号裹挟。在你看清多数「固有意义」不过是偶然建构后，反而轻装上阵，用冷峻透明的实验心态面对每一次真实交互与微小改变。',
    quote: {
      text: '「宇宙沉默如常，而真实可触的每一次反馈都在此时此刻发生。」',
      attribution: '星空心灵 · 虚无主义 × 行为主义共振',
    },
    bridgeNodeId: 'nihilism:concept:eternal-recurrence',
  },
};

const SKY_RECS: Record<SkyIsmId, [string, string]> = {
  stoicism: ['stoicism:concept:dichotomy-of-control', 'stoicism:concept:premeditatio-malorum'],
  existentialism: ['existentialism:concept:existence-precedes-essence', 'existentialism:concept:absurd'],
  nihilism: ['nihilism:concept:death-of-god', 'nihilism:concept:eternal-recurrence'],
};

const SEA_RECS: Record<SeaIsmId, [string, string]> = {
  behaviorism: ['behaviorism:concept:operant-conditioning', 'behaviorism:concept:extinction-and-shaping'],
  'positive-psychology': ['positive-psychology:concept:flow', 'positive-psychology:concept:perma-model'],
  psychoanalysis: ['psychoanalysis:concept:unconscious', 'psychoanalysis:concept:defense-mechanisms'],
};

function addWeights(acc: Record<string, number>, weights?: Record<string, number>) {
  if (!weights) return;
  for (const [key, val] of Object.entries(weights)) {
    acc[key] = (acc[key] ?? 0) + val;
  }
}

export function computeLabResult(answers: LabAnswers): LabResult {
  const raw: Record<string, number> = {
    stoicism: 20,
    existentialism: 20,
    nihilism: 20,
    behaviorism: 20,
    'positive-psychology': 20,
    psychoanalysis: 20,
  };

  // Exp 1: Control sorting accuracy & reaction choice
  let accurateSorts = 0;
  for (const item of CONTROL_SORT_ITEMS) {
    const choice = answers.controlSorted[item.id];
    if (choice === item.stoicBucket) {
      accurateSorts += 1;
    } else if (choice) {
      raw.existentialism += 1.5;
    }
  }
  raw.stoicism += accurateSorts * 2.5;
  addWeights(
    raw,
    STOIC_REACTION_OPTIONS.find((o) => o.id === answers.stoicChoiceId)?.weights,
  );

  // Exp 2: Skinner reinforcement mode + option
  if (answers.skinnerMode === 'FR' || answers.skinnerMode === 'VR') {
    raw.behaviorism += 6 + Math.min(8, answers.skinnerPresses * 0.8);
  } else {
    raw.behaviorism += 5 + Math.min(8, answers.skinnerPresses * 0.8);
    raw['positive-psychology'] += 4;
  }
  addWeights(
    raw,
    BEHAVIORISM_OPTIONS.find((o) => o.id === answers.behaviorismChoiceId)?.weights,
  );

  // Exp 3: Iceberg depth sonar + option
  raw.psychoanalysis += Math.round((answers.icebergDepth / 1200) * 14);
  if (answers.icebergDepth > 800) raw.nihilism += 4;
  addWeights(
    raw,
    PSYCHOANALYSIS_OPTIONS.find((o) => o.id === answers.psychoanalysisChoiceId)?.weights,
  );

  // Exp 4: Eternal return option
  addWeights(
    raw,
    NIHILISM_OPTIONS.find((o) => o.id === answers.nihilismChoiceId)?.weights,
  );

  // Exp 5: Sisyphus freedom tension slider + option
  if (answers.freedomTension >= 60) {
    raw.existentialism += Math.round(((answers.freedomTension - 50) / 50) * 12);
  } else if (answers.freedomTension <= 40) {
    raw.stoicism += Math.round(((50 - answers.freedomTension) / 50) * 9);
    raw.behaviorism += Math.round(((50 - answers.freedomTension) / 50) * 5);
  } else {
    raw['positive-psychology'] += 5;
  }
  addWeights(
    raw,
    EXISTENTIALISM_OPTIONS.find((o) => o.id === answers.existentialismChoiceId)?.weights,
  );

  // Exp 6: Flow quadrant + PERMA tokens
  const distFromFlowDiag = Math.abs(answers.flowCoord.skill - answers.flowCoord.challenge);
  if (distFromFlowDiag < 22 && answers.flowCoord.challenge > 45 && answers.flowCoord.skill > 45) {
    raw['positive-psychology'] += 14;
  } else if (answers.flowCoord.challenge > answers.flowCoord.skill + 20) {
    raw.existentialism += 8;
    raw.psychoanalysis += 4;
  } else if (answers.flowCoord.skill > answers.flowCoord.challenge + 20) {
    raw.stoicism += 7;
    raw.nihilism += 5;
  }
  for (const tokenId of answers.permaAllocation) {
    const token = PERMA_TOKENS.find((t) => t.id === tokenId);
    addWeights(raw, token?.weights);
  }

  // Normalize all 6 scores to expressive 36..98 range
  const maxRaw = Math.max(...Object.values(raw), 1);
  const minRaw = Math.min(...Object.values(raw));
  const span = Math.max(8, maxRaw - minRaw);
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    scores[k] = Math.round(38 + ((v - minRaw) / span) * 58);
  }

  const skyOrder: SkyIsmId[] = ['stoicism', 'existentialism', 'nihilism'];
  const seaOrder: SeaIsmId[] = ['behaviorism', 'positive-psychology', 'psychoanalysis'];

  const topSkyIsmId = [...skyOrder].sort((a, b) => scores[b] - scores[a])[0];
  const topSeaIsmId = [...seaOrder].sort((a, b) => scores[b] - scores[a])[0];

  const skyAxis = Number(
    (((scores.existentialism * 0.55 + scores.nihilism * 0.45) - scores.stoicism) / 60).toFixed(2),
  );
  const seaAxis = Number(
    ((scores.psychoanalysis - (scores.behaviorism * 0.55 + scores['positive-psychology'] * 0.45)) / 60).toFixed(2),
  );

  const arch = ARCHETYPE_MATRIX[`${topSkyIsmId}::${topSeaIsmId}`];

  // Blend 3D sky & sea centers to hover gracefully near the star-sea horizon bridge zone
  const skyCenter = ISM_CLUSTER_CONFIG[topSkyIsmId].center;
  const seaCenter = ISM_CLUSTER_CONFIG[topSeaIsmId].center;
  const skyTotal = scores.stoicism + scores.existentialism + scores.nihilism;
  const seaTotal = scores.behaviorism + scores['positive-psychology'] + scores.psychoanalysis;
  const skyTilt = Math.max(-12, Math.min(18, (skyTotal - seaTotal) * 0.35 + 4));

  const posX = Number(((skyCenter[0] * 0.55 + seaCenter[0] * 0.45) * 0.92).toFixed(2));
  const posY = Number(skyTilt.toFixed(2));
  const posZ = Number((skyCenter[2] * 0.5 + seaCenter[2] * 0.5 + 8).toFixed(2));

  const recSet = new Set<string>([
    ...SKY_RECS[topSkyIsmId],
    ...SEA_RECS[topSeaIsmId],
    arch.bridgeNodeId,
  ]);
  const fallbackPool = [
    'existentialism:concept:subjectivity',
    'stoicism:concept:memento-mori',
    'positive-psychology:concept:character-strengths',
    'psychoanalysis:concept:dream-work',
  ];
  for (const id of fallbackPool) {
    if (recSet.size >= 5) break;
    recSet.add(id);
  }

  return {
    completedAt: new Date().toISOString(),
    scores,
    skyAxis: Math.max(-1, Math.min(1, skyAxis)),
    seaAxis: Math.max(-1, Math.min(1, seaAxis)),
    topSkyIsmId,
    topSeaIsmId,
    archetypeId: arch.id,
    archetypeTitle: arch.title,
    archetypeEnTitle: arch.enTitle,
    archetypeTagline: arch.tagline,
    archetypePortrait: arch.portrait,
    tensionQuote: arch.quote,
    position3D: [posX, posY, posZ],
    recommendedNodeIds: [...recSet].slice(0, 5),
  };
}
