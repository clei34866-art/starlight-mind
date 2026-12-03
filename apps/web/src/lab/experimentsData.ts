import type { WorldId } from '@starlight/schema';

export type ExperimentMechanic =
  | 'control-sort'
  | 'skinner-box'
  | 'iceberg-sonar'
  | 'midnight-knock'
  | 'sisyphus-slope'
  | 'flow-pad';

export interface ExperimentOption {
  id: string;
  label: string;
  sublabel: string;
  weights: Record<string, number>;
  conceptHint: string;
  nodeId: string;
}

export interface ControlSortItem {
  id: string;
  text: string;
  stoicBucket: 'controllable' | 'external';
}

export interface IcebergLayerInfo {
  minDepth: number;
  maxDepth: number;
  zoneLabel: string;
  title: string;
  insight: string;
  nodeTitle: string;
  nodeId: string;
}

export interface ExperimentMeta {
  id: string;
  index: number;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  mechanic: ExperimentMechanic;
  title: string;
  enTitle: string;
  prompt: string;
  anchorNodeIds: string[];
}

export const CONTROL_SORT_ITEMS: ControlSortItem[] = [
  { id: 'c1', text: '明天发布会突然下起暴雨', stoicBucket: 'external' },
  { id: 'c2', text: '今晚花 20 分钟做最坏预案', stoicBucket: 'controllable' },
  { id: 'c3', text: '同事在背后如何评价你的失误', stoicBucket: 'external' },
  { id: 'c4', text: '被批评后先暂停 5 秒再回应', stoicBucket: 'controllable' },
  { id: 'c5', text: '行业周期下行带来的大环境波动', stoicBucket: 'external' },
  { id: 'c6', text: '决定今天保留多少真诚与正直', stoicBucket: 'controllable' },
];

export const STOIC_REACTION_OPTIONS: ExperimentOption[] = [
  {
    id: 'stoic-cut',
    label: '立刻划清主权边界，只执行「我能改写」的清单',
    sublabel: '「有些事物由我们控制，有些不由我们控制」',
    weights: { stoicism: 22, behaviorism: 6 },
    conceptHint: '控制二分法',
    nodeId: 'stoicism:concept:dichotomy-of-control',
  },
  {
    id: 'stoic-premeditatio',
    label: '冷静彩排最坏结局，把模糊焦虑翻译为具体预案',
    sublabel: 'Premeditatio Malorum · 预先思恶接种',
    weights: { stoicism: 18, 'positive-psychology': 10 },
    conceptHint: '逆境预演',
    nodeId: 'stoicism:concept:premeditatio-malorum',
  },
  {
    id: 'stoic-freedom',
    label: '规则或外境崩塌反而证明：此刻我必须重新自由定义规则',
    sublabel: '不愿退缩到预先安全的确定性里',
    weights: { existentialism: 18, nihilism: 8 },
    conceptHint: '焦虑 (Angst)',
    nodeId: 'existentialism:concept:angst',
  },
  {
    id: 'stoic-depth',
    label: '风暴真正刺痛我的地方，往往暴露了我未曾觉察的内在渴望',
    sublabel: '在平静表层之下还有更深层的潜流',
    weights: { psychoanalysis: 20, nihilism: 6 },
    conceptHint: '信号焦虑',
    nodeId: 'psychoanalysis:concept:anxiety',
  },
];

