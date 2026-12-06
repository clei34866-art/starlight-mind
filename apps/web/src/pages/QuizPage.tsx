import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FlipHorizontal,
  Layers,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { KnowledgeNode, Manifest, UniverseBundle, WorldId } from '@starlight/schema';
import { TopHudBar } from '../components/TopHudBar';
import { dataProvider } from '../data/provider';
import { QUIZ_QUESTIONS } from '../data/quizData';
import { useUserStore } from '../store/useUserStore';
import { Button, Card, ProgressBar, Tabs, Tag, useToastStore } from '../ui';
import { buildAnkiCsv, triggerFileDownload } from '../utils/exportNotes';

interface QuizPageProps {
  manifest: Manifest | null;
  onOpenSearch: () => void;
}

const ISM_TABS = [
  { id: 'all', label: '全部 60 题' },
  { id: 'existentialism', label: '存在主义' },
  { id: 'stoicism', label: '斯多葛主义' },
  { id: 'nihilism', label: '虚无主义' },
  { id: 'psychoanalysis', label: '精神分析' },
  { id: 'positive-psychology', label: '积极心理学' },
  { id: 'behaviorism', label: '行为主义' },
] as const;

export function QuizPage({ onOpenSearch }: QuizPageProps) {
  const navigate = useNavigate();
  const pushToast = useToastStore((s) => s.push);

  const visitedNodeIds = useUserStore((s) => s.visitedNodeIds);
  const reviewQueue = useUserStore((s) => s.reviewQueue);
  const studyDates = useUserStore((s) => s.studyDates);
  const notesMap = useUserStore((s) => s.notes);
  const recordQuizReview = useUserStore((s) => s.recordQuizReview);

  const [tab, setTab] = useState<'quiz' | 'match' | 'flashcards' | 'stats'>('quiz');
  const [ismFilter, setIsmFilter] = useState<string>('all');
  const [dueOnly, setDueOnly] = useState(false);

  // Quiz State
  const [qIdx, setQIdx] = useState(0);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [sessionStats, setSessionStats] = useState({ total: 0, correct: 0 });

  // Matching Game & Flashcards Universe Data
  const [bundle, setBundle] = useState<UniverseBundle | null>(null);
  useEffect(() => {
    let cancelled = false;
    void dataProvider.getUniverse().then((res) => {
      if (!cancelled) setBundle(res);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredQuestions = useMemo(() => {
    const nowIso = new Date().toISOString();
    return QUIZ_QUESTIONS.filter((q) => {
      if (ismFilter !== 'all' && q.ismId !== ismFilter) return false;
      if (dueOnly) {
        const rec = reviewQueue[q.id];
        if (!rec) return false;
        return Boolean(rec.lastWrongAt) || rec.nextDueAt <= nowIso;
      }
      return true;
    });
  }, [ismFilter, dueOnly, reviewQueue]);

  useEffect(() => {
    setQIdx(0);
    setPickedOpt(null);
  }, [ismFilter, dueOnly]);

  const currentQ = filteredQuestions[qIdx] ?? null;

  const handleAnswer = (optIdx: number) => {
    if (!currentQ || pickedOpt !== null) return;
    setPickedOpt(optIdx);
    const isCorrect = optIdx === currentQ.answerIndex;
    recordQuizReview(currentQ.id, currentQ.ismId, currentQ.nodeId, isCorrect);
    setSessionStats((s) => ({
      total: s.total + 1,
      correct: s.correct + (isCorrect ? 1 : 0),
    }));
  };

  // Matching Game Logic (6 concepts vs definitions)
  const [matchRound, setMatchRound] = useState(0);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const [matchErrors, setMatchErrors] = useState(0);

  const conceptPool = useMemo(() => {
    if (!bundle) return [];
    const targetIsms =
      ismFilter === 'all' ? bundle.isms : bundle.isms.filter((i) => i.id === ismFilter);
    const all: Array<{ id: string; title: string; def: string; world: WorldId }> = [];
    for (const ism of targetIsms) {
      for (const n of ism.nodes) {
        if (n.type === 'concept') {
          all.push({ id: n.id, title: n.title, def: n.definition, world: ism.world });
        }
      }
    }
    return all;
  }, [bundle, ismFilter]);

  const matchPair = useMemo(() => {
    if (conceptPool.length === 0) return { left: [], right: [] };
    const start = (matchRound * 5) % conceptPool.length;
    const picked: typeof conceptPool = [];
    for (let i = 0; i < Math.min(5, conceptPool.length); i++) {
      picked.push(conceptPool[(start + i) % conceptPool.length]);
    }
    // Deterministic shuffle of right column per round
    const right = [...picked].sort((a, b) =>
      ((a.id.charCodeAt(0) + matchRound * 7) % 13) - ((b.id.charCodeAt(0) + matchRound * 7) % 13),
    );
    return { left: picked, right };
  }, [conceptPool, matchRound]);

  const handleMatchRight = (rightId: string) => {
    if (!selectedLeft || matchedIds.has(rightId)) return;
    if (selectedLeft === rightId) {
      const next = new Set(matchedIds);
      next.add(rightId);
      setMatchedIds(next);
      setSelectedLeft(null);
      if (next.size === matchPair.left.length) {
        pushToast('太棒了！本组 5 对概念已全部配对成功', 'success');
      }
    } else {
      setMatchErrors((e) => e + 1);
      setSelectedLeft(null);
      pushToast('定义尚不匹配，再试一次', 'warning');
    }
  };

  // Flashcards state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

  const flashDeck = useMemo(() => {
    if (!bundle) return [];
    const list: Array<{ ismId: string; ismTitle: string; world: WorldId; node: KnowledgeNode }> = [];
    const targetIsms =
      ismFilter === 'all' ? bundle.isms : bundle.isms.filter((i) => i.id === ismFilter);
    for (const ism of targetIsms) {
      for (const node of ism.nodes) {
        list.push({ ismId: ism.id, ismTitle: ism.title, world: ism.world, node });
      }
    }
    return list;
  }, [bundle, ismFilter]);

  const currentFlash = flashDeck[flashIdx % Math.max(1, flashDeck.length)] ?? null;

  const dueCount = useMemo(() => {
    const nowIso = new Date().toISOString();
    return Object.values(reviewQueue).filter(
      (r) => Boolean(r.lastWrongAt) || r.nextDueAt <= nowIso,
    ).length;
  }, [reviewQueue]);

  const litTotal = Object.keys(visitedNodeIds).length;

  return (
    <div className="min-h-screen w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main className="mx-auto w-full max-w-[1160px] px-5 pb-20 pt-24 md:px-10 md:pt-28">
        <header className="mb-8 border-b border-[var(--border-subtle)] pb-6">
          <div className="flex items-center gap-2 text-[14px] text-[var(--text-muted)]">
            <Trophy className="h-4 w-4 text-[var(--accent-sky)]" />
            <span>练习、记忆强化与遗忘曲线</span>
          </div>
          <h1 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)] md:text-[40px]">
            思想自测 · 连连看 · 间隔闪卡
          </h1>
          <p className="mt-2 max-w-[44em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
            内建 60 道精准情景与概念辨析题，搭配 SM-2 间隔重复算法自动调度错题与待巩固卡片，支持一键导出 Anki 记忆包。
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <Tabs<'quiz' | 'match' | 'flashcards' | 'stats'>
              value={tab}
              onChange={setTab}
              items={[
                { id: 'quiz', label: '情景自测', count: QUIZ_QUESTIONS.length },
                { id: 'match', label: '概念连连看' },
                { id: 'flashcards', label: '闪卡模式' },
                { id: 'stats', label: '学习统计' },
              ]}
            />
          </div>
        </header>

        {/* Shared Ism Filter Strip */}
        {tab !== 'stats' && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {ISM_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIsmFilter(item.id)}
                className={`cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1 text-[14px] transition ${
                  ismFilter === item.id
                    ? 'border-[var(--accent-sky-border)] bg-[var(--accent-sky-soft)] font-medium text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                }`}
              >
                {item.label}
              </button>
            ))}

            {tab === 'quiz' && (
              <button
                type="button"
                onClick={() => setDueOnly((v) => !v)}
                className={`ml-auto cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-1 text-[14px] transition ${
                  dueOnly
                    ? 'border-[var(--accent-sea-border)] bg-[var(--accent-sea-soft)] font-medium text-[var(--accent-sea)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                }`}
              >
                待巩固 / 错题本 ({dueCount})
              </button>
            )}
          </div>
        )}

        {/* Tab 1: Quiz Mode */}
        {tab === 'quiz' && (
          currentQ ? (
            <Card world={currentQ.world} className="space-y-5 p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag tone={currentQ.world}>{currentQ.ismTitle}</Tag>
                  <span className="font-mono text-[14px] text-[var(--text-muted)]">
                    第 {qIdx + 1} / {filteredQuestions.length} 题
                  </span>
                </div>
                {sessionStats.total > 0 && (
                  <span className="text-[14px] text-[var(--text-secondary)]">
                    本次正确率：{Math.round((sessionStats.correct / sessionStats.total) * 100)}%（
                    {sessionStats.correct}/{sessionStats.total}）
                  </span>
                )}
              </div>

              <h2 className="font-serif-display text-[22px] font-bold leading-snug text-[var(--text-primary)]">
                {currentQ.question}
              </h2>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const answered = pickedOpt !== null;
                  const isCorrect = idx === currentQ.answerIndex;
                  const isPicked = idx === pickedOpt;

                  let style =
                    'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]';
                  if (answered) {
                    if (isCorrect) {
                      style = 'border-[var(--status-success)] bg-[var(--status-success)]/15 text-[var(--text-primary)]';
                    } else if (isPicked) {
                      style = 'border-[var(--status-error)] bg-[var(--status-error)]/15 text-[var(--text-primary)]';
                    } else {
                      style = 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] opacity-65';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => handleAnswer(idx)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border px-4 py-3.5 text-left text-[15px] transition ${style}`}
                    >
                      <span>
                        <span className="mr-2 font-mono text-[14px] text-[var(--text-muted)]">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </span>
                      {answered && isCorrect && (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--status-success)]" />
                      )}
                      {answered && isPicked && !isCorrect && (
                        <XCircle className="h-5 w-5 shrink-0 text-[var(--status-error)]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {pickedOpt !== null && (
                <div className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {pickedOpt === currentQ.answerIndex
                        ? '回答正确（SM-2 复习周期已延后巩固）'
                        : '待加强（已加入 SM-2 近期重点复习队列）'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/${currentQ.world}/${currentQ.ismId}/node/${currentQ.slug}`)
                      }
                      className="inline-flex cursor-pointer items-center gap-1 text-[14px] text-[var(--accent-sky)] hover:underline"
                    >
                      <span>追溯对应节点卡片</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-2 text-[14px] leading-[1.65] text-[var(--text-secondary)]">
                    {currentQ.explanation}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
                <Button
                  variant="secondary"
                  world="neutral"
                  disabled={qIdx === 0}
                  onClick={() => {
                    setQIdx((i) => Math.max(0, i - 1));
                    setPickedOpt(null);
                  }}
                >
                  上一题
                </Button>
                <Button
                  variant="primary"
                  world={currentQ.world}
                  onClick={() => {
                    setQIdx((i) => (i + 1) % filteredQuestions.length);
                    setPickedOpt(null);
                  }}
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  下一题
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-8 text-center">
              <p className="text-[15px] text-[var(--text-secondary)]">
                目前没有错题或到期待复习题目，先去体验标准题库吧！
              </p>
              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => setDueOnly(false)}
              >
                返回全部题目
              </Button>
            </Card>
          )
        )}

        {/* Tab 2: Concept Matching Game */}
        {tab === 'match' && (
          <Card className="space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                  概念与定义快速配对
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  先点击左侧概念，再点击右侧对应定义（已完成 {matchedIds.size} / {matchPair.left.length} · 误选 {matchErrors} 次）
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => {
                  setMatchRound((r) => r + 1);
                  setSelectedLeft(null);
                  setMatchedIds(new Set());
                  setMatchErrors(0);
                }}
              >
                换一组词条
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2.5">
                {matchPair.left.map((item) => {
                  const done = matchedIds.has(item.id);
                  const active = selectedLeft === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={done}
                      onClick={() => setSelectedLeft(item.id)}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[12px] border px-4 py-3 text-left text-[15px] font-medium transition ${
                        done
                          ? 'border-[var(--status-success)]/45 bg-[var(--status-success)]/12 text-[var(--status-success)]'
                          : active
                            ? 'border-[var(--accent-sky)] bg-[var(--accent-sky-soft)] text-[var(--text-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span>{item.title}</span>
                      {done && <CheckCircle2 className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {matchPair.right.map((item) => {
                  const done = matchedIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={done || !selectedLeft}
                      onClick={() => handleMatchRight(item.id)}
                      className={`w-full cursor-pointer rounded-[12px] border px-4 py-3 text-left text-[14px] leading-relaxed transition ${
                        done
                          ? 'border-[var(--status-success)]/45 bg-[var(--status-success)]/10 text-[var(--text-muted)] line-through'
                          : selectedLeft
                            ? 'border-[var(--accent-sea-border)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.def}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        )}

        {/* Tab 3: Flashcards + Anki CSV Export */}
        {tab === 'flashcards' && currentFlash && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--text-muted)]">
              <span>
                卡片 {(flashIdx % flashDeck.length) + 1} / {flashDeck.length} · 点击卡面翻转检验理解
              </span>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Download className="h-3.5 w-3.5" />}
                onClick={() => {
                  const csv = buildAnkiCsv(flashDeck, notesMap);
                  triggerFileDownload('starlight-flashcards-anki.csv', csv, 'text/csv;charset=utf-8');
                  pushToast(`已导出 ${flashDeck.length} 张 Anki CSV 记忆卡`, 'success');
                }}
              >
                导出当前卡组 Anki (.csv)
              </Button>
            </div>

            <Card
              world={currentFlash.world}
              className="flex min-h-[300px] cursor-pointer flex-col justify-between p-8"
              onClick={() => setFlashFlipped((f) => !f)}
            >
              <div className="flex items-center justify-between">
                <Tag tone={currentFlash.world}>{currentFlash.ismTitle}</Tag>
                <span className="inline-flex items-center gap-1 text-[14px] text-[var(--text-muted)]">
                  <FlipHorizontal className="h-4 w-4" />
                  <span>{flashFlipped ? '背面释义' : '正面概念（点击翻面）'}</span>
                </span>
              </div>

              {!flashFlipped ? (
                <div className="my-auto py-8 text-center">
                  <div className="font-mono text-[14px] text-[var(--text-muted)]">
                    {currentFlash.node.enTitle}
                  </div>
                  <h2 className="font-serif-display mt-2 text-[32px] font-bold text-[var(--text-primary)]">
                    {currentFlash.node.title}
                  </h2>
                  <p className="mt-3 text-[14px] text-[var(--text-secondary)]">
                    先在心里默念它的定义和核心观点，再翻看核对。
                  </p>
                </div>
              ) : (
                <div className="my-auto space-y-3 py-4">
                  <h3 className="font-serif-display text-[20px] font-bold text-[var(--text-primary)]">
                    {currentFlash.node.title}
                  </h3>
                  <p className="text-[16px] leading-[1.7] text-[var(--text-primary)]">
                    {currentFlash.node.definition}
                  </p>
                  <ul className="space-y-1 text-[14px] text-[var(--text-secondary)]">
                    {currentFlash.node.points.map((pt, i) => (
                      <li key={i}>· {pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/${currentFlash.world}/${currentFlash.ismId}/node/${currentFlash.node.slug}`,
                    )
                  }
                  className="cursor-pointer text-[14px] text-[var(--accent-sky)] hover:underline"
                >
                  查看完整原典与出处 →
                </button>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      recordQuizReview(
                        `fc:${currentFlash.node.id}`,
                        currentFlash.ismId,
                        currentFlash.node.id,
                        false,
                      );
                      setFlashFlipped(false);
                      setFlashIdx((i) => i + 1);
                    }}
                  >
                    没记住 · 稍后再练
                  </Button>
                  <Button
                    variant="primary"
                    world={currentFlash.world}
                    size="sm"
                    onClick={() => {
                      recordQuizReview(
                        `fc:${currentFlash.node.id}`,
                        currentFlash.ismId,
                        currentFlash.node.id,
                        true,
                      );
                      setFlashFlipped(false);
                      setFlashIdx((i) => i + 1);
                    }}
                  >
                    已掌握 · 下一张
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Tab 4: Learning Stats */}
        {tab === 'stats' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="p-5">
                <div className="text-[14px] text-[var(--text-muted)]">全站节点点亮数</div>
                <div className="font-serif-display mt-1 text-[34px] font-bold text-[var(--accent-sky)]">
                  {litTotal} <span className="text-[16px] font-normal text-[var(--text-muted)]">/ 144</span>
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-[14px] text-[var(--text-muted)]">累计探索打卡天数</div>
                <div className="font-serif-display mt-1 text-[34px] font-bold text-[var(--accent-sea)]">
                  {studyDates.length} <span className="text-[16px] font-normal text-[var(--text-muted)]">天</span>
                </div>
              </Card>
              <Card className="p-5">
                <div className="text-[14px] text-[var(--text-muted)]">SM-2 待复习巩固项</div>
                <div className="font-serif-display mt-1 text-[34px] font-bold text-[var(--status-warning)]">
                  {dueCount} <span className="text-[16px] font-normal text-[var(--text-muted)]">题</span>
                </div>
              </Card>
            </div>

            {bundle && (
              <Card className="space-y-4 p-6">
                <div className="flex items-center gap-2 text-[16px] font-semibold">
                  <Layers className="h-4 w-4 text-[var(--accent-sky)]" />
                  <span>六大主义探索进度分布</span>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {bundle.isms.map((ism) => {
                    const count = ism.nodes.filter((n) => Boolean(visitedNodeIds[n.id])).length;
                    return (
                      <div key={ism.id} className="space-y-1">
                        <ProgressBar
                          value={count}
                          max={ism.nodes.length}
                          world={ism.world}
                          label={`${ism.world === 'sky' ? '哲学星空' : '心理深海'} · ${ism.title}`}
                        />
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

            <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-2.5 text-[14px] text-[var(--text-secondary)]">
                <Sparkles className="h-4 w-4 text-[var(--accent-sea)]" />
                <span>想查看自己的 144 星辰个人星图与笔记备份导出吗？</span>
              </div>
              <Button variant="secondary" onClick={() => navigate('/my-stars')}>
                打开我的星图档案
              </Button>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
