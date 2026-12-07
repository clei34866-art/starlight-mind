import { useCallback, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  COPPERPLATE_DEFAULTS,
  createCopperplateMaterial,
  setCopperplateDim,
  setCopperplateHighlight,
  setCopperplateSignalColor,
} from '../copperplate/copperplateShader';
import {
  CopperplateViewport,
  type CopperplateSceneHooks,
  type CopperplateSceneSetupContext,
  type SpatialAnnotation,
} from '../copperplate/CopperplateViewport';
import { loadCopperplateModel } from '../copperplate/loadCopperplateModel';
import { experimentSfx } from '../experiments/soundFx';
import { InstallationFrame } from './InstallationFrame';
import type {
  InstallationCommonProps,
  InstallationPartInfo,
  TeachingNote,
  TourStop,
} from './types';

interface EventCard {
  id: string;
  title: string;
  correctSide: 'within' | 'outside';
  enchiridionNote: string;
}

const EVENT_CARDS: EventCard[] = [
  {
    id: 'c1',
    title: '我对突如其来批评作何判断',
    correctSide: 'within',
    enchiridionNote: '《手册》第 1 章明确指出「判断与意见（hypolēpsis）」全在我们掌控之内。',
  },
  {
    id: 'c2',
    title: '出门遇暴雨导致地铁停运',
    correctSide: 'outside',
    enchiridionNote: '天气与公共运输属于外部偶然境遇，不在我们直接控制之内，执意愤怒只会自扰。',
  },
  {
    id: 'c3',
    title: '工作成果是否被别人称赞',
    correctSide: 'outside',
    enchiridionNote: '《手册》第 1 章明言「名声」属外物，将宁静寄托于他人嘴唇便等于交出自由。',
  },
  {
    id: 'c4',
    title: '是否履行承诺与保持正直',
    correctSide: 'within',
    enchiridionNote: '意愿（hormē）与品格实践是斯多葛唯一之善的基石，完全归「在我」一侧。',
  },
  {
    id: 'c5',
    title: '身体先天的体能极限或衰老',
    correctSide: 'outside',
    enchiridionNote: '爱比克泰德列举身体本身属外在条件；我们可以善用却不能命令它永不生病衰老。',
  },
  {
    id: 'c6',
    title: '面对挑衅时选择克制还是迁怒',
    correctSide: 'within',
    enchiridionNote: '外界刺激不会自动令你失控，真正按下愤怒开关的是你自己的同意判断。',
  },
  {
    id: 'c7',
    title: '家庭资产随宏观市场剧烈波动',
    correctSide: 'outside',
    enchiridionNote: '「财产」在《手册》第 1 章被归入「不在我」清单：可谨慎规划，但不可视为本体。',
  },
  {
    id: 'c8',
    title: '预先演练最坏情况时的镇定态度',
    correctSide: 'within',
    enchiridionNote: '逆境预演（premeditatio malorum）与情绪收敛完全出自自身心智的主动练习。',
  },
  {
    id: 'c9',
    title: '重要竞争者是否比自己更有背景',
    correctSide: 'outside',
    enchiridionNote: '他人的起点、职位或偏见属外境分配；比较只会损耗当下的专注投入。',
  },
  {
    id: 'c10',
    title: '把精力投入此时此刻的本分工作',
    correctSide: 'within',
    enchiridionNote: '冲动、欲望与厌恶的取向由自己定向，这正是可自主耕耘的全部疆域。',
  },
  {
    id: 'c11',
    title: '已经发生的过去失误或他人误解',
    correctSide: 'outside',
    enchiridionNote: '已成定局的过往无法改写，执着悔恨等于把现在的时间继续押给不可控之物。',
  },
  {
    id: 'c12',
    title: '对失落或匮乏采取感恩还是抱怨',
    correctSide: 'within',
    enchiridionNote: '欲望与厌恶（orexis / ekklisis）的节制由自我心智校准，是平静的直接入口。',
  },
];