export const BEHAVIORISM_OPTIONS: ExperimentOption[] = [
  {
    id: 'beh-shaping',
    label: '小步塑造 + 即时微反馈：把大目标拆成每天几乎无阻力的动作',
    sublabel: 'Shaping by Successive Approximations',
    weights: { behaviorism: 22, 'positive-psychology': 8 },
    conceptHint: '消退与塑造',
    nodeId: 'behaviorism:concept:extinction-and-shaping',
  },
  {
    id: 'beh-variable',
    label: '善用间歇可变惊喜机制：让人保持好奇与上瘾般的持续探索',
    sublabel: 'Variable Ratio (VR) 最高响应抗消退曲线',
    weights: { behaviorism: 20, 'positive-psychology': 10 },
    conceptHint: '强化程序',
    nodeId: 'behaviorism:concept:reinforcement-schedules',
  },
  {
    id: 'beh-skeptic',
    label: '拒绝被任何奖赏机制驯化，宁愿做不被外部喂养的清醒局外人',
    sublabel: '警惕「超越自由与尊严」式的环境控制',
    weights: { existentialism: 16, nihilism: 12 },
    conceptHint: '激进行为主义与环境决定',
    nodeId: 'behaviorism:concept:radical-behaviorism',
  },
  {
    id: 'beh-subconscious',
    label: '习惯卡住往往不只是奖励不够，而是自我在抗拒潜意识冲突',
    sublabel: '拖延背后常藏着被压抑的安全需要',
    weights: { psychoanalysis: 18, stoicism: 6 },
    conceptHint: '防御机制',
    nodeId: 'psychoanalysis:concept:defense-mechanisms',
  },
];

export const ICEBERG_LAYERS: IcebergLayerInfo[] = [
  {
    minDepth: 0,
    maxDepth: 399,
    zoneLabel: '0–400m · 意识表层',
    title: '表面解释：「我只是今天睡眠不好，事情刚好太多」',
    insight: '意识总是先编造一套体面、合乎逻辑的理由，让自己相信仍在理性掌控之中。',
    nodeTitle: '本我、自我与超我',
    nodeId: 'psychoanalysis:concept:id-ego-superego',
  },
  {
    minDepth: 400,
    maxDepth: 799,
    zoneLabel: '400–800m · 防御温跃层',
    title: '自我防卫：「其实是他故意针对我」— 投射与合理化正在运作',
    insight: '为了不直面脆弱感或嫉妒，自我会悄悄把内部冲突「外包」成别人的恶意。',
    nodeTitle: '防御机制',
    nodeId: 'psychoanalysis:concept:defense-mechanisms',
  },
  {
    minDepth: 800,
    maxDepth: 1200,
    zoneLabel: '800–1200m · 深渊原海',
    title: '深海回声：眼前那句话击中了早年面对权威时未完成的恐惧与渴求',
    insight: '弗洛伊德称之为「移情」：你此刻强烈的情绪，正悄悄复刻着一段更古老的关系剧本。',
    nodeTitle: '移情与自由联想',
    nodeId: 'psychoanalysis:concept:transference',
  },
];

export const PSYCHOANALYSIS_OPTIONS: ExperimentOption[] = [
  {
    id: 'psy-listen',
    label: '追踪那些反常失控的梦境、口误与过度情绪，它们是地下矿脉的地图',
    sublabel: '「梦是通往潜意识的康庄大道」',
    weights: { psychoanalysis: 24, nihilism: 6 },
    conceptHint: '潜意识',
    nodeId: 'psychoanalysis:concept:unconscious',
  },
  {
    id: 'psy-observe',
    label: '比起揣测童年隐喻，我更信「当时到底发生了什么刺激与回应」',
    sublabel: '可观察的行为链路才是最可靠的证据',
    weights: { behaviorism: 20, stoicism: 6 },
    conceptHint: '操作性条件作用',
    nodeId: 'behaviorism:concept:operant-conditioning',
  },
  {
    id: 'psy-reframe',
    label: '看见暗流就够了，更重要的是在风暴后把自己重新拉回当下建设',
    sublabel: '从创伤觉察走向心理韧性与成长',
    weights: { 'positive-psychology': 18, stoicism: 10 },
    conceptHint: '心理韧性与创伤后成长',
    nodeId: 'positive-psychology:concept:resilience',
  },
  {
    id: 'psy-choice',
    label: '无论过往剧本多么厚重，此时此刻是否继续扮演它仍由我承担',
    sublabel: '不能用「潜意识逼我如此」替自由推责',
    weights: { existentialism: 20, psychoanalysis: 6 },
    conceptHint: '自欺 (Bad Faith)',
    nodeId: 'existentialism:concept:bad-faith',
  },
];

