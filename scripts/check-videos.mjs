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
      if (!v.youtubeId) continue;
      const existing = uniqueVideos.get(v.youtubeId);
      if (existing) {
        if (!existing.nodeIds.includes(node.id)) existing.nodeIds.push(node.id);
      } else {
        uniqueVideos.set(v.youtubeId, {
          provider: 'youtube',
          id: v.youtubeId,
          title: v.title,
          channel: v.channel,
          channelType: v.channelType,
          nodeIds: [node.id],
        });
      }
    }
  }
}

const items = Array.from(uniqueVideos.values());
const results = new Array(items.length);
let cursor = 0;

async function fetchOnce(oembedUrl, timeoutMs) {
  const startedAt = Date.now();
  const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(timeoutMs) });
  return { res, latencyMs: Date.now() - startedAt };
}

async function checkOne(item) {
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
  const statusTag = r.ok ? 'PASS' : 'FAIL';
  const detail = r.ok ? `${r.latencyMs}ms · ${r.authorName ?? r.channel}` : `${r.error}`;
  console.log(`[${statusTag}] ${r.id} | ${r.title} (${detail}) | nodes=${r.nodeIds.length}`);
}
console.log(`Report saved -> ${REPORT_OUT}`);

if (failCount > 0) {
  process.exit(1);
}
