import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WorldId } from '@starlight/schema';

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

interface PersistedUserState {
  schemaVersion: 1;
  visitedNodeIds: Record<string, string>;
  favorites: string[];
  notes: Record<string, NodeNote>;
  labResult: LabResult | null;
}

interface UserStore extends PersistedUserState {
  ambientSoundEnabled: boolean;
  sidebarPinned: boolean;
  markVisited: (nodeId: string) => void;
  toggleFavorite: (nodeId: string) => void;
  saveNote: (payload: Omit<NodeNote, 'updatedAt'>) => void;
  deleteNote: (nodeId: string) => void;
  saveLabResult: (result: LabResult) => void;
  clearLabResult: () => void;
  setAmbientSoundEnabled: (enabled: boolean) => void;
  toggleAmbientSound: () => void;
  setSidebarPinned: (pinned: boolean) => void;
  exportNotesMarkdown: () => string;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; error?: string };
}

export const useUserStore = create<UserStore>()(
  persist(
    (set, get) => ({
      schemaVersion: 1,
      visitedNodeIds: {},
      favorites: [],
      notes: {},
      labResult: null,
      ambientSoundEnabled: false,
      sidebarPinned: false,

      markVisited: (nodeId) => {
        const existing = get().visitedNodeIds[nodeId];
        if (existing) return;
        set((state) => ({
          visitedNodeIds: {
            ...state.visitedNodeIds,
            [nodeId]: new Date().toISOString(),
          },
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

      saveLabResult: (result) => set({ labResult: result }),
      clearLabResult: () => set({ labResult: null }),

      setAmbientSoundEnabled: (enabled) => set({ ambientSoundEnabled: enabled }),
      toggleAmbientSound: () =>
        set((state) => ({ ambientSoundEnabled: !state.ambientSoundEnabled })),
      setSidebarPinned: (pinned) => set({ sidebarPinned: pinned }),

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
        const { schemaVersion, visitedNodeIds, favorites, notes, labResult } = get();
        return JSON.stringify(
          { schemaVersion, exportedAt: new Date().toISOString(), visitedNodeIds, favorites, notes, labResult },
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
          set({
            visitedNodeIds: parsed.visitedNodeIds ?? {},
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
            labResult: parsed.labResult && typeof parsed.labResult === 'object' ? parsed.labResult : null,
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
        visitedNodeIds: state.visitedNodeIds,
        favorites: state.favorites,
        notes: state.notes,
        labResult: state.labResult,
      }),
    },
  ),
);
