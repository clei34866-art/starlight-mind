import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import Fuse from 'fuse.js';
import {
  IsmFileSchema,
  ManifestSchema,
  SearchEntrySchema,
  type IsmData,
  type KnowledgeNode,
  type Manifest,
  type ManifestIsmSummary,
  type RelatedNodeSummary,
  type SearchEntry,
  type UniverseBundle,
  type WorldId,
} from '@starlight/schema';

interface ContentSnapshot {
  ismsById: Map<string, IsmData>;
  nodesById: Map<string, { ismId: string; node: KnowledgeNode }>;
  manifest: Manifest;
  searchEntries: SearchEntry[];
  fuse: Fuse<SearchEntry>;
  loadedAt: string;
}

export interface StoreStats {
  contentDir: string;
  ismCount: number;
  nodeCount: number;
  reloadCount: number;
  loadedAt: string | null;
  lastReloadError: string | null;
}

function resolveDefaultContentDir(): string {
  const candidates = [
    process.env.CONTENT_ISMS_DIR ? path.resolve(process.env.CONTENT_ISMS_DIR) : null,
    path.resolve(process.cwd(), 'content', 'isms'),
    path.resolve(import.meta.dirname, '..', '..', '..', 'content', 'isms'),
  ].filter((c): c is string => Boolean(c));

  for (const dir of candidates) {
    if (fsSync.existsSync(dir)) {
      return dir;
    }
  }
  return candidates[candidates.length - 1];
}

export class ContentStore {
  readonly contentDir: string;
  private snapshot: ContentSnapshot | null = null;
  private reloadCount = 0;
  private lastReloadError: string | null = null;
  private watcher: fsSync.FSWatcher | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;

  constructor(contentDir?: string) {
    this.contentDir = contentDir ? path.resolve(contentDir) : resolveDefaultContentDir();
  }

  async load(): Promise<StoreStats> {
    const files = (await fs.readdir(this.contentDir))
      .filter((name) => name.endsWith('.json'))
      .sort();

    if (files.length === 0) {
      throw new Error(`No *.json files found in content directory: ${this.contentDir}`);
    }

    const ismsById = new Map<string, IsmData>();
    const nodesById = new Map<string, { ismId: string; node: KnowledgeNode }>();
    const summaries: ManifestIsmSummary[] = [];
    const searchEntries: SearchEntry[] = [];

    for (const file of files) {
      const rawText = await fs.readFile(path.join(this.contentDir, file), 'utf8');
      const parsed = IsmFileSchema.parse(JSON.parse(rawText));

      if (ismsById.has(parsed.id)) {
        throw new Error(`Duplicate ism id "${parsed.id}" in ${file}`);
      }
      ismsById.set(parsed.id, parsed);

      let videoCount = 0;
      for (const node of parsed.nodes) {
        if (nodesById.has(node.id)) {
          throw new Error(`Duplicate global node id "${node.id}"`);
        }
        nodesById.set(node.id, { ismId: parsed.id, node });
        if (node.videos.length > 0) videoCount += 1;

        searchEntries.push(
          SearchEntrySchema.parse({
            id: node.id,
            slug: node.slug,
            ismId: parsed.id,
            ismTitle: parsed.title,
            world: parsed.world,
            type: node.type,
            title: node.title,
            enTitle: node.enTitle,
            definition: node.definition,
            pointsText: node.points.join(' '),
            tags: node.tags,
            hasVideo: node.videos.length > 0,
          }),
        );
      }

      summaries.push({
        id: parsed.id,
        title: parsed.title,
        enTitle: parsed.enTitle,
        world: parsed.world,
        status: parsed.status,
        order: parsed.order,
        estimatedMinutes: parsed.estimatedMinutes,
        epigraph: parsed.epigraph,
        summary: parsed.summary,
        nodeCount: parsed.nodes.length,
        videoCount,
        visual: parsed.visual,
      });
    }

    summaries.sort((a, b) => a.order - b.order);

    const loadedAt = new Date().toISOString();
    const manifest = ManifestSchema.parse({
      generatedAt: loadedAt,
      isms: summaries,
    });

    const fuse = new Fuse(searchEntries, {
      keys: [
        { name: 'title', weight: 0.45 },
        { name: 'enTitle', weight: 0.2 },
        { name: 'tags', weight: 0.15 },
        { name: 'definition', weight: 0.12 },
        { name: 'pointsText', weight: 0.08 },
      ],
      threshold: 0.36,
      ignoreLocation: true,
    });

    this.snapshot = {
      ismsById,
      nodesById,
      manifest,
      searchEntries,
      fuse,
      loadedAt,
    };
    this.reloadCount += 1;
    this.lastReloadError = null;
    return this.getStats();
  }