const PARTS: InstallationPartInfo[] = [
  {
    id: 'pan-within',
    label: '左盘 ·「在我之事」',
    concept: '控制二分法（可控域）',
    explanation: '判断、意愿、欲望与厌恶归于自身心智之内——《手册》第 1 章称其本质自由、无人可夺。',
    nodeSlug: 'dichotomy-of-control',
    cameraPos: [-2.25, 1.95, 2.85],
    cameraTarget: [-0.88, 1.05, 0.0],
  },
  {
    id: 'pan-outside',
    label: '右盘 ·「不在我之事」',
    concept: '外境与可取无差别物',
    explanation: '身体、财产、名声与外部结果受制于他人与偶然；视为可控便生焦虑，学会悬置便得解放。',
    nodeSlug: 'preferred-indifferents',
    cameraPos: [2.25, 1.95, 2.85],
    cameraTarget: [0.88, 1.05, 0.0],
  },
  {
    id: 'balance-beam',
    label: '衡杆与支点',
    concept: '宁静无扰（Apatheia）',
    explanation: '天平在辨别清「在我 / 不在我」边界后重回平稳，恰如斯多葛学派不被非理性激情颠簸的内心状态。',
    nodeSlug: 'apatheia',
    cameraPos: [0.55, 2.15, 4.15],
    cameraTarget: [0.0, 1.15, 0.0],
  },
  {
    id: 'column-base',
    label: '多立克石柱底座',
    concept: '爱比克泰德与彩绘廊传统',
    explanation: '带沟槽的多立克石柱呼应雅典彩绘廊（Stoa Poikile）与斯多葛徽章，支撑整座理性的衡量器械。',
    nodeSlug: 'epictetus',
    cameraPos: [2.55, 1.35, 3.15],
    cameraTarget: [0.0, 0.72, 0.0],
  },
  {
    id: 'enchiridion-tablet',
    label: '《手册》石碑',
    concept: '《手册》第一章纲领',
    explanation: '门生阿里安记录的《手册》开篇第一句便立下整座装置的分类原则：「世上事物分两类……」',
    nodeSlug: 'enchiridion',
    cameraPos: [1.85, 1.12, 2.45],
    cameraTarget: [0.76, 0.28, 0.68],
  },
];

const TOUR_STOPS: TourStop[] = [
  {
    title: '多立克石柱与雅典彩绘廊底座',
    narration: '天平稳坐于带沟槽的多立克石柱上，呼应斯多葛在雅典长廊公开辩难、锤炼稳固心性的传统。',
    partId: 'column-base',
    cameraPos: [2.55, 1.35, 3.15],
    cameraTarget: [0.0, 0.72, 0.0],
    durationSec: 9,
  },
  {
    title: '左盘：完全在我掌控的心智行为',
    narration: '把判断、意愿与自身行动放入左盘——无论外界风雨，没有人能强迫你认同错误判断。',
    partId: 'pan-within',
    cameraPos: [-2.25, 1.95, 2.85],
    cameraTarget: [-0.88, 1.05, 0.0],
    durationSec: 9,
  },
  {
    title: '右盘：受制于外境的结果与名声',
    narration: '财产、健康、他人评价都落在右盘；把心平静置于右盘，必然随外部起伏震荡。',
    partId: 'pan-outside',
    cameraPos: [2.25, 1.95, 2.85],
    cameraTarget: [0.88, 1.05, 0.0],
    durationSec: 9,
  },
  {
    title: '衡杆回平：《手册》第一章的清醒',
    narration: '分清两盘边界之后，衡杆不再因误把外物当作自身所有而剧烈倾斜——这就是 Apatheia。',
    partId: 'balance-beam',
    cameraPos: [0.55, 2.15, 4.15],
    cameraTarget: [0.0, 1.15, 0.0],
    durationSec: 9,
  },
];

function tagObjectTree(obj: THREE.Object3D, partId: string, buckets: Map<string, THREE.Object3D[]>) {
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
  const arr = buckets.get(partId) ?? [];
  arr.push(obj);
  buckets.set(partId, arr);
}