export const NIHILISM_OPTIONS: ExperimentOption[] = [
  {
    id: 'nih-amorfati',
    label: '「再来一次吧！」连同最沉重的孤寂与错误，我愿亲自盖章再活无数遍',
    sublabel: '尼采 · Amor Fati 命运之爱（《快乐的科学》§341）',
    weights: { nihilism: 22, existentialism: 12 },
    conceptHint: '永恒轮回与命运之爱',
    nodeId: 'nihilism:concept:eternal-recurrence',
  },
  {
    id: 'nih-revalue',
    label: '旧意义既已崩塌，正好趁这片干净的荒原亲手重估一切价值',
    sublabel: '积极虚无主义 · 把清场当作建造前的地基',
    weights: { nihilism: 18, 'positive-psychology': 12 },
    conceptHint: '上帝已死与价值重估',
    nodeId: 'nihilism:concept:death-of-god',
  },
  {
    id: 'nih-lucid',
    label: '宇宙本无预设剧本，带着彻底清醒的幽默感看着潮汐往复即可',
    sublabel: '叔本华 / 齐奥朗式清醒洞见',
    weights: { nihilism: 24, psychoanalysis: 6 },
    conceptHint: '宇宙漠然与哲学悲观主义',
    nodeId: 'nihilism:concept:cosmic-indifference',
  },
  {
    id: 'nih-order',
    label: '正因一生只有一次当下，更应照着理性与德性守住此时秩序',
    sublabel: '塞涅卡与奥勒留式的此刻铭记',
    weights: { stoicism: 22, nihilism: 6 },
    conceptHint: '铭记终有一死',
    nodeId: 'stoicism:concept:memento-mori',
  },
];

export const EXISTENTIALISM_OPTIONS: ExperimentOption[] = [
  {
    id: 'exi-revolt',
    label: '巨石本就荒诞，但我会在每一次俯身下山时彻底主宰自己的脚步',
    sublabel: '加缪 · 「我们必须想象西西弗斯是幸福的」',
    weights: { existentialism: 22, nihilism: 8 },
    conceptHint: '荒诞',
    nodeId: 'existentialism:concept:absurd',
  },
  {
    id: 'exi-essence',
    label: '没有人预先写好我的使用说明书，我是通过无数次选择把自己活出来的',
    sublabel: '萨特 · 存在先于本质',
    weights: { existentialism: 24, 'positive-psychology': 6 },
    conceptHint: '存在先于本质',
    nodeId: 'existentialism:concept:existence-precedes-essence',
  },
  {
    id: 'exi-design',
    label: '与其浪漫化推石头，不如用方法把重复劳动变成可测量、可优化的系统',
    sublabel: '改变行动结构比反复追问形而上学更实际',
    weights: { behaviorism: 18, stoicism: 10 },
    conceptHint: '效果律',
    nodeId: 'behaviorism:concept:law-of-effect',
  },
  {
    id: 'exi-meaning',
    label: '即使面对同样一座山坡，我也能在专注、联结与微小创造里活出心流',
    sublabel: '自主、胜任与投入感让重复拥有光亮',
    weights: { 'positive-psychology': 20, existentialism: 10 },
    conceptHint: '自我决定论',
    nodeId: 'positive-psychology:concept:self-determination',
  },
];

