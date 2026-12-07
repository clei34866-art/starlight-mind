import { Suspense, lazy, useCallback, useEffect, useState, type ComponentType } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, FlaskConical, ShieldAlert } from 'lucide-react';
import { useUserStore } from '../../store/useUserStore';
import type { ExperimentCommonProps, ExperimentId } from '../../three/experiments/types';
import { hasWebGLSupport } from '../../utils/webglSupport';
import { EmblemDraw } from '../art';

const LazyPavlovScene = lazy(() => import('../../three/experiments/PavlovExperimentScene'));
const LazyMilgramScene = lazy(() => import('../../three/experiments/MilgramExperimentScene'));
const LazyHawthorneScene = lazy(() => import('../../three/experiments/HawthorneExperimentScene'));

interface ExperimentDossier {
  id: ExperimentId;
  tabLabel: string;
  emblemIsmId: string;
  title: string;
  yearAndResearcher: string;
  designSummary: string;
  findingsSummary: string;
  ethicsAndCritique: string;
  sources: string[];
  linkedNodes: Array<{ label: string; path: string }>;
  Component: ComponentType<ExperimentCommonProps>;
}

const EXPERIMENT_DOSSIERS: Record<ExperimentId, ExperimentDossier> = {
  pavlov: {
    id: 'pavlov',
    tabLabel: '巴甫洛夫条件反射 (1903)',
    emblemIsmId: 'behaviorism',
    title: '巴甫洛夫经典条件反射实验室（实验台与机械计滴器）',
    yearAndResearcher: '1903 年马德里大会首次报告 / 1927 年汇集专著 · Ivan Petrovich Pavlov（圣彼得堡帝国实验医学研究所）',
    designSummary:
      '实验台固定受试犬（仅以平面剪影呈现），外科导管连接唾液腺与机械/光学计滴器，将中性刺激 CS（节拍器/蜂鸣）与食物粉末 US 按时距反复配对；随后单呈 CS 检验消退，静息后复测自发恢复。',
    findingsSummary:
      '经过多次稳定配对后，单独呈现节拍器即可诱发唾液分泌（CR）；撤除 US 后 CR 随试次递增而递减至消退，但休息后再次出现 CS 仍能短暂出现自发恢复。（注：界面曲线按经典条件反射范式呈现习得与消退趋势）',
    ethicsAndCritique:
      '现代动物研究伦理（3R 原则：替代、减少、优化）审视下，清醒犬只的外科慢性唾液瘘管造瘘与长时间束缚架固定具有显著动物福利争议。',
    sources: [
      'Pavlov, I. P. (1927). Conditioned Reflexes (G. V. Anrep, Trans.). Oxford University Press.',
      'Todes, D. P. (2014). Ivan Pavlov: A Russian Life in Science. Oxford University Press.',
    ],
    linkedNodes: [
      { label: '经典条件反射', path: '/sea/behaviorism/node/classical-conditioning' },
      { label: '伊万·巴甫洛夫', path: '/sea/behaviorism/node/ivan-pavlov' },
      { label: '《条件反射》', path: '/sea/behaviorism/node/conditioned-reflexes' },
    ],
    Component: LazyPavlovScene,
  },
  milgram: {
    id: 'milgram',
    tabLabel: '米尔格拉姆权威服从 (1961)',
    emblemIsmId: 'existentialism',
    title: '米尔格拉姆电击发生器控制台（15V–450V · 30 档开关）',
    yearAndResearcher: '1961–1962 年耶鲁大学施测，1963 年首发论文 · Stanley Milgram（耶鲁大学心理学系）',
    designSummary:
      '以「惩罚与记忆学习研究」为掩盖故事，受试者一律抽签任「老师」，隔壁同谋「学生」绑于未真实通电的椅子上。发生器设 30 个开关（15V 递增至 450V），由 Slight Shock 至 Danger: Severe Shock 与 XXX 分级，犹豫时主试以 4 句渐进指令督促继续。（注：开关分档按 1963 年原论文描述复原）',
    findingsSummary:
      '经典 Experiment 1（声音反馈基线）中，40 名受试者 100% 推至 300V（首次激烈抗拒节点），26 人（65.0%）一直按完最高 450V 开关。后续 18 项变体表明权威距离或同伴反抗会显著改变服从比例。',
    ethicsAndCritique:
      '受试者经历剧烈出汗、颤抖与应激反应，且涉及系统性欺骗与对自由退出权的权威施压；该实验直接推动现代 APA 伦理规范与大学 IRB 审查制度确立。',
    sources: [
      'Milgram, S. (1963). Behavioral Study of Obedience. Journal of Abnormal and Social Psychology, 67(4), 371–378.',
      'Milgram, S. (1974). Obedience to Authority: An Experimental View. Harper & Row.',
    ],
    linkedNodes: [
      { label: '自欺 (Bad Faith)', path: '/sky/existentialism/node/bad-faith' },
      { label: '激进行为主义与环境控制', path: '/sea/behaviorism/node/radical-behaviorism' },
    ],
    Component: LazyMilgramScene,
  },
  hawthorne: {
    id: 'hawthorne',
    tabLabel: '霍桑工厂与学术质疑 (1924)',
    emblemIsmId: 'positive-psychology',
    title: '霍桑工厂继电器装配室（工作台、照明与实证再检验）',
    yearAndResearcher: '1924–1932 年芝加哥霍桑工厂 · NRC 照明研究组 / Elton Mayo, Fritz J. Roethlisberger & William J. Dickson',
    designSummary:
      '初期检验车间照度变化（提高、降低、甚至假意更换同瓦数灯泡）对产量的影响；后续在继电器装配测验室持续追踪小团队工人在工作制与激励变更下的长期产量记录。',
    findingsSummary:
      '传统教科书概括为「霍桑效应」（因感到受重视与观察而普遍增产）。但 Levitt & List (2011) 对找回原始周报的计量重检验显示“周日换灯 / 周一天然反弹”与季节日照混杂严重，不支持典型照明效应；Parsons (1974) 则认为即时计件反馈与自主团队激励才是核心因素。',
    ethicsAndCritique:
      '原始现场测试并未对工人作完整事前研究知情披露，且测验室中途替换了两名被视作配合度不足的工人（见 Roethlisberger & Dickson, 1939），引发后续组织现场研究知情边界探讨。',
    sources: [
      'Roethlisberger, F. J., & Dickson, W. J. (1939). Management and the Worker. Harvard University Press.',
      'Levitt, S. D., & List, J. A. (2011). American Economic Journal: Applied Economics, 3(1), 224–238.',
      'Parsons, H. M. (1974). What Happened at Hawthorne? Science, 183(4128), 922–932.',
    ],
    linkedNodes: [
      { label: '操作性条件反馈', path: '/sea/behaviorism/node/operant-conditioning' },
      { label: '工作投入与心流', path: '/sea/positive-psychology/node/flow' },
    ],
    Component: LazyHawthorneScene,
  },
};

