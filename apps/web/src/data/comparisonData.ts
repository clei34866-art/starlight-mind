import type { WorldId } from '@starlight/schema';

export interface ComparePreset {
  id: string;
  title: string;
  subtitle: string;
  aId: string;
  bId: string;
}

export interface IsmComparisonRow {
  ismId: string;
  title: string;
  world: WorldId;
  coreQuestion: string;
  humanNature: string;
  keyFigures: string;
  classicBook: string;
  modernUse: string;
  misconception: string;
}

export interface LifeDilemmaItem {
  id: string;
  title: string;
  prompt: string;
  lenses: Array<{
    ismId: string;
    ismTitle: string;
    world: WorldId;
    angle: string;
    nodeId: string;
    nodeTitle: string;
    slug: string;
  }>;
}

export const COMPARE_PRESETS: ComparePreset[] = [
  {
    id: 'angst-vs-anxiety',
    title: '存在性焦虑 vs 信号焦虑',
    subtitle: '自由选择的眩晕，还是潜意识冲突的警报？',
    aId: 'existentialism:concept:angst',
    bId: 'psychoanalysis:concept:anxiety',
  },
  {
    id: 'freedom-vs-determinism',
    title: '绝对自由 vs 环境决定',
    subtitle: '人是自我创造的投企，还是强化史的产物？',
    aId: 'existentialism:concept:radical-freedom',
    bId: 'behaviorism:concept:radical-behaviorism',
  },
  {
    id: 'control-vs-optimism',
    title: '控制二分法 vs 习得性乐观',
    subtitle: '区分可控边界 vs 重塑归因风格',
    aId: 'stoicism:concept:dichotomy-of-control',
    bId: 'positive-psychology:concept:learned-optimism',
  },
  {
    id: 'eternal-vs-death',
    title: '永恒轮回 vs 向死而生',
    subtitle: '以极限思想实验检验当下生命姿态',
    aId: 'nihilism:concept:eternal-recurrence',
    bId: 'existentialism:concept:being-towards-death',
  },
  {
    id: 'bad-faith-vs-defense',
    title: '自欺 vs 心理防御机制',
    subtitle: '意识主动逃避责任，还是无意识保护自我？',
    aId: 'existentialism:concept:bad-faith',
    bId: 'psychoanalysis:concept:defense-mechanisms',
  },
  {
    id: 'flow-vs-apatheia',
    title: '心流投入 vs 宁静无扰',
    subtitle: '巅峰投入的充盈感与外境不动心的共振',
    aId: 'positive-psychology:concept:flow',
    bId: 'stoicism:concept:apatheia',
  },
];