export const PERMA_TOKENS: Array<{
  id: 'P' | 'E' | 'R' | 'M' | 'A';
  label: string;
  en: string;
  hint: string;
  weights: Record<string, number>;
}> = [
  {
    id: 'P',
    label: '积极情绪 (P)',
    en: 'Positive Emotion',
    hint: '拓宽当下视野的微小喜悦与宁静',
    weights: { 'positive-psychology': 8, stoicism: 3 },
  },
  {
    id: 'E',
    label: '全神投入 (E)',
    en: 'Engagement / Flow',
    hint: '忘掉时间、难度与能力刚好啮合',
    weights: { 'positive-psychology': 10, behaviorism: 4 },
  },
  {
    id: 'R',
    label: '深度联结 (R)',
    en: 'Relationships',
    hint: '被真正理解与共振的温暖关系',
    weights: { 'positive-psychology': 7, psychoanalysis: 6 },
  },
  {
    id: 'M',
    label: '意义指向 (M)',
    en: 'Meaning',
    hint: '服务于比自我更大的追问与价值',
    weights: { 'positive-psychology': 7, existentialism: 6, nihilism: 4 },
  },
  {
    id: 'A',
    label: '真实成就 (A)',
    en: 'Accomplishment',
    hint: '一步步练出掌控感与成长型肌肉',
    weights: { 'positive-psychology': 7, behaviorism: 7, stoicism: 4 },
  },
];

export const EXPERIMENTS_META: ExperimentMeta[] = [
  {
    id: 'exp-stoicism',
    index: 0,
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    mechanic: 'control-sort',
    title: '实验 01 · 风暴前的控制边界分拣台',
    enTitle: 'Dichotomy of Control Sorter',
    prompt: '面对即将到来的重要公开挑战，点击分拣这 6 个念头，选出你在压力下最真实的站位：',
    anchorNodeIds: ['stoicism:concept:dichotomy-of-control', 'stoicism:concept:premeditatio-malorum'],
  },
  {
    id: 'exp-behaviorism',
    index: 1,
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    mechanic: 'skinner-box',
    title: '实验 02 · 斯金纳强化程序微实验箱',
    enTitle: 'Skinner Reinforcement Lab',
    prompt: '切换不同强化策略并反复按压「实验杆」观察响应曲线，看看你对哪种行为塑形机制最有共鸣：',
    anchorNodeIds: ['behaviorism:concept:reinforcement-schedules', 'behaviorism:concept:extinction-and-shaping'],
  },
  {
    id: 'exp-psychoanalysis',
    index: 2,
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    mechanic: 'iceberg-sonar',
    title: '实验 03 · 深海冰山探照灯 (0m → 1200m)',
    enTitle: 'Unconscious Iceberg Depth Probe',
    prompt: '把声呐从水面潜入 1200 米深海，剥开一次突然情绪失控的三层伪装：',
    anchorNodeIds: ['psychoanalysis:concept:unconscious', 'psychoanalysis:concept:defense-mechanisms'],
  },
  {
    id: 'exp-nihilism',
    index: 3,
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    mechanic: 'midnight-knock',
    title: '实验 04 · 永恒轮回的午夜敲门',
    enTitle: 'The Midnight Knock · Gay Science §341',
    prompt: '假若一个精灵在最孤寂的午夜现身，告知你此刻的人生将一模一样重复无数次，你如何作答？',
    anchorNodeIds: ['nihilism:concept:eternal-recurrence', 'nihilism:concept:death-of-god'],
  },
  {
    id: 'exp-existentialism',
    index: 4,
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    mechanic: 'sisyphus-slope',
    title: '实验 05 · 西西弗斯的山坡与自由张力',
    enTitle: 'Freedom Tension & The Absurd',
    prompt: '在「现成剧本的安全感」与「裸露自由的眩晕感」之间校准你的重心，并做出荒诞抉择：',
    anchorNodeIds: ['existentialism:concept:absurd', 'existentialism:concept:existence-precedes-essence'],
  },
  {
    id: 'exp-positive-psych',
    index: 5,
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    mechanic: 'flow-pad',
    title: '实验 06 · 心流黄金通道 & PERMA 能量星尘',
    enTitle: 'Flow Channel & PERMA Allocator',
    prompt: '在二维象限中标出最能激发你状态的「技能 × 挑战」坐标，并分出 3 颗星尘投入你的幸福底座：',
    anchorNodeIds: ['positive-psychology:concept:flow', 'positive-psychology:concept:perma-model'],
  },
];
