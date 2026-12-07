import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WorldId } from '@starlight/schema';
import type { ThemeMode } from '@starlight/design-tokens';

export interface QuizReviewItem {
  questionId: string;
  ismId: string;
  nodeId: string;
  reps: number;
  intervalDays: number;
  ease: number;
  nextDueAt: string;
  lastWrongAt?: string;
}

export interface FilmNote {
  filmId: string;
  filmTitle: string;
  ismId: string;
  nodeIds: string[];
  text: string;
  updatedAt: string;
}

export interface NodeNote {
  nodeId: string;
  slug: string;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  nodeTitle: string;
  text: string;
  updatedAt: string;
}

export type SkyIsmId = 'stoicism' | 'existentialism' | 'nihilism';
export type SeaIsmId = 'behaviorism' | 'positive-psychology' | 'psychoanalysis';

export interface LabResult {
  completedAt: string;
  scores: Record<string, number>;
  skyAxis: number;
  seaAxis: number;
  topSkyIsmId: SkyIsmId;
  topSeaIsmId: SeaIsmId;
  archetypeId: string;
  archetypeTitle: string;
  archetypeEnTitle: string;
  archetypeTagline: string;
  archetypePortrait: string;
  tensionQuote: { text: string; attribution: string };
  position3D: [number, number, number];
  recommendedNodeIds: string[];
}

export interface LastReadRecord {
  path: string;
  title: string;
  ismId: string;
  ismTitle: string;
  world: WorldId;
  updatedAt: string;
}

interface PersistedUserState {
  schemaVersion: 1;
  theme: ThemeMode;
  visitedNodeIds: Record<string, string>;
  visited3DIds: Record<string, string>;
  favorites: string[];
  notes: Record<string, NodeNote>;
  filmNotes: Record<string, FilmNote>;
  reviewQueue: Record<string, QuizReviewItem>;
  studyDates: string[];
  labResult: LabResult | null;
  lastRead: LastReadRecord | null;
}