export default function ControlScaleScene({
  ism,
  copperplateWorld,
  webglAvailable,
  onWebGLUnavailable,
  onOpenNodeSlug,
  onOpenExperiment,
}: InstallationCommonProps) {
  const [exploded, setExploded] = useState(false);
  const [placed, setPlaced] = useState<Record<string, 'within' | 'outside'>>({
    c1: 'within',
    c2: 'outside',
  });
  const [selectedCardId, setSelectedCardId] = useState<string>('c3');
  const [activePartId, setActivePartId] = useState<string | null>('balance-beam');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [fps, setFps] = useState<number | null>(null);
  const [renderTrigger, setRenderTrigger] = useState(0);
  const [teachingNote, setTeachingNote] = useState<TeachingNote>({
    title: '控制二分天平 ·《手册》第一章练习',
    body: '把下面 12 张生活事件卡拖入或点击放入左盘「在我」与右盘「不在我」，观察多立克石柱天平倾斜并对照爱比克泰德原典判断。',
    nodeSlug: 'dichotomy-of-control',
  });

  const leftCount = useMemo(
    () => Object.values(placed).filter((v) => v === 'within').length,
    [placed],
  );
  const rightCount = useMemo(
    () => Object.values(placed).filter((v) => v === 'outside').length,
    [placed],
  );

  const soundEnabledRef = useRef(false);
  soundEnabledRef.current = soundEnabled;

  const sceneStateRef = useRef({
    exploded: false,
    leftCount: 1,
    rightCount: 1,
    activePartId: 'balance-beam' as string | null,
  });

  sceneStateRef.current.exploded = exploded;
  sceneStateRef.current.leftCount = leftCount;
  sceneStateRef.current.rightCount = rightCount;
  sceneStateRef.current.activePartId = activePartId;

  const callbacksRef = useRef({ onOpenNodeSlug });
  callbacksRef.current.onOpenNodeSlug = onOpenNodeSlug;

  const assignCard = (cardId: string, side: 'within' | 'outside') => {
    const card = EVENT_CARDS.find((c) => c.id === cardId);
    if (!card) return;
    setPlaced((prev) => ({ ...prev, [cardId]: side }));
    setActivePartId(side === 'within' ? 'pan-within' : 'pan-outside');
    const isCorrect = card.correctSide === side;
    experimentSfx.coinBalance(soundEnabledRef.current, isCorrect);
    const prefix = isCorrect
      ? side === 'within'
        ? '【判断准确 · 归入可控域】'
        : '【判断准确 · 悬置外物】'
      : side === 'within'
        ? '【注意边界 · 误把外物揽入自身控制】'
        : '【注意边界 · 忽略了可自主调整的内部态度】';
    setTeachingNote({
      title: `${card.title}`,
      body: `${prefix} ${card.enchiridionNote}`,
      nodeSlug: side === 'within' ? 'dichotomy-of-control' : 'preferred-indifferents',
    });

    const nextPending = EVENT_CARDS.find((c) => c.id !== cardId && !placed[c.id]);
    if (nextPending) setSelectedCardId(nextPending.id);
    setRenderTrigger((k) => k + 1);
  };

  const handleSelectPart = useCallback(
    (partId: string, openDrawer = false) => {
      const part = PARTS.find((p) => p.id === partId);
      if (!part) return;
      setActivePartId(partId);
      setTeachingNote({
        title: `${part.label} · ${part.concept}`,
        body: part.explanation,
        nodeSlug: part.nodeSlug,
      });
      if (openDrawer) onOpenNodeSlug(part.nodeSlug);
      setRenderTrigger((k) => k + 1);
    },
    [onOpenNodeSlug],
  );

  const handleTourStepChange = useCallback((stop: TourStop | null) => {
    if (!stop) return;
    setActivePartId(stop.partId);
    const part = PARTS.find((p) => p.id === stop.partId);
    setTeachingNote({
      title: stop.title,
      body: stop.narration,
      nodeSlug: part?.nodeSlug ?? 'dichotomy-of-control',
    });
    setRenderTrigger((k) => k + 1);
  }, []);

  const setupScene = useCallback(
    ({ scene, requestRender }: CopperplateSceneSetupContext): CopperplateSceneHooks => {
      let disposed = false;
      let loadedDispose: (() => void) | null = null;
      const partGroups = new Map<string, THREE.Object3D[]>();
      const stageObjs: THREE.Object3D[] = [];

      let beam: THREE.Object3D | undefined;
      let leftPan: THREE.Object3D | undefined;
      let rightPan: THREE.Object3D | undefined;
      let pointerMesh: THREE.Object3D | undefined;

      const coinGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.028, 18);
      const withinCoinMat = createCopperplateMaterial({
        world: copperplateWorld,
        role: 'emissive',
        toneBias: 0.0,
        emissiveBoost: 0.18,
      });
      const outsideCoinMat = createCopperplateMaterial({
        world: copperplateWorld,
        role: 'brass',
        toneBias: 0.1,
        emissiveBoost: 0.25,
      });
      setCopperplateSignalColor(new THREE.Mesh(coinGeo, withinCoinMat), '#9DE2DC');

      const leftTokens: THREE.Mesh[] = [];
      const rightTokens: THREE.Mesh[] = [];
      for (let i = 0; i < 12; i += 1) {
        const ang = i * 1.45;
        const rad = i === 0 ? 0 : 0.14;
        const ox = Math.cos(ang) * rad;
        const oz = Math.sin(ang) * rad;
        const layerY = -0.76 + Math.floor(i / 4) * 0.032;

        const lt = new THREE.Mesh(coinGeo, withinCoinMat);
        lt.position.set(ox, layerY, oz);
        lt.userData.partId = 'pan-within';
        leftTokens.push(lt);

        const rt = new THREE.Mesh(coinGeo, outsideCoinMat);
        rt.position.set(ox, layerY, oz);
        rt.userData.partId = 'pan-outside';
        rightTokens.push(rt);
      }

      void loadCopperplateModel('/models/inst-stoicism.glb', copperplateWorld)
        .then((res) => {
          if (disposed) {
            res.dispose();
            return;
          }
          loadedDispose = res.dispose;
          scene.add(res.root);

          for (const [pid, list] of res.parts.entries()) {
            if (pid === 'stage') {
              stageObjs.push(...list);
              continue;
            }
            partGroups.set(pid, [...list]);
          }

          beam = res.byName.get('anim_scale_beam');
          leftPan = res.byName.get('anim_pan_within');
          rightPan = res.byName.get('anim_pan_outside');
          pointerMesh = res.byName.get('part_balance-beam__pointer');

          if (beam) tagObjectTree(beam, 'balance-beam', partGroups);
          if (leftPan) {
            tagObjectTree(leftPan, 'pan-within', partGroups);
            leftTokens.forEach((t) => leftPan!.add(t));
          }
          if (rightPan) {
            tagObjectTree(rightPan, 'pan-outside', partGroups);
            rightTokens.forEach((t) => rightPan!.add(t));
          }

          requestRender();
        })
        .catch(() => {});

      let currentTilt = 0;
      let explodeT = 0;

      return {
        update: (dt, elapsed) => {
          const st = sceneStateRef.current;

          stageObjs.forEach((o) => setCopperplateDim(o, 0.54));

          const targetExp = st.exploded ? 1 : 0;
          explodeT += (targetExp - explodeT) * Math.min(1, dt * 6);
          if (beam) {
            beam.position.y = 1.73 + explodeT * 0.24;
          }

          // Right-hand rule around +Z: positive alpha lowers LEFT pan (-0.98), raises RIGHT pan (+0.98)
          const diff = st.leftCount - st.rightCount;
          const isBalanced = Math.abs(diff) <= 1;
          const targetTilt = Math.max(-0.22, Math.min(0.22, diff * 0.048));
          const settleWave = Math.sin(elapsed * 2.2) * 0.004;
          currentTilt += (targetTilt + settleWave - currentTilt) * Math.min(1, dt * 4.5);

          if (beam) beam.rotation.z = currentTilt;
          // Counter-rotate pans to hang strictly plumb under gravity
          if (leftPan) leftPan.rotation.z = -currentTilt;
          if (rightPan) rightPan.rotation.z = -currentTilt;

          if (pointerMesh) {
            setCopperplateSignalColor(pointerMesh, isBalanced ? '#9DE2DC' : '#F5C76A');
          }

          leftTokens.forEach((tok, idx) => {
            tok.visible = idx < st.leftCount;
          });
          rightTokens.forEach((tok, idx) => {
            tok.visible = idx < st.rightCount;
          });

          for (const [id, objs] of partGroups.entries()) {
            const active = st.activePartId === id;
            for (const o of objs) {
              setCopperplateHighlight(o, active);
            }
          }
        },
        onHoverPart: () => {},
        onClickPart: (partId) => {
          const part = PARTS.find((p) => p.id === partId);
          if (!part) return;
          setActivePartId(partId);
          setTeachingNote({
            title: `${part.label} · ${part.concept}`,
            body: part.explanation,
            nodeSlug: part.nodeSlug,
          });
          callbacksRef.current.onOpenNodeSlug(part.nodeSlug);
        },
        dispose: () => {
          disposed = true;
          loadedDispose?.();
          coinGeo.dispose();
          withinCoinMat.dispose();
          outsideCoinMat.dispose();
        },
      };
    },
    [copperplateWorld],
  );

  const activePart = PARTS.find((p) => p.id === activePartId) ?? PARTS[2];
  const isBalanced = Math.abs(leftCount - rightCount) <= 1;

  const annotations = useMemo<SpatialAnnotation[]>(() => {
    return [
      {
        id: 'stoic-left',
        worldPos: [-1.12, 0.94, 0.0],
        label: `在我之事 · ${leftCount} 项`,
        sublabel: '判断、意愿与自身态度（可控）',
        tone: 'cyan',
        visible: true,
      },
      {
        id: 'stoic-beam',
        worldPos: [0.0, 2.12, 0.0],
        label: isBalanced ? '衡杆归平 · Apatheia' : leftCount > rightCount ? '重心偏「在我」一侧' : '重心偏外境一侧',
        sublabel: '分清可控边界，内心重回稳固',
        tone: isBalanced ? 'cyan' : 'gold',
        visible: true,
      },
      {
        id: 'stoic-right',
        worldPos: [1.12, 0.94, 0.0],
        label: `不在我之事 · ${rightCount} 项`,
        sublabel: '他人评价、过往与偶然（不可控）',
        tone: 'gold',
        visible: true,
      },
    ];
  }, [leftCount, rightCount, isBalanced]);

  const viewportParams = useMemo(
    () => ({
      ...COPPERPLATE_DEFAULTS,
      bloomStrength: 0.34,
    }),
    [],
  );

  const selectedCard = EVENT_CARDS.find((c) => c.id === selectedCardId) ?? EVENT_CARDS[0];

  return (
    <InstallationFrame
      ism={ism}
      title="斯多葛 · 控制二分天平"
      subtitle="12 张生活事件卡分类天平 · 多立克石柱底座呼应雅典彩绘廊"
      sourceRef="Epictetus《手册》第 1 章（Loeb / Oxford 通行本）"
      parts={PARTS}
      tourStops={TOUR_STOPS}
      activePartId={activePartId}
      exploded={exploded}
      webglAvailable={webglAvailable}
      fps={fps}
      teachingNote={teachingNote}
      linkedExperiment={{ id: 'milgram', label: '前往米尔格拉姆权威服从实验' }}
      stageTag={`${activePart.label} · 已分类 ${Object.keys(placed).length}/12`}
      stageNotice={teachingNote.body}
      soundEnabled={soundEnabled}
      onToggleSound={() => setSoundEnabled((s) => !s)}
      onToggleExplode={() => setExploded((v) => !v)}
      onSelectPart={handleSelectPart}
      onResetView={() => {
        setExploded(false);
        setActivePartId('balance-beam');
        setCameraResetNonce((n) => n + 1);
        setRenderTrigger((k) => k + 1);
      }}
      onOpenNodeSlug={onOpenNodeSlug}
      onOpenExperiment={onOpenExperiment}
      onTourStepChange={handleTourStepChange}
      viewport3D={
        <CopperplateViewport
          world={copperplateWorld}
          params={viewportParams}
          cameraPosition={activePart.cameraPos}
          cameraTarget={activePart.cameraTarget}
          cameraResetNonce={cameraResetNonce}
          annotations={annotations}
          renderTrigger={renderTrigger}
          ariaLabel="斯多葛控制二分天平 3D 思想装置"
          testId="installation-viewport"
          setupScene={setupScene}
          onFpsSample={setFps}
          onWebGLUnavailable={onWebGLUnavailable}
        />
      }
      fallback2D={
        <svg viewBox="0 0 360 200" className="mx-auto h-48 w-full max-w-[380px]">
          <rect x="166" y="102" width="28" height="84" fill="#131B3E" stroke="#D9A441" strokeWidth="1.4" />
          <g transform={`rotate(${Math.max(-18, Math.min(18, (rightCount - leftCount) * 4))}, 180, 96)`}>
            <line x1="72" y1="96" x2="288" y2="96" stroke="#F2DCA8" strokeWidth="3" />
            <line x1="72" y1="96" x2="72" y2="142" stroke="#E8C47A" />
            <line x1="288" y1="96" x2="288" y2="142" stroke="#E8C47A" />
            <rect x="44" y="142" width="56" height="10" rx="2" fill="#9DE2DC" />
            <rect x="260" y="142" width="56" height="10" rx="2" fill="#D9A441" />
            <text x="72" y="170" textAnchor="middle" fill="#9DE2DC" fontSize="14">
              在我 ({leftCount})
            </text>
            <text x="288" y="170" textAnchor="middle" fill="#E8C47A" fontSize="14">
              不在我 ({rightCount})
            </text>
          </g>
        </svg>
      }
      controls={
        <div className="space-y-3">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-medium text-[var(--text-primary)]">
              12 张日常事件卡（可拖拽或点击归盘）
            </span>
            <span className="num text-[var(--accent-gold-light)]">
              已置入 {Object.keys(placed).length}/12
            </span>
          </div>

          {/* Draggable / Clickable Event Card Chips */}
          <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {EVENT_CARDS.map((c) => {
              const side = placed[c.id];
              const isSelected = selectedCardId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', c.id);
                    setSelectedCardId(c.id);
                  }}
                  onClick={() => setSelectedCardId(c.id)}
                  className={`cursor-grab rounded-[var(--radius-tag)] border px-2 py-1 text-left text-[14px] leading-snug transition active:cursor-grabbing ${
                    isSelected
                      ? 'border-[var(--accent-gold)] bg-[var(--gold-veil)] text-[var(--text-ivory)]'
                      : side
                        ? 'border-[var(--border-subtle)] bg-[var(--bg-panel)]/75 text-[var(--text-muted)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-gold-border)]'
                  }`}
                >
                  <span className="line-clamp-1">
                    {side === 'within' ? '✓左 · ' : side === 'outside' ? '✓右 · ' : ''}
                    {c.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Two Pan Drop Zones + 1-Click Assignment */}
          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            <button
              type="button"
              data-testid="stoicism-drop-within"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || selectedCard.id;
                assignCard(id, 'within');
              }}
              onClick={() => assignCard(selectedCard.id, 'within')}
              className="cursor-pointer rounded-[var(--radius-control)] border border-[#9DE2DC]/60 bg-[#9DE2DC]/10 px-2.5 py-2 text-left text-[14px] transition hover:border-[#9DE2DC]"
            >
              <div className="font-medium text-[#9DE2DC]">
                放左盘：在我 ({leftCount})
              </div>
              <div className="text-[14px] text-[var(--text-muted)]">判断、意愿与自身态度</div>
            </button>

            <button
              type="button"
              data-testid="stoicism-drop-outside"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || selectedCard.id;
                assignCard(id, 'outside');
              }}
              onClick={() => assignCard(selectedCard.id, 'outside')}
              className="cursor-pointer rounded-[var(--radius-control)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 text-left text-[14px] transition hover:border-[var(--accent-gold-border)]"
            >
              <div className="font-medium text-[var(--accent-gold-light)]">
                放右盘：不在我 ({rightCount})
              </div>
              <div className="text-[14px] text-[var(--text-muted)]">他人评价、过往与偶然</div>
            </button>
          </div>
        </div>
      }
    />
  );
}
