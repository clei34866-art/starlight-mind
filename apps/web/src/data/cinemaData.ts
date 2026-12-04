import type { WorldId } from '@starlight/schema';

export interface FilmSceneCard {
  sceneTitle: string;
  quoteLine: string;
  analysis: string;
  linkedNodeIds: Array<{
    nodeId: string;
    title: string;
    slug: string;
    ismId: string;
    world: WorldId;
  }>;
}

export interface CinemaEntry {
  id: string;
  title: string;
  enTitle: string;
  year: number;
  director: string;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  tagline: string;
  sceneCard: FilmSceneCard;
}

export interface ViewingPath {
  id: string;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  filmId: string;
  filmTitle: string;
  summary: string;
  nodes: Array<{
    nodeId: string;
    title: string;
    slug: string;
    angle: string;
  }>;
}

export interface IsmTitleShortScript {
  ismId: string;
  title: string;
  enTitle: string;
  world: WorldId;
  openingLine: string;
  coreTension: string;
  epigraph: string;
}

export const CINEMA_ENTRIES: CinemaEntry[] = [
  // 存在主义 (4)
  {
    id: 'truman-show',
    title: '《楚门的世界》',
    enTitle: 'The Truman Show',
    year: 1998,
    director: '彼得·威尔',
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    tagline: '推开摄影棚布景门的一刻，在绝对自由之前独自承受真实的风。',
    sceneCard: {
      sceneTitle: '楼梯尽头推门走出穹顶',
      quoteLine: '「假如以后再也见不到你，祝你早安、午安、晚安。」',
      analysis:
        '摄影棚内的舒适与可预测象征预先写好剧本的他律生活；楚门走出布景，意味着放弃被照顾的虚幻确定性，投身「存在先于本质」的自由与焦虑。',
      linkedNodeIds: [
        {
          nodeId: 'existentialism:concept:existence-precedes-essence',
          title: '存在先于本质',
          slug: 'existence-precedes-essence',
          ismId: 'existentialism',
          world: 'sky',
        },
        {
          nodeId: 'existentialism:concept:bad-faith',
          title: '自欺 (Bad Faith)',
          slug: 'bad-faith',
          ismId: 'existentialism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'wild-strawberries',
    title: '《野草莓》',
    enTitle: 'Wild Strawberries',
    year: 1957,
    director: '英格玛·伯格曼',
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    tagline: '老医学教授在授勋前夕的漫长梦境与回溯，直面生命倒计时中的情感冰封。',
    sceneCard: {
      sceneTitle: '无指针时钟的死寂街道梦境',
      quoteLine: '「你在学术上卓有成就，却在生命中成了冷漠的欠债人。」',
      analysis:
        '伯格曼借伊萨克教授的梦境审判与车旅重逢，呼应海德格尔「向死而生」的觉醒：面对死亡期限并非令人绝望，而是催促人与当下重新建立真诚联结。',
      linkedNodeIds: [
        {
          nodeId: 'existentialism:concept:being-towards-death',
          title: '向死而生',
          slug: 'being-towards-death',
          ismId: 'existentialism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'seventh-seal',
    title: '《第七封印》',
    enTitle: 'The Seventh Seal',
    year: 1957,
    director: '英格玛·伯格曼',
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    tagline: '中世纪骑士与死神在海滩下棋，追问沉默宇宙中人类行动何以仍具尊严。',
    sceneCard: {
      sceneTitle: '山坡野草莓与牛奶的片刻温柔',
      quoteLine: '「我要记住这一刻：静谧、黄昏、一碗草莓与鲜奶。」',
      analysis:
        '即便死亡最终不可击败、天空也未给出确定神迹回应（荒诞），骑士仍用拖延的一步棋保护年轻艺人一家继续活下去。',
      linkedNodeIds: [
        {
          nodeId: 'existentialism:concept:absurd',
          title: '荒诞',
          slug: 'absurd',
          ismId: 'existentialism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'birdman',
    title: '《鸟人》',
    enTitle: 'Birdman',
    year: 2014,
    director: '亚利桑德罗·伊尼亚里图',
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    tagline: '在「他者凝视与流量评判」中挣扎的过气明星，撕破他人期待后的主体爆发。',
    sceneCard: {
      sceneTitle: '剧场后台穿内裤跑过时代广场',
      quoteLine: '「你把它当成爱，可真正想要的是被所有人仰慕。」',
      analysis:
        '当一个人的价值完全寄托于评论家、粉丝与社交点赞，自我便成了「他人即地狱」中的客体；一镜到底恰似存在瞬间逃不开的悬崖现场。',
      linkedNodeIds: [
        {
          nodeId: 'existentialism:concept:the-other',
          title: '他者',
          slug: 'the-other',
          ismId: 'existentialism',
          world: 'sky',
        },
      ],
    },
  },

  // 斯多葛主义 (4)
  {
    id: 'gladiator',
    title: '《角斗士》',
    enTitle: 'Gladiator',
    year: 2000,
    director: '雷德利·斯科特',
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    tagline: '罗马皇帝马可·奥勒留的托付与落难将军在荒野决斗场中的尊严守护。',
    sceneCard: {
      sceneTitle: '奥勒留帐中托付与麦田伸手虚抚',
      quoteLine: '「我们在今生所作的一切，将在永恒中回响。」',
      analysis:
        '无论从统帅跌落为奴隶多么惨烈，身份与自由契约属于外境流变；守住勇气、公正与不屈的德行选择却无人能夺走。',
      linkedNodeIds: [
        {
          nodeId: 'stoicism:figure:marcus-aurelius',
          title: '马可·奥勒留',
          slug: 'marcus-aurelius',
          ismId: 'stoicism',
          world: 'sky',
        },
        {
          nodeId: 'stoicism:concept:virtue-as-sole-good',
          title: '美德即唯一之善',
          slug: 'virtue-as-sole-good',
          ismId: 'stoicism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'into-the-wild',
    title: '《荒野生存》',
    enTitle: 'Into the Wild',
    year: 2007,
    director: '西恩·潘',
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    tagline: '放弃丰厚财产独入阿拉斯加荒原的青年，在极境自然与孤独书页间重认人类联结。',
    sceneCard: {
      sceneTitle: '142 号公交车遗稿上的最后领悟',
      quoteLine: '「唯有分享的幸福才是真实的。」',
      analysis:
        '初看是极简剥离「无差别外物」的斯多葛修习，结尾却深刻印证「亲和与世界公民」：真正的自足不是孤立绝世，而是懂得在关系里践行善。',
      linkedNodeIds: [
        {
          nodeId: 'stoicism:concept:oikeiosis-cosmopolitanism',
          title: '亲和与世界公民',
          slug: 'oikeiosis-cosmopolitanism',
          ismId: 'stoicism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'the-martian',
    title: '《火星救援》',
    enTitle: 'The Martian',
    year: 2015,
    director: '雷德利·斯科特',
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    tagline: '被遗落红色荒漠的植物学家不陷入懊恼，将绝境拆成一个个可执行的理性步聚。',
    sceneCard: {
      sceneTitle: '风暴后确认受伤与种土豆日记',
      quoteLine: '「你只能解决眼前这一个问题，再解决下一个。」',
      analysis:
        '最接近爱比克泰德控制二分法与冷静问题拆解：不为「为什么偏偏是我被抛下」白白耗尽氧气，而是立刻清点可控手牌。',
      linkedNodeIds: [
        {
          nodeId: 'stoicism:concept:dichotomy-of-control',
          title: '控制二分法',
          slug: 'dichotomy-of-control',
          ismId: 'stoicism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: '12-angry-men',
    title: '《十二怒汉》',
    enTitle: '12 Angry Men',
    year: 1957,
    director: '西德尼·吕美特',
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    tagline: '闷热封闭陪审室里的十一次反对 vs 一句冷静追问，展示不被情绪裹挟的公正理性。',
    sceneCard: {
      sceneTitle: '8 号陪审员稳重举手要求先谈五分钟',
      quoteLine: '「我只是想先把几处疑点摆到桌面上看清楚。」',
      analysis:
        '全室燥热与偏见怒火之下，8 号克制冲动、用事实与冷静审视把控「理智的同意权」，体现斯多葛宁静与公正美德。',
      linkedNodeIds: [
        {
          nodeId: 'stoicism:concept:apatheia',
          title: '宁静无扰 (Apatheia)',
          slug: 'apatheia',
          ismId: 'stoicism',
          world: 'sky',
        },
      ],
    },
  },

  // 虚无主义 (4)
  {
    id: 'everything-everywhere',
    title: '《瞬息全宇宙》',
    enTitle: 'Everything Everywhere All at Once',
    year: 2022,
    director: '关家永 / 丹尼尔·施纳特',
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    tagline: '面对吞噬万千平行宇宙的「万有贝果黑洞」，如何从消极虚无迈向温柔的重估？',
    sceneCard: {
      sceneTitle: '两块戈壁岩石在寂静悬崖边的对话',
      quoteLine: '「既然一切终究渺小无意义，我仍选择此时此地陪着你。」',
      analysis:
        '贝果黑洞象征「万物皆空」的消极虚无诱惑；石头母女与洗衣房和解则把尼采式的积极重估化为琐碎日常里的坚定选择。',
      linkedNodeIds: [
        {
          nodeId: 'nihilism:concept:active-vs-passive-nihilism',
          title: '积极虚无与消极虚无',
          slug: 'active-vs-passive-nihilism',
          ismId: 'nihilism',
          world: 'sky',
        },
        {
          nodeId: 'nihilism:concept:meaning-crisis',
          title: '现代意义危机与虚无克服',
          slug: 'meaning-crisis',
          ismId: 'nihilism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'fight-club',
    title: '《搏击俱乐部》',
    enTitle: 'Fight Club',
    year: 1999,
    director: '大卫·芬奇',
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    tagline: '被消费清单与白领空虚撕裂的失眠者，以激进毁坏测试虚无底线。',
    sceneCard: {
      sceneTitle: '公寓目录清单在屏幕浮现与地下搏击室规则',
      quoteLine: '「你买下的东西最后反过来占有了你。」',
      analysis:
        '影片先诊断出物质丰裕背后的深层意义塌方，也警示将反叛滑向盲目毁灭偶像并不会真正带来自我确立。',
      linkedNodeIds: [
        {
          nodeId: 'nihilism:concept:existential-nihilism',
          title: '存在虚无主义',
          slug: 'existential-nihilism',
          ismId: 'nihilism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'taxi-driver',
    title: '《出租车司机》',
    enTitle: 'Taxi Driver',
    year: 1976,
    director: '马丁·斯科塞斯',
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    tagline: '霓虹雨夜穿行不眠都市却找不到任何共鸣的孤独退伍青年。',
    sceneCard: {
      sceneTitle: '霓虹玻璃窗后漫无目的的凌晨空驶',
      quoteLine: '「孤寂跟着我走了这么多年，到处都是，从来没离开过。」',
      analysis:
        '生动呈现消极虚无与疏离感如何将人推向极端自我封闭与幻想性拯救。',
      linkedNodeIds: [
        {
          nodeId: 'nihilism:concept:cosmic-indifference',
          title: '宇宙漠然与哲学悲观主义',
          slug: 'cosmic-indifference',
          ismId: 'nihilism',
          world: 'sky',
        },
      ],
    },
  },
  {
    id: 'turin-horse',
    title: '《都灵之马》',
    enTitle: 'The Turin Horse',
    year: 2011,
    director: '贝拉·塔尔',
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    tagline: '呼应尼采在都灵拥抱受虐老马后精神崩溃的传说，六日风沙中的存在萎缩。',
    sceneCard: {
      sceneTitle: '狂风熄灭油灯后餐桌旁的缄默',
      quoteLine: '「风一直吹，水井渐渐干涸，连火种也不再燃烧。」',
      analysis:
        '以极简长镜头让「神圣光晕与自然秩序渐次撤出世界」变成肉眼可见的沉重体验。',
      linkedNodeIds: [
        {
          nodeId: 'nihilism:concept:death-of-god',
          title: '上帝已死与价值重估',
          slug: 'death-of-god',
          ismId: 'nihilism',
          world: 'sky',
        },
      ],
    },
  },

  // 行为主义 (4)
  {
    id: 'clockwork-orange',
    title: '《发条橙》',
    enTitle: 'A Clockwork Orange',
    year: 1971,
    director: '斯坦利·库布里克',
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    tagline: '撑开眼皮搭配催吐药剂的厌恶疗法：没有选择余地的「被迫行善」还算善吗？',
    sceneCard: {
      sceneTitle: '卢多维科嫌恶疗法椅上的强迫配对',
      quoteLine: '「当人无法再做选择时，他就不再是一个人了。」',
      analysis:
        '把巴甫洛夫古典嫌恶条件反射推向社会工程极端，引出激进行为主义与道德自由之间最尖锐的伦理反思。',
      linkedNodeIds: [
        {
          nodeId: 'behaviorism:concept:classical-conditioning',
          title: '经典条件反射',
          slug: 'classical-conditioning',
          ismId: 'behaviorism',
          world: 'sea',
        },
        {
          nodeId: 'behaviorism:concept:radical-behaviorism',
          title: '激进行为主义与环境决定',
          slug: 'radical-behaviorism',
          ismId: 'behaviorism',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'black-mirror-nosedive',
    title: '《黑镜：急转直下》',
    enTitle: 'Black Mirror: Nosedive',
    year: 2016,
    director: '乔·赖特',
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    tagline: '每一声清脆五星打分铃声都在实时塑形微笑与礼貌，揭示社会强化闭环。',
    sceneCard: {
      sceneTitle: '电梯与咖啡店里实时弹出的评分音效',
      quoteLine: '「每一句微笑寒暄，都只为了那一刻清脆的五星提示音。」',
      analysis:
        '将斯金纳操作性条件作用和间歇奖励音符嵌入日常社交网络，展示高频微反馈如何彻底重排人类自然情绪表达。',
      linkedNodeIds: [
        {
          nodeId: 'behaviorism:concept:operant-conditioning',
          title: '操作性条件作用',
          slug: 'operant-conditioning',
          ismId: 'behaviorism',
          world: 'sea',
        },
        {
          nodeId: 'behaviorism:concept:reinforcement-schedules',
          title: '强化程序',
          slug: 'reinforcement-schedules',
          ismId: 'behaviorism',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'the-wave',
    title: '《浪潮》',
    enTitle: 'The Wave',
    year: 2008,
    director: '丹尼斯·甘塞尔',
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    tagline: '五天之内从统一白衬衫到盲目口号：社会模仿与群体强化怎样迅速接管课堂。',
    sceneCard: {
      sceneTitle: '统一队形与标志手势在校园快速蔓延',
      quoteLine: '「只因站成一排穿同一件衬衫，没人再愿意质疑规则来源。」',
      analysis:
        '直观演示班杜拉观察学习、群体归属正强化与刺激泛化如何在短时间内让人迅速内化一套外部权威剧本。',
      linkedNodeIds: [
        {
          nodeId: 'behaviorism:concept:observational-learning',
          title: '观察学习与社会学习',
          slug: 'observational-learning',
          ismId: 'behaviorism',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'das-experiment',
    title: '《死亡实验》',
    enTitle: 'Das Experiment',
    year: 2001,
    director: '奥利弗·希施比格尔',
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    tagline: '模拟监狱角色分配和规则激励如何在几天内把普通人推入角色强化失控。',
    sceneCard: {
      sceneTitle: '48 小时后狱警组自然加码惩罚机制',
      quoteLine: '「一切不过是一个分配制服与权限的情景安排。」',
      analysis:
        '证明极端情景线索与及时强化权限可以戏剧性地扭曲先前秉持的性格准则。',
      linkedNodeIds: [
        {
          nodeId: 'behaviorism:concept:stimulus-generalization',
          title: '刺激泛化与分化',
          slug: 'stimulus-generalization',
          ismId: 'behaviorism',
          world: 'sea',
        },
      ],
    },
  },

  // 积极心理学 (4)
  {
    id: 'inside-out',
    title: '《头脑特工队》',
    enTitle: 'Inside Out',
    year: 2015,
    director: '彼特·道格特',
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    tagline: '快乐并非唯一主角——唯有允许忧伤被温柔接纳，记忆才真正长出复杂质感与心理韧性。',
    sceneCard: {
      sceneTitle: '乐乐放手让忧忧拥抱崩塌后的莱莉',
      quoteLine: '「有些记忆变成金黄与深蓝双色球，因为悲伤呼唤了支持与真实倾听。」',
      analysis:
        '堪称给第二代积极心理学的最佳视觉脚注：反对强迫乐观「只有开心才是好」，证明接纳脆弱与关系修复正是韧性的来源。',
      linkedNodeIds: [
        {
          nodeId: 'positive-psychology:concept:resilience',
          title: '心理韧性与创伤后成长',
          slug: 'resilience',
          ismId: 'positive-psychology',
          world: 'sea',
        },
        {
          nodeId: 'positive-psychology:concept:broaden-and-build',
          title: '积极情绪的拓展与建构',
          slug: 'broaden-and-build',
          ismId: 'positive-psychology',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'soul',
    title: '《心灵奇旅》',
    enTitle: 'Soul',
    year: 2020,
    director: '彼特·道格特',
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    tagline: '钢琴弹奏时的物我两忘（「心流」之境）与落地窗飘下那片梧桐落叶的「当下投入」。',
    sceneCard: {
      sceneTitle: '忘我之境与地铁风吹起微光落叶',
      quoteLine: '「火花不是人生预设目标，而是你准备好真正去活着的当下感官。」',
      analysis:
        '生花妙笔区分了令人执迷空虚的「执念执着」与全神贯注却又热爱微风和比萨香味的「心流投入 + 审美欣喜」。',
      linkedNodeIds: [
        {
          nodeId: 'positive-psychology:concept:flow',
          title: '心流',
          slug: 'flow',
          ismId: 'positive-psychology',
          world: 'sea',
        },
        {
          nodeId: 'positive-psychology:concept:perma-model',
          title: 'PERMA 幸福模型',
          slug: 'perma-model',
          ismId: 'positive-psychology',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'pursuit-of-happyness',
    title: '《当幸福来敲门》',
    enTitle: 'The Pursuit of Happyness',
    year: 2006,
    director: '加布里埃尔·穆奇诺',
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    tagline: '在地铁厕所过夜的父亲如何守住「归因希望」与可行动步骤，不滑向习得性无助。',
    sceneCard: {
      sceneTitle: '篮球场上保护孩子梦想后修正自省',
      quoteLine: '「如果有人说你做不到，别信；你有梦想就去护住它并行动。」',
      analysis:
        '极度困厄之中拆解高难度技能挑战、坚持每次把能挂出去的电话缩减时间提升效率，体现习得性乐观和自主成就感。',
      linkedNodeIds: [
        {
          nodeId: 'positive-psychology:concept:learned-optimism',
          title: '习得性乐观与归因风格',
          slug: 'learned-optimism',
          ismId: 'positive-psychology',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'walter-mitty',
    title: '《白日梦想家》',
    enTitle: 'The Secret Life of Walter Mitty',
    year: 2013,
    director: '本·斯蒂勒',
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    tagline: '在发呆脑内剧场与迈出一步登上火山滑板之间的成长型思维跨越。',
    sceneCard: {
      sceneTitle: '摄影师在雪山不按下快门的安静瞬间',
      quoteLine: '「开拓视野、冲破艰险、看见世界，这就是生活的目的。」',
      analysis:
        '从封闭安全区转向真实挑战经验，当行动与品格优势「勇气、好奇」汇流，焦虑发呆逐渐融解为真切投入。',
      linkedNodeIds: [
        {
          nodeId: 'positive-psychology:concept:growth-mindset',
          title: '成长型思维',
          slug: 'growth-mindset',
          ismId: 'positive-psychology',
          world: 'sea',
        },
      ],
    },
  },

  // 精神分析 (4)
  {
    id: 'inception',
    title: '《盗梦空间》',
    enTitle: 'Inception',
    year: 2010,
    director: '克里斯托弗·诺兰',
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    tagline: '层层下潜的四级梦境建筑，以及深海最底部被愧疚防卫囚禁的潜在记忆投影。',
    sceneCard: {
      sceneTitle: '电梯直下潜意识最底层的私人记忆密室',
      quoteLine: '「一个念头一旦在潜意识深深扎根，几乎很难彻底连根拔除。」',
      analysis:
        '潜意识投影守卫像免疫系统防御机制一样排斥外来入侵；越往下走越接近被压抑的情感创伤核心与自我原谅难题。',
      linkedNodeIds: [
        {
          nodeId: 'psychoanalysis:concept:dream-work',
          title: '梦的工作与显隐梦',
          slug: 'dream-work',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
        {
          nodeId: 'psychoanalysis:concept:unconscious',
          title: '潜意识',
          slug: 'unconscious',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'black-swan',
    title: '《黑天鹅》',
    enTitle: 'Black Swan',
    year: 2010,
    director: '达伦·阿罗诺夫斯基',
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    tagline: '温顺严苛「超我白天鹅」分裂出无法压抑的「阴影与黑天鹅」冲动张力。',
    sceneCard: {
      sceneTitle: '后台镜面中分裂出的黑暗羽翼幻象',
      quoteLine: '「完美不只是精准控制，更意味着放手释放。」',
      analysis:
        '极度要求完美的超我把所有攻击欲、欲望与嫉妒压入暗处，恰如荣格所述：你越否定自身阴影，阴影越以撕裂形式在舞台归来。',
      linkedNodeIds: [
        {
          nodeId: 'psychoanalysis:concept:id-ego-superego',
          title: '本我、自我与超我',
          slug: 'id-ego-superego',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
        {
          nodeId: 'psychoanalysis:figure:carl-jung',
          title: '卡尔·古斯塔夫·荣格',
          slug: 'carl-jung',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'shutter-island',
    title: '《禁闭岛》',
    enTitle: 'Shutter Island',
    year: 2010,
    director: '马丁·斯科塞斯',
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    tagline: '当真实记忆太痛到足以彻底压垮自我，防御机制搭建了一整座海岛侦探叙事保护自己。',
    sceneCard: {
      sceneTitle: '灯塔顶层摊开真相后的最后台阶对话',
      quoteLine: '「是作为怪物活着，还是作为好人死去？」',
      analysis:
        '堪称对「否认与解离防御机制」和精神分析治疗伦理最震撼的银幕呈现：防御不是撒谎，是脆弱自我为了活下去搭建的护城墙。',
      linkedNodeIds: [
        {
          nodeId: 'psychoanalysis:concept:defense-mechanisms',
          title: '防御机制',
          slug: 'defense-mechanisms',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
        {
          nodeId: 'psychoanalysis:concept:anxiety',
          title: '信号焦虑',
          slug: 'anxiety',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
      ],
    },
  },
  {
    id: 'mulholland-drive',
    title: '《穆赫兰道》',
    enTitle: 'Mulholland Drive',
    year: 2001,
    director: '大卫·林奇',
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    tagline: '前半段光鲜梦幻好莱坞幻想与后半段冷酷破碎现实，完全对应弗洛伊德「梦是压抑愿望的伪装满足」。',
    sceneCard: {
      sceneTitle: '寂静剧场里蓝色魔方开启后的醒转',
      quoteLine: '「这全是一场录好倒带重放的幻觉。」',
      analysis:
        '梦把现实里的嫉妒、被抛弃和愧疚重新剪辑换角（凝缩与移置），让主体在睡眠中暂且做了一回纯真天才赢家。',
      linkedNodeIds: [
        {
          nodeId: 'psychoanalysis:book:interpretation-of-dreams',
          title: '《梦的解析》',
          slug: 'interpretation-of-dreams',
          ismId: 'psychoanalysis',
          world: 'sea',
        },
      ],
    },
  },
];

export const VIEWING_PATHS: ViewingPath[] = [
  {
    id: 'vp-ex',
    ismId: 'existentialism',
    ismTitle: '存在主义',
    world: 'sky',
    filmId: 'truman-show',
    filmTitle: '《楚门的世界》',
    summary: '看楚门走出摄影棚，接着读完这 3 个核心存在节点',
    nodes: [
      { nodeId: 'existentialism:concept:existence-precedes-essence', title: '存在先于本质', slug: 'existence-precedes-essence', angle: '走出剧本才能亲手书写自己' },
      { nodeId: 'existentialism:concept:bad-faith', title: '自欺 (Bad Faith)', slug: 'bad-faith', angle: '留在安稳桃源岛便是拒绝自由' },
      { nodeId: 'existentialism:concept:radical-freedom', title: '绝对自由', slug: 'radical-freedom', angle: '推开大门独自承担风暴与未知' },
    ],
  },
  {
    id: 'vp-st',
    ismId: 'stoicism',
    ismTitle: '斯多葛主义',
    world: 'sky',
    filmId: 'the-martian',
    filmTitle: '《火星救援》',
    summary: '跟着荒漠独存的冷静行动家，拆解斯多葛三大实操法',
    nodes: [
      { nodeId: 'stoicism:concept:dichotomy-of-control', title: '控制二分法', slug: 'dichotomy-of-control', angle: '把抱怨停在门外，清点手里剩余氧气' },
      { nodeId: 'stoicism:concept:premeditatio-malorum', title: '逆境预演', slug: 'premeditatio-malorum', angle: '预案沙尘暴与气体泄漏每一步对策' },
      { nodeId: 'stoicism:concept:apatheia', title: '宁静无扰 (Apatheia)', slug: 'apatheia', angle: '用理性幽默抵抗孤立恐慌吞噬' },
    ],
  },
  {
    id: 'vp-ni',
    ismId: 'nihilism',
    ismTitle: '虚无主义',
    world: 'sky',
    filmId: 'everything-everywhere',
    filmTitle: '《瞬息全宇宙》',
    summary: '从吞噬一切的贝果黑洞出发，看懂消极虚无到积极重估的转折',
    nodes: [
      { nodeId: 'nihilism:concept:existential-nihilism', title: '存在虚无主义', slug: 'existential-nihilism', angle: '没有任何平行宇宙预设答案' },
      { nodeId: 'nihilism:concept:active-vs-passive-nihilism', title: '积极虚无与消极虚无', slug: 'active-vs-passive-nihilism', angle: '在坍塌之后主动立下温柔承诺' },
      { nodeId: 'nihilism:concept:meaning-crisis', title: '现代意义危机与虚无克服', slug: 'meaning-crisis', angle: '把无尽碎片收束回此刻真实拥抱' },
    ],
  },
  {
    id: 'vp-bh',
    ismId: 'behaviorism',
    ismTitle: '行为主义',
    world: 'sea',
    filmId: 'clockwork-orange',
    filmTitle: '《发条橙》',
    summary: '带着条件反射的震撼冲突，重读强化与人的尊严界线',
    nodes: [
      { nodeId: 'behaviorism:concept:classical-conditioning', title: '经典条件反射', slug: 'classical-conditioning', angle: '生理厌恶如何与审美音乐被强行捆绑' },
      { nodeId: 'behaviorism:concept:extinction-and-shaping', title: '消退与塑造', slug: 'extinction-and-shaping', angle: '对比「强迫消退」与尊重节奏的渐进塑造' },
      { nodeId: 'behaviorism:concept:radical-behaviorism', title: '激进行为主义与环境决定', slug: 'radical-behaviorism', angle: '反思社会控制与自由抉择边界' },
    ],
  },
  {
    id: 'vp-pp',
    ismId: 'positive-psychology',
    ismTitle: '积极心理学',
    world: 'sea',
    filmId: 'soul',
    filmTitle: '《心灵奇旅》',
    summary: '伴随爵士钢琴和阳光梧桐叶，读透心流、火花与 PERMA 模型',
    nodes: [
      { nodeId: 'positive-psychology:concept:flow', title: '心流', slug: 'flow', angle: '为什么忘记世俗功利只专注弹琴反而最忘我' },
      { nodeId: 'positive-psychology:concept:perma-model', title: 'PERMA 幸福模型', slug: 'perma-model', angle: '投入（E）与关系（R）如何编织幸福底座' },
      { nodeId: 'positive-psychology:concept:resilience', title: '心理韧性与创伤后成长', slug: 'resilience', angle: '从幻灭执念回归活在当下的复原力' },
    ],
  },
  {
    id: 'vp-pa',
    ismId: 'psychoanalysis',
    ismTitle: '精神分析',
    world: 'sea',
    filmId: 'shutter-island',
    filmTitle: '《禁闭岛》',
    summary: '重访岛上谜团，逐层潜入弗洛伊德冰山与防御机制深层',
    nodes: [
      { nodeId: 'psychoanalysis:concept:unconscious', title: '潜意识', slug: 'unconscious', angle: '海岸深处水下被反复遮蔽的记忆原型' },
      { nodeId: 'psychoanalysis:concept:defense-mechanisms', title: '防御机制', slug: 'defense-mechanisms', angle: '自我如何用虚构叙事挡住不可承受的伤痛' },
      { nodeId: 'psychoanalysis:concept:anxiety', title: '信号焦虑', slug: 'anxiety', angle: '风暴逼近灯塔时不断闪烁的自我警报' },
    ],
  },
];

export const ISM_TITLE_SHORTS: IsmTitleShortScript[] = [
  {
    ismId: 'existentialism',
    title: '存在主义',
    enTitle: 'EXISTENTIALISM · THE EMPTY PAGE',
    world: 'sky',
    openingLine: '如果你出生时，宇宙并没有为你写好任何说明书。',
    coreTension: '抛弃预设剧本的瞬间，焦虑与绝对自由一同升起。',
    epigraph: '人是被判定为自由的 —— 请开始你自己的第一笔。',
  },
  {
    ismId: 'stoicism',
    title: '斯多葛主义',
    enTitle: 'STOICISM · THE INNER CITADEL',
    world: 'sky',
    openingLine: '风浪决定船桅何去何从，但你的舵只握在自己手里。',
    coreTension: '将不能掌控的外部变局与完全属于自己的态度彻底划界。',
    epigraph: '扰乱人心的不是事件，而是我们对事件的判断。',
  },
  {
    ismId: 'nihilism',
    title: '虚无主义',
    enTitle: 'NIHILISM · REVALUATION OF ALL VALUES',
    world: 'sky',
    openingLine: '当一切旧日的终极依靠寂静崩解之后。',
    coreTension: '是被空无彻底吞没，还是亲自为荒原立下新的坐标系？',
    epigraph: '哪怕风雪重复千万次，我仍愿对这一瞬说「再来一遍」。',
  },
  {
    ismId: 'behaviorism',
    title: '行为主义',
    enTitle: 'BEHAVIORISM · THE SHAPING LOOP',
    world: 'sea',
    openingLine: '改变你的或许从来不是宏大的空想与口号。',
    coreTension: '微小的环境线索与每次恰当的及时反馈，正悄悄改写每日习惯。',
    epigraph: '设计友善的动作阶梯，行为本身就会为你积累信心。',
  },
  {
    ismId: 'positive-psychology',
    title: '积极心理学',
    enTitle: 'POSITIVE PSYCHOLOGY · SUNLIGHT LAYER',
    world: 'sea',
    openingLine: '止住流血之外，心理学还要追问什么让生命真正开花。',
    coreTension: '在技能与挑战齐头并进的投入瞬间，时间安静下来，心流亮起。',
    epigraph: '允许悲伤真实流淌，也敢于建构充满蓬勃张力的明天。',
  },
  {
    ismId: 'psychoanalysis',
    title: '精神分析',
    enTitle: 'PSYCHOANALYSIS · THE ABYSS ICEBERG',
    world: 'sea',
    openingLine: '理性自以为驾驶着整艘大船，水底冰山却默不作声。',
    coreTension: '那些说不出口的梦境、防御与重复关系，正等着被温柔看见。',
    epigraph: '潜意识未被觉察之前，常被误称为命运。',
  },
];