  async reload(trigger: 'manual' | 'watch' = 'manual'): Promise<StoreStats> {
    try {
      const stats = await this.load();
      console.log(
        `[bff:store] reloaded (${trigger}): ${stats.ismCount} isms, ${stats.nodeCount} nodes (count=${stats.reloadCount})`,
      );
      return stats;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.lastReloadError = message;
      console.error(`[bff:store] reload failed (${trigger}), preserving previous valid snapshot: ${message}`);
      if (!this.snapshot) throw err;
      return this.getStats();
    }
  }

  startWatching(): void {
    if (this.watcher) return;
    this.watcher = fsSync.watch(this.contentDir, (_eventType, filename) => {
      if (filename && !filename.toString().endsWith('.json')) return;
      if (this.debounceTimer) clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        void this.reload('watch');
      }, 300);
    });
  }

  stopWatching(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
  }

  private requireSnapshot(): ContentSnapshot {
    if (!this.snapshot) {
      throw new Error('ContentStore has not been loaded yet');
    }
    return this.snapshot;
  }

  getStats(): StoreStats {
    return {
      contentDir: this.contentDir,
      ismCount: this.snapshot?.ismsById.size ?? 0,
      nodeCount: this.snapshot?.nodesById.size ?? 0,
      reloadCount: this.reloadCount,
      loadedAt: this.snapshot?.loadedAt ?? null,
      lastReloadError: this.lastReloadError,
    };
  }

  getManifest(): Manifest {
    return this.requireSnapshot().manifest;
  }

  getUniverse(): UniverseBundle {
    const snap = this.requireSnapshot();
    const isms = [...snap.ismsById.values()].sort((a, b) => a.order - b.order);
    return {
      generatedAt: snap.loadedAt,
      isms,
    };
  }

  getIsm(ismId: string): IsmData | null {
    return this.requireSnapshot().ismsById.get(ismId) ?? null;
  }

  getNodeById(nodeId: string): { ismId: string; node: KnowledgeNode } | null {
    return this.requireSnapshot().nodesById.get(nodeId) ?? null;
  }

  getNodeInIsm(ismId: string, nodeIdOrSlug: string): KnowledgeNode | null {
    const ism = this.getIsm(ismId);
    if (!ism) return null;
    return ism.nodes.find((n) => n.id === nodeIdOrSlug || n.slug === nodeIdOrSlug) ?? null;
  }

  getRelatedNodes(ismId: string, nodeId: string): RelatedNodeSummary[] | null {
    const ism = this.getIsm(ismId);
    if (!ism) return null;

    const byId = new Map(ism.nodes.map((n) => [n.id, n]));
    const related: RelatedNodeSummary[] = [];
    const seen = new Set<string>();

    for (const edge of ism.edges) {
      const neighborId =
        edge.from === nodeId ? edge.to : edge.to === nodeId ? edge.from : null;
      if (!neighborId || seen.has(neighborId)) continue;
      const node = byId.get(neighborId);
      if (!node) continue;
      seen.add(neighborId);
      related.push({
        node,
        relationKind: edge.kind,
        label: edge.label,
      });
    }
    return related;
  }

  search(query: string, opts?: { world?: WorldId; limit?: number }): SearchEntry[] {
    const snap = this.requireSnapshot();
    const trimmed = query.trim();
    const limit = Math.max(1, Math.min(opts?.limit ?? 24, 200));

    if (!trimmed) {
      return (opts?.world
        ? snap.searchEntries.filter((e) => e.world === opts.world)
        : snap.searchEntries
      ).slice(0, limit);
    }

    let results = snap.fuse.search(trimmed).map((r) => r.item);
    if (opts?.world) {
      results = results.filter((e) => e.world === opts.world);
    }
    return results.slice(0, limit);
  }
}