interface UserStore extends PersistedUserState {
  ambientSoundEnabled: boolean;
  setTheme: (theme: ThemeMode) => void;
  markVisited: (nodeId: string) => void;
  markVisited3D: (sceneId: string) => void;
  setLastRead: (record: Omit<LastReadRecord, 'updatedAt'>) => void;
  toggleFavorite: (nodeId: string) => void;
  saveNote: (payload: Omit<NodeNote, 'updatedAt'>) => void;
  deleteNote: (nodeId: string) => void;
  saveFilmNote: (payload: Omit<FilmNote, 'updatedAt'>) => void;
  recordQuizReview: (questionId: string, ismId: string, nodeId: string, correct: boolean) => void;
  saveLabResult: (result: LabResult) => void;
  clearLabResult: () => void;
  setAmbientSoundEnabled: (enabled: boolean) => void;
  toggleAmbientSound: () => void;
  exportNotesMarkdown: () => string;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; error?: string };
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      schemaVersion: 1,
      theme: 'auto',
      visitedNodeIds: {},
      visited3DIds: {},
      favorites: [],
      notes: {},
      filmNotes: {},
      reviewQueue: {},
      studyDates: [],
      labResult: null,
      lastRead: null,
      ambientSoundEnabled: false,

      setTheme: (theme) => set({ theme }),

      setLastRead: (record) =>
        set({
          lastRead: {
            ...record,
            updatedAt: new Date().toISOString(),
          },
        }),

      markVisited: (nodeId) => {
        const existing = get().visitedNodeIds[nodeId];
        const today = todayKey();
        const hasToday = get().studyDates.includes(today);
        if (existing && hasToday) return;
        set((state) => ({
          visitedNodeIds: existing
            ? state.visitedNodeIds
            : {
                ...state.visitedNodeIds,
                [nodeId]: new Date().toISOString(),
              },
          studyDates: hasToday ? state.studyDates : [...state.studyDates.slice(-89), today],
        }));
      },

      markVisited3D: (sceneId) => {
        const existing = get().visited3DIds[sceneId];
        const today = todayKey();
        const hasToday = get().studyDates.includes(today);
        if (existing && hasToday) return;
        set((state) => ({
          visited3DIds: existing
            ? state.visited3DIds
            : {
                ...state.visited3DIds,
                [sceneId]: new Date().toISOString(),
              },
          studyDates: hasToday ? state.studyDates : [...state.studyDates.slice(-89), today],
        }));
      },

      toggleFavorite: (nodeId) => {
        set((state) => {
          const exists = state.favorites.includes(nodeId);
          return {
            favorites: exists
              ? state.favorites.filter((id) => id !== nodeId)
              : [...state.favorites, nodeId],
          };
        });
      },

      saveNote: (payload) => {
        const trimmed = payload.text;
        set((state) => {
          if (!trimmed.trim()) {
            const next = { ...state.notes };
            delete next[payload.nodeId];
            return { notes: next };
          }
          return {
            notes: {
              ...state.notes,
              [payload.nodeId]: {
                ...payload,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        });
      },

      deleteNote: (nodeId) => {
        set((state) => {
          const next = { ...state.notes };
          delete next[nodeId];
          return { notes: next };
        });
      },

      saveFilmNote: (payload) => {
        set((state) => {
          const trimmed = payload.text.trim();
          const next = { ...state.filmNotes };
          if (!trimmed) {
            delete next[payload.filmId];
            return { filmNotes: next };
          }
          next[payload.filmId] = { ...payload, updatedAt: new Date().toISOString() };
          return { filmNotes: next };
        });
      },

      recordQuizReview: (questionId, ismId, nodeId, correct) => {
        set((state) => {
          const prev = state.reviewQueue[questionId];
          let reps = prev ? prev.reps : 0;
          let ease = prev ? prev.ease : 2.5;
          let intervalDays = prev ? prev.intervalDays : 1;

          if (correct) {
            reps += 1;
            intervalDays = reps === 1 ? 1 : reps === 2 ? 4 : Math.round(intervalDays * ease);
            ease = Math.min(3.0, Number((ease + 0.08).toFixed(2)));
          } else {
            reps = 0;
            intervalDays = 0;
            ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
          }

          const nextDate = new Date(Date.now() + intervalDays * 86400_000).toISOString();
          return {
            reviewQueue: {
              ...state.reviewQueue,
              [questionId]: {
                questionId,
                ismId,
                nodeId,
                reps,
                intervalDays,
                ease,
                nextDueAt: nextDate,
                lastWrongAt: correct ? prev?.lastWrongAt : new Date().toISOString(),
              },
            },
          };
        });
      },

      saveLabResult: (result) => set({ labResult: result }),
      clearLabResult: () => set({ labResult: null }),

      setAmbientSoundEnabled: (enabled) => set({ ambientSoundEnabled: enabled }),
      toggleAmbientSound: () =>
        set((state) => ({ ambientSoundEnabled: !state.ambientSoundEnabled })),

      exportNotesMarkdown: () => {
        const notes = Object.values(get().notes);
        if (notes.length === 0) {
          return '# 星空心灵 · 我的笔记\n\n暂无笔记。\n';
        }
        const byIsm = new Map<string, NodeNote[]>();
        for (const n of notes) {
          const group = byIsm.get(n.ismTitle) ?? [];
          group.push(n);
          byIsm.set(n.ismTitle, group);
        }

        const lines: string[] = [
          '# 星空心灵 · 我的学习笔记',
          `> 导出时间：${new Date().toLocaleString('zh-CN')}`,
          '',
        ];
        for (const [ismTitle, list] of byIsm.entries()) {
          lines.push(`## ${ismTitle}`, '');
          list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
          for (const item of list) {
            lines.push(`### ${item.nodeTitle}`);
            lines.push(`- 更新时间：${new Date(item.updatedAt).toLocaleString('zh-CN')}`);
            lines.push('', item.text.trim(), '');
          }
        }
        return lines.join('\n');
      },

      exportBackupJson: () => {
        const {
          schemaVersion,
          theme,
          visitedNodeIds,
          visited3DIds,
          favorites,
          notes,
          filmNotes,
          reviewQueue,
          studyDates,
          labResult,
        } = get();
        return JSON.stringify(
          {
            schemaVersion,
            exportedAt: new Date().toISOString(),
            theme,
            visitedNodeIds,
            visited3DIds,
            favorites,
            notes,
            filmNotes,
            reviewQueue,
            studyDates,
            labResult,
          },
          null,
          2,
        );
      },

      importBackupJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedUserState>;
          if (parsed.schemaVersion !== 1 || typeof parsed.visitedNodeIds !== 'object') {
            return { ok: false, error: '备份格式或版本号不匹配 (需要 schemaVersion: 1)' };
          }
          const validThemes: ThemeMode[] = ['auto', 'sky', 'sea', 'nihilism'];
          const importedTheme: ThemeMode = validThemes.includes(parsed.theme as ThemeMode)
            ? (parsed.theme as ThemeMode)
            : 'auto';
          set({
            theme: importedTheme,
            visitedNodeIds: parsed.visitedNodeIds ?? {},
            visited3DIds:
              parsed.visited3DIds && typeof parsed.visited3DIds === 'object' ? parsed.visited3DIds : {},
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            filmNotes: parsed.filmNotes && typeof parsed.filmNotes === 'object' ? parsed.filmNotes : {},
            reviewQueue: parsed.reviewQueue && typeof parsed.reviewQueue === 'object' ? parsed.reviewQueue : {},
            studyDates: Array.isArray(parsed.studyDates) ? parsed.studyDates : [],
            labResult: parsed.labResult && typeof parsed.labResult === 'object' ? parsed.labResult : null,
            lastRead: parsed.lastRead && typeof parsed.lastRead === 'object' ? parsed.lastRead : null,
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : 'JSON 解析失败' };
        }
      },
    }),
    {
      name: 'starlight-mind:v1',
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        theme: state.theme,
        visitedNodeIds: state.visitedNodeIds,
        visited3DIds: state.visited3DIds,
        favorites: state.favorites,
        notes: state.notes,
        filmNotes: state.filmNotes,
        reviewQueue: state.reviewQueue,
        studyDates: state.studyDates,
        labResult: state.labResult,
        lastRead: state.lastRead,
      }),
      merge: (persistedState, currentState) => {
        const clean = { ...(persistedState as Record<string, unknown> | undefined) };
        delete clean.sidebarPinned;
        if (clean.theme !== 'auto' && clean.theme !== 'sky' && clean.theme !== 'sea' && clean.theme !== 'nihilism') {
          clean.theme = 'auto';
        }
        return { ...currentState, ...clean };
      },
    },
  ),
);