export const ISM_COMPARISON_MATRIX: IsmComparisonRow[] = [
  {
    ismId: 'existentialism',
    title: '存在主义',
    world: 'sky',
    coreQuestion: '没有预先给定的本质，人如何独自赋予自身意义？',
    humanNature: '无预设固定本质，唯有通过行动与选择塑造自我。',
    keyFigures: '萨特、加缪、克尔凯郭尔、海德格尔、波伏娃',
    classicBook: '《存在主义是一种人道主义》《西西弗神话》',
    modernUse: '职业转折抉择、打破社会剧本规训、直面存在孤独',
    misconception: '误以为「我想做什么就能做什么」，实则自由伴随沉重责任。',
  },
  {
    ismId: 'stoicism',
    title: '斯多葛主义',
    world: 'sky',
    coreQuestion: '在动荡与不可控的外境中，人如何守住理性与尊严？',
    humanNature: '具备理性潜能与社会亲和力，可自主训练判断与态度。',
    keyFigures: '芝诺、塞涅卡、爱比克泰德、马可·奥勒留',
    classicBook: '《手册》《沉思录》《致卢基里乌斯书简》',
    modernUse: '情绪稳定训练、CBT 认知重构哲学源头、抗压预案',
    misconception: '误以为「压抑一切情感当石头」，实则主张清醒转化毁灭性激情。',
  },
  {
    ismId: 'nihilism',
    title: '虚无主义',
    world: 'sky',
    coreQuestion: '当传统终极价值坍塌，世界真的毫无支撑吗？',
    humanNature: '习惯依赖外在偶像与现成答案，但也可重估创造价值。',
    keyFigures: '尼采、叔本华、屠格涅夫、齐奥朗',
    classicBook: '《快乐的科学》《父与子》《在绝望之巅》',
    modernUse: '看清消费主义与伪神叙事、走出虚无消费后的清醒重估',
    misconception: '误以为等于躺平毁灭一切，尼采实将虚无视为价值重生的过渡阶段。',
  },
  {
    ismId: 'psychoanalysis',
    title: '精神分析',
    world: 'sea',
    coreQuestion: '意识言行之下，有哪些潜意识欲望、防御与早期经验在起作用？',
    humanNature: '由冲动、防线与早期依恋编织，并非完全理性的透明体。',
    keyFigures: '弗洛伊德、荣格、安娜·弗洛伊德、温尼科特、拉康',
    classicBook: '《梦的解析》《自我与防御机制》《游戏与现实》',
    modernUse: '亲密关系依恋察觉、重复强迫识别、梦境与艺术象征解读',
    misconception: '误以为万物只能简化为童年创伤，实则强调通过言说重获自由。',
  },
  {
    ismId: 'positive-psychology',
    title: '积极心理学',
    world: 'sea',
    coreQuestion: '除了治疗心理创伤，什么让人真正感到生命蓬勃与意义感？',
    humanNature: '拥有品格优势、投入心流与归因重塑的客观发展潜能。',
    keyFigures: '塞利格曼、契克森米哈赖、弗雷德里克森、德韦克',
    classicBook: '《心流》《持续的幸福》《终身成长》',
    modernUse: '心流工作法、成长型思维教育、韧性与乐观归因训练',
    misconception: '误以为强制「假装快乐」，现代研究高度重视真实韧性与悲伤整合。',
  },
  {
    ismId: 'behaviorism',
    title: '行为主义',
    world: 'sea',
    coreQuestion: '环境线索与后续反馈如何精准地塑造或改变人的行为习惯？',
    humanNature: '对环境刺激与奖惩结果极其敏感的可塑学习有机体。',
    keyFigures: '巴甫洛夫、华生、斯金纳、托尔曼、班杜拉',
    classicBook: '《有机体的行为》《社会学习理论》《条件反射》',
    modernUse: '微习惯拆解设计、脱敏疗法、奖励机制拆解与防沉迷',
    misconception: '误以为否定一切心理体验，后期社会学习与认知地图已衔接内部表征。',
  },
];

