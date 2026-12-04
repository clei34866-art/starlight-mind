import Fuse from 'fuse.js';
import type {
  DataProvider,
  IsmData,
  KnowledgeNode,
  Manifest,
  RelatedNodeSummary,
  ResolvedVideoResult,
  SearchEntry,
  UniverseBundle,
  WorldId,
} from '@starlight/schema';
import { assetUrl } from '../utils/assetUrl';

export class StaticJsonProvider implements DataProvider {
  private manifestPromise: Promise<Manifest> | null = null;
  private universePromise: Promise<UniverseBundle> | null = null;
  private ismPromises = new Map<string, Promise<IsmData>>();
  private searchIndexPromise: Promise<SearchEntry[]> | null = null;
  private fusePromise: Promise<Fuse<SearchEntry>> | null = null;

  private async fetchJson<T>(url: string): Promise<T> {
    const res = await fetch(assetUrl(url));
    if (!res.ok) {
      throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  getManifest(): Promise<Manifest> {
    if (!this.manifestPromise) {
      this.manifestPromise = this.fetchJson<Manifest>('/data/manifest.json');
    }
    return this.manifestPromise;
  }

  getUniverse(): Promise<UniverseBundle> {
    if (!this.universePromise) {
      this.universePromise = this.getManifest().then(async (manifest) => {
        const isms = await Promise.all(
          manifest.isms
            .filter((item) => item.status === 'ready')
            .map((item) => this.getIsm(item.id)),
        );
        isms.sort((a, b) => a.order - b.order);
        return {
          generatedAt: manifest.generatedAt,
          isms,
        };
      });
    }
    return this.universePromise;
  }

  getIsm(ismId: string): Promise<IsmData> {
    const safeId = encodeURIComponent(ismId);
    let promise = this.ismPromises.get(safeId);
    if (!promise) {
      promise = this.fetchJson<IsmData>(`/data/isms/${safeId}.json`);
      this.ismPromises.set(safeId, promise);
    }
    return promise;
  }

  async getNode(ismId: string, nodeIdOrSlug: string): Promise<KnowledgeNode | null> {
    const ism = await this.getIsm(ismId);
    return (
      ism.nodes.find((n) => n.id === nodeIdOrSlug || n.slug === nodeIdOrSlug) ?? null
    );
  }

  private getSearchIndex(): Promise<SearchEntry[]> {
    if (!this.searchIndexPromise) {
      this.searchIndexPromise = this.fetchJson<SearchEntry[]>('/data/search-index.json');
    }
    return this.searchIndexPromise;
  }

  private getFuse(): Promise<Fuse<SearchEntry>> {
    if (!this.fusePromise) {
      this.fusePromise = this.getSearchIndex().then(
        (entries) =>
          new Fuse(entries, {
            keys: [
              { name: 'title', weight: 0.45 },
              { name: 'enTitle', weight: 0.2 },
              { name: 'tags', weight: 0.15 },
              { name: 'definition', weight: 0.12 },
              { name: 'pointsText', weight: 0.08 },
            ],
            threshold: 0.36,
            ignoreLocation: true,
          }),
      );
    }
    return this.fusePromise;
  }

  async search(
    query: string,
    opts?: { world?: WorldId; limit?: number },
  ): Promise<SearchEntry[]> {
    const trimmed = query.trim();
    const limit = opts?.limit ?? 24;
    if (!trimmed) {
      const all = await this.getSearchIndex();
      return (opts?.world ? all.filter((e) => e.world === opts.world) : all).slice(0, limit);
    }

    const fuse = await this.getFuse();
    let results = fuse.search(trimmed).map((r) => r.item);
    if (opts?.world) {
      results = results.filter((e) => e.world === opts.world);
    }
    return results.slice(0, limit);
  }

  async getRelatedNodes(ismId: string, nodeId: string): Promise<RelatedNodeSummary[]> {
    const ism = await this.getIsm(ismId);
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

  async resolveVideo(
    provider: 'youtube' | 'bilibili',
    id: string,
    page?: number,
  ): Promise<ResolvedVideoResult> {
    const biliPageQuery = page && page > 1 ? `?p=${page}` : '';
    const biliEmbedPage = page && page > 1 ? `&page=${page}` : '';
    const watchUrl =
      provider === 'youtube'
        ? `https://www.youtube.com/watch?v=${id}`
        : `https://www.bilibili.com/video/${id}${biliPageQuery}`;
    const embedUrl =
      provider === 'youtube'
        ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
        : `https://player.bilibili.com/player.html?bvid=${id}${biliEmbedPage}&autoplay=1`;
    return {
      provider,
      id,
      status: 'ok',
      embedUrl,
      watchUrl,
      cachedAt: new Date().toISOString(),
      cacheHit: false,
    };
  }
}
