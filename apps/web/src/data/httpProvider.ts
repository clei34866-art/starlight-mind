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

/**
 * HTTP BFF adapter implementing the identical DataProvider contract.
 * Active when VITE_DATA_SOURCE=bff (proxying /api -> Hono BFF) or VITE_API_BASE_URL is set.
 */
export class HttpBffProvider implements DataProvider {
  private readonly normalizedBase: string;

  constructor(baseUrl = '') {
    this.normalizedBase = baseUrl.replace(/\/$/, '');
  }

  private async request<T>(path: string): Promise<T> {
    const res = await fetch(`${this.normalizedBase}${path}`);
    if (!res.ok) {
      throw new Error(`BFF request ${path} failed: HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  }

  getManifest(): Promise<Manifest> {
    return this.request<Manifest>('/api/isms');
  }

  getUniverse(): Promise<UniverseBundle> {
    return this.request<UniverseBundle>('/api/universe');
  }

  getIsm(ismId: string): Promise<IsmData> {
    return this.request<IsmData>(`/api/isms/${encodeURIComponent(ismId)}`);
  }

  async getNode(ismId: string, nodeIdOrSlug: string): Promise<KnowledgeNode | null> {
    try {
      return await this.request<KnowledgeNode>(
        `/api/isms/${encodeURIComponent(ismId)}/nodes/${encodeURIComponent(nodeIdOrSlug)}`,
      );
    } catch {
      return null;
    }
  }

  search(query: string, opts?: { world?: WorldId; limit?: number }): Promise<SearchEntry[]> {
    const params = new URLSearchParams({ q: query });
    if (opts?.world) params.set('world', opts.world);
    if (opts?.limit) params.set('limit', String(opts.limit));
    return this.request<SearchEntry[]>(`/api/search?${params.toString()}`);
  }

  getRelatedNodes(ismId: string, nodeId: string): Promise<RelatedNodeSummary[]> {
    return this.request<RelatedNodeSummary[]>(
      `/api/isms/${encodeURIComponent(ismId)}/nodes/${encodeURIComponent(nodeId)}/related`,
    );
  }

  async resolveVideo(
    provider: 'youtube' | 'bilibili',
    id: string,
    page?: number,
  ): Promise<ResolvedVideoResult> {
    const biliPageQuery = page && page > 1 ? `?p=${page}` : '';
    const watchUrl =
      provider === 'youtube'
        ? `https://www.youtube.com/watch?v=${id}`
        : `https://www.bilibili.com/video/${id}${biliPageQuery}`;
    try {
      const params = new URLSearchParams({ provider, id });
      if (page && page > 1) params.set('page', String(page));
      return await this.request<ResolvedVideoResult>(`/api/videos/resolve?${params.toString()}`);
    } catch (err) {
      return {
        provider,
        id,
        status: 'fallback',
        watchUrl,
        cachedAt: new Date().toISOString(),
        cacheHit: false,
        reason: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