export const LIFE_DILEMMAS: LifeDilemmaItem[] = [
  {
    id: 'meaning-loss',
    title: '感到一切按部就班却空虚迷茫，找不到人生意义',
    prompt: '外人看来一切正常，但夜深时常感到所有目标不过是别人递来的标准答案。',
    lenses: [
      {
        ismId: 'existentialism',
        ismTitle: '存在主义',
        world: 'sky',
        angle: '空虚往往是你拒绝继续活在「常人剧本」里的自由前夜：意义不是找出来的，而是选出来的。',
        nodeId: 'existentialism:concept:existence-precedes-essence',
        nodeTitle: '存在先于本质',
        slug: 'existence-precedes-essence',
      },
      {
        ismId: 'nihilism',
        ismTitle: '虚无主义',
        world: 'sky',
        angle: '追问现有意义是否建立在脆弱外物之上，试着用「积极重估」替代盲目焦虑。',
        nodeId: 'nihilism:concept:active-vs-passive-nihilism',
        nodeTitle: '积极虚无与消极虚无',
        slug: 'active-vs-passive-nihilism',
      },
      {
        ismId: 'positive-psychology',
        ismTitle: '积极心理学',
        world: 'sea',
        angle: '意义感（M）往往在「为比自己更大的课题投入」与心流行动中被具体建构出来。',
        nodeId: 'positive-psychology:concept:perma-model',
        nodeTitle: 'PERMA 幸福模型',
        slug: 'perma-model',
      },
    ],
  },
  {
    id: 'uncontrollable-loss',
    title: '遭遇突发变故、失业或被拒绝，陷入无休止的反刍与懊恼',
    prompt: '脑海不断重播「如果当时怎样就好了」，对无法挽回的结果感到深切失控。',
    lenses: [
      {
        ismId: 'stoicism',
        ismTitle: '斯多葛主义',
        world: 'sky',
        angle: '立刻把「已经发生的结果与他人的决定」划回外境清单，只守住你此刻如何回应的主权。',
        nodeId: 'stoicism:concept:dichotomy-of-control',
        nodeTitle: '控制二分法',
        slug: 'dichotomy-of-control',
      },
      {
        ismId: 'positive-psychology',
        ismTitle: '积极心理学',
        world: 'sea',
        angle: '觉察是否陷入「永久化、普遍化、个人化」的悲观归因，把一次失败界定为具体可改写的阶段信号。',
        nodeId: 'positive-psychology:concept:learned-optimism',
        nodeTitle: '习得性乐观与归因风格',
        slug: 'learned-optimism',
      },
    ],
  },
  {
    id: 'procrastination',
    title: '立了无数宏大计划，却总是在执行前拖延或刷手机到深夜',
    prompt: '并非缺乏道理，而是每次面对任务总被微小的即时刺激带偏。',
    lenses: [
      {
        ismId: 'behaviorism',
        ismTitle: '行为主义',
        world: 'sea',
        angle: '不要空谈意志力，重排环境线索与「微步塑造 (Shaping)」反馈回路，让起步阻力趋近于零。',
        nodeId: 'behaviorism:concept:extinction-and-shaping',
        nodeTitle: '消退与塑造',
        slug: 'extinction-and-shaping',
      },
      {
        ismId: 'existentialism',
        ismTitle: '存在主义',
        world: 'sky',
        angle: '审视拖延是否是一种「自欺」：害怕真正全力以赴后暴露能力边界，于是以未准备好来保护幻觉。',
        nodeId: 'existentialism:concept:bad-faith',
        nodeTitle: '自欺 (Bad Faith)',
        slug: 'bad-faith',
      },
    ],
  },
  {
    id: 'emotional-defense',
    title: '总在不该发火或逃避时情绪失控，事后自己都觉得莫名其妙',
    prompt: '理智上知道对方没有恶意，却在某个瞬间防线全线拉响警报。',
    lenses: [
      {
        ismId: 'psychoanalysis',
        ismTitle: '精神分析',
        world: 'sea',
        angle: '过度反应往往揭示了「移情」与「心理防御机制」正在替旧日脆弱经验站岗。',
        nodeId: 'psychoanalysis:concept:defense-mechanisms',
        nodeTitle: '防御机制',
        slug: 'defense-mechanisms',
      },
      {
        ismId: 'stoicism',
        ismTitle: '斯多葛主义',
        world: 'sky',
        angle: '在第一印象冲击情绪与你给出同意之间，拉出 5 秒清醒审视的空隙。',
        nodeId: 'stoicism:concept:apatheia',
        nodeTitle: '宁静无扰 (Apatheia)',
        slug: 'apatheia',
      },
    ],
  },
  {
    id: 'social-comparison',
    title: '极度在意他人的评价与凝视，很难坦然做真实的自己',
    prompt: '说话与抉择前先在心里预演几十种别人会怎么看、是否体面合群。',
    lenses: [
      {
        ismId: 'existentialism',
        ismTitle: '存在主义',
        world: 'sky',
        angle: '在他者的目光中我们极易被客体化、沦为被定义的物件，唯有在承担抉择中夺回主体性。',
        nodeId: 'existentialism:concept:the-other',
        nodeTitle: '他者',
        slug: 'the-other',
      },
      {
        ismId: 'positive-psychology',
        ismTitle: '积极心理学',
        world: 'sea',
        angle: '从证明「我很聪明」的固定型思维，转向「我在持续成长」的内在能力锚点。',
        nodeId: 'positive-psychology:concept:growth-mindset',
        nodeTitle: '成长型思维',
        slug: 'growth-mindset',
      },
    ],
  },
  {
    id: 'burnout-boredom',
    title: '日常高压紧绷却又隐隐枯竭，很久没有体验到全神贯注的喜悦',
    prompt: '工作时疲于应付，休息时又在无聊内耗中刷屏度过。',
    lenses: [
      {
        ismId: 'positive-psychology',
        ismTitle: '积极心理学',
        world: 'sea',
        angle: '寻找技能水平略低于或齐平挑战难度的高聚焦课题，主动搭建「心流通道」而非依赖被动躺平。',
        nodeId: 'positive-psychology:concept:flow',
        nodeTitle: '心流',
        slug: 'flow',
      },
      {
        ismId: 'stoicism',
        ismTitle: '斯多葛主义',
        world: 'sky',
        angle: '用《论生命之短暂》检视有多少精力被无意义的攀比与应酬吞噬，回收属于自己的整块时间。',
        nodeId: 'stoicism:book:on-the-shortness-of-life',
        nodeTitle: '《论生命之短暂》',
        slug: 'on-the-shortness-of-life',
      },
    ],
  },
];
