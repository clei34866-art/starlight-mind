import { ResolvedVideoResultSchema, type ResolvedVideoResult } from '@starlight/schema';

export class InvalidVideoIdError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidVideoIdError';
  }
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const BILIBILI_BVID_RE = /^BV[0-9A-Za-z]{8,12}$/;

const OK_TTL_MS = 15 * 60 * 1000;
const FALLBACK_TTL_MS = 2 * 60 * 1000;

interface CacheEntry {
  expiresAt: number;
  result: ResolvedVideoResult;
}

export class VideoResolver {
  private readonly cache = new Map<string, CacheEntry>();

  async resolve(provider: 'youtube' | 'bilibili', id: string, page?: number): Promise<ResolvedVideoResult> {
    if (provider === 'youtube' && !YOUTUBE_ID_RE.test(id)) {
      throw new InvalidVideoIdError(`Invalid YouTube video id: ${id}`);
    }
    if (provider === 'bilibili' && !BILIBILI_BVID_RE.test(id)) {
      throw new InvalidVideoIdError(`Invalid Bilibili BV id: ${id}`);
    }

    const safePage = provider === 'bilibili' && page && page > 1 ? Math.floor(page) : undefined;
    const cacheKey = safePage ? `${provider}:${id}:p${safePage}` : `${provider}:${id}`;
    const existing = this.cache.get(cacheKey);
    if (existing && existing.expiresAt > Date.now()) {
      return {
        ...existing.result,
        cacheHit: true,
      };
    }

    const result =
      provider === 'youtube'
        ? await this.resolveYouTube(id)
        : this.resolveBilibili(id, safePage);

    const ttlMs = result.status === 'ok' ? OK_TTL_MS : FALLBACK_TTL_MS;
    this.cache.set(cacheKey, {
      expiresAt: Date.now() + ttlMs,
      result,
    });

    return {
      ...result,
      cacheHit: false,
    };
  }

  private resolveBilibili(bvid: string, page?: number): ResolvedVideoResult {
    const cachedAt = new Date().toISOString();
    const watchQuery = page && page > 1 ? `?p=${page}` : '';
    const embedQuery = page && page > 1 ? `&page=${page}` : '';
    return ResolvedVideoResultSchema.parse({
      provider: 'bilibili',
      id: bvid,
      status: 'ok',
      embedUrl: `https://player.bilibili.com/player.html?bvid=${bvid}${embedQuery}&autoplay=1`,
      watchUrl: `https://www.bilibili.com/video/${bvid}${watchQuery}`,
      cachedAt,
      cacheHit: false,
    });
  }

  private async resolveYouTube(videoId: string): Promise<ResolvedVideoResult> {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    let lastReason = 'Unknown error';

    for (let attempt = 1; attempt <= 2; attempt++) {
      const cachedAt = new Date().toISOString();
      try {
        const res = await fetch(oembedUrl, {
          signal: AbortSignal.timeout(8000),
        });

        if (!res.ok) {
          return ResolvedVideoResultSchema.parse({
            provider: 'youtube',
            id: videoId,
            status: 'fallback',
            watchUrl,
            cachedAt,
            cacheHit: false,
            reason: `YouTube oEmbed returned HTTP ${res.status}`,
          });
        }

        const payload = (await res.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };

        return ResolvedVideoResultSchema.parse({
          provider: 'youtube',
          id: videoId,
          status: 'ok',
          embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`,
          watchUrl,
          title: payload.title,
          authorName: payload.author_name,
          thumbnailUrl: payload.thumbnail_url,
          cachedAt,
          cacheHit: false,
        });
      } catch (err) {
        lastReason = err instanceof Error ? err.message : String(err);
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
      }
    }

    return ResolvedVideoResultSchema.parse({
      provider: 'youtube',
      id: videoId,
      status: 'fallback',
      watchUrl,
      cachedAt: new Date().toISOString(),
      cacheHit: false,
      reason: lastReason,
    });
  }
}