interface ClassicExperimentsSectionProps {
  activeExp: ExperimentId;
  onSelectExp: (id: ExperimentId) => void;
}

export function ClassicExperimentsSection({
  activeExp,
  onSelectExp,
}: ClassicExperimentsSectionProps) {
  const navigate = useNavigate();
  const markVisited3D = useUserStore((s) => s.markVisited3D);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => hasWebGLSupport());
  const dossier = EXPERIMENT_DOSSIERS[activeExp] ?? EXPERIMENT_DOSSIERS.pavlov;
  const ActiveScene = dossier.Component;

  useEffect(() => {
    markVisited3D(`exp:${activeExp}`);
  }, [activeExp, markVisited3D]);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglAvailable(false);
  }, []);

  return (
    <section data-testid="classic-experiments-section" className="space-y-6">
      {/* 3 Experiment Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {(['pavlov', 'milgram', 'hawthorne'] as ExperimentId[]).map((id) => {
          const item = EXPERIMENT_DOSSIERS[id];
          const active = activeExp === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`classic-exp-tab-${id}`}
              onClick={() => onSelectExp(id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-4 py-2 text-[14px] transition ${
                active
                  ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] font-medium text-[var(--accent-gold-light)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FlaskConical className="h-4 w-4" strokeWidth={1.5} />
              <span>{item.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Main 3D / 2D Interactive Instrument */}
      <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 md:p-6">
        <h2 className="font-serif-display mb-4 text-[22px] font-bold text-[var(--text-ivory)]">
          {dossier.title}
        </h2>

        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <EmblemDraw ismId={dossier.emblemIsmId} size={100} playKey={`exp-load-${dossier.id}`} />
              <div className="text-[14px] text-[var(--accent-gold-light)]">
                正在加载铜版画 3D 实验仪器…
              </div>
            </div>
          }
        >
          <ActiveScene
            webglAvailable={webglAvailable}
            onWebGLUnavailable={handleWebGLUnavailable}
            onNavigateNode={(p) => navigate(p)}
          />
        </Suspense>
      </div>

      {/* Structured Historical & Ethical Dossier per Project Book §7 E Group */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
          <div className="text-[14px] font-medium text-[var(--accent-gold-light)]">
            年份、研究者与实验设计
          </div>
          <p className="mt-2 text-[14px] font-medium text-[var(--text-primary)]">
            {dossier.yearAndResearcher}
          </p>
          <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
            {dossier.designSummary}
          </p>
          <p className="mt-2.5 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">核心结果：</strong>
            {dossier.findingsSummary}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
          <div className="flex items-center gap-2 text-[14px] font-medium text-[var(--accent-gold-light)]">
            <ShieldAlert className="h-4 w-4" strokeWidth={1.5} />
            <span>伦理争议、学术质疑与可核查出处</span>
          </div>
          <p className="mt-2 text-[14px] leading-[1.7] text-[var(--text-secondary)]">
            {dossier.ethicsAndCritique}
          </p>
          <ul className="mt-3 space-y-1 text-[14px] text-[var(--text-muted)]">
            {dossier.sources.map((src) => (
              <li key={src}>· {src}</li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {dossier.linkedNodes.map((n) => (
              <button
                key={n.path}
                type="button"
                onClick={() => navigate(n.path)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--gold-veil)] px-3 py-1 text-[14px] text-[var(--accent-gold-light)] hover:border-[var(--accent-gold)]"
              >
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{n.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
