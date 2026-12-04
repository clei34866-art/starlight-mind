import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const CONTENT_ISMS_DIR = path.join(ROOT, 'content', 'isms');
const REPORT_DIR = path.join(ROOT, 'reports');
const REPORT_OUT = path.join(REPORT_DIR, 'video-health-latest.json');

const files = (await fs.readdir(CONTENT_ISMS_DIR)).filter((f) => f.endsWith('.json')).sort();

const uniqueVideos = new Map();

for (const file of files) {
  const ism = JSON.parse(await fs.readFile(path.join(CONTENT_ISMS_DIR, file), 'utf8'));
  for (const node of ism.nodes ?? []) {
    for (const v of node.videos ?? []) {
      if (v.youtubeId) {
        const key = `yt:${v.youtubeId}`;
        const existing = uniqueVideos.get(key);
        if (existing) {
          if (!existing.nodeIds.includes(node.id)) existing.nodeIds.push(node.id);
        } else {
          uniqueVideos.set(key, {
            provider: 'youtube',
            id: v.youtubeId,
            title: v.title,
            channel: v.channel,
            channelType: v.channelType,
            nodeIds: [node.id],
          });
        }
      }
      if (v.bilibiliBvid) {
        const key = `bili:${v.bilibiliBvid}`;
        const existing = uniqueVideos.get(key);
        if (existing) {
          if (!existing.nodeIds.includes(node.id)) existing.nodeIds.push(node.id);
        } else {
          uniqueVideos.set(key, {
            provider: 'bilibili',
            id: v.bilibiliBvid,
            title: v.title,
            channel: v.channel,
            channelType: v.channelType,
            nodeIds: [node.id],
          });
        }
      }
    }
  }
}

const items = Array.from(uniqueVideos.values());
const results = new Array(items.length);
let cursor = 0;

async function fetchOnce(url, timeoutMs) {
  const startedAt = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  return { res, latencyMs: Date.now() - startedAt };
}

async function checkOne(item) {
  if (item.provider === 'bilibili') {
    const watchUrl = `https://www.bilibili.com/video/${item.id}`;
    const apiUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(item.id)}`;
    const startedAt = Date.now();
    try {
      const { res, latencyMs } = await fetchOnce(apiUrl, 8000);
      if (res.status === 412) {
        return {
          ...item,
          watchUrl,
          ok: true,
          skipped: true,
          httpStatus: 412,
          latencyMs,
          note: 'Bilibili API returned HTTP 412 anti-bot challenge; skipped without bypass.',
        };
      }
      if (!res.ok) {
        return {
          ...item,
          watchUrl,
          ok: false,
          httpStatus: res.status,
          latencyMs,
          error: `HTTP ${res.status}`,
        };
      }
      const payload = await res.json();
      return {
        ...item,
        watchUrl,
        ok: payload.code === 0,
        httpStatus: res.status,
        latencyMs,
        oembedTitle: payload.data?.title ?? null,
        authorName: payload.data?.owner?.name ?? null,
        error: payload.code === 0 ? undefined : payload.message ?? `API code ${payload.code}`,
      };
    } catch (err) {
      return {
        ...item,
        watchUrl,
        ok: false,
        httpStatus: null,
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  const watchUrl = `https://www.youtube.com/watch?v=${item.id}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  let lastError = 'Unknown error';

  for (let attempt = 1; attempt <= 2; attempt++) {
    const startedAt = Date.now();
    try {
      const { res, latencyMs } = await fetchOnce(oembedUrl, 8000);
      if (!res.ok) {
        return {
          ...item,
          watchUrl,
          ok: false,
          httpStatus: res.status,
          latencyMs,
          error: `HTTP ${res.status}`,
        };
      }
      const payload = await res.json();
      return {
        ...item,
        watchUrl,
        ok: true,
        httpStatus: res.status,
        latencyMs,
        attempts: attempt,
        oembedTitle: payload.title ?? null,
        authorName: payload.author_name ?? null,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      return {
        ...item,
        watchUrl,
        ok: false,
        httpStatus: null,
        latencyMs: Date.now() - startedAt,
        error: lastError,
      };
    }
  }
}

const CONCURRENCY = 2;
await Promise.all(
  Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (true) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await checkOne(items[idx]);
    }
  }),
);

const okCount = results.filter((r) => r.ok).length;
const failCount = results.length - okCount;

const report = {
  checkedAt: new Date().toISOString(),
  totalUniqueVideos: results.length,
  okCount,
  failCount,
  results,
};

await fs.mkdir(REPORT_DIR, { recursive: true });
await fs.writeFile(REPORT_OUT, JSON.stringify(report, null, 2), 'utf8');

console.log(`=== Starlight Mind Weekly Video Health Check (${okCount}/${results.length} OK) ===`);
for (const r of results) {
  const statusTag = r.skipped ? 'SKIP(412)' : r.ok ? 'PASS' : 'FAIL';
  console.log(
    `[${statusTag}] ${r.provider}:${r.id} (${r.httpStatus ?? 'ERR'}, ${r.latencyMs}ms) -> ${r.oembedTitle ?? r.note ?? r.error}`,
  );
}
console.log(`Saved report to ${path.relative(ROOT, REPORT_OUT)}`);

if (failCount > 0) {
  process.exitCode = 1;
}
