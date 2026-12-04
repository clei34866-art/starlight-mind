import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const CONTENT_ISMS_DIR = path.join(ROOT, 'content', 'isms');
const REPORT_DIR = path.join(ROOT, 'reports');
const REPORT_OUT = path.join(REPORT_DIR, 'video-health-latest.json');

const files = (await fs.readdir(CONTENT_ISMS_DIR)).filter((f) => f.endsWith('.json')).sort();

const uniqueVideos = new Map();
const uniqueSources = new Map();

for (const file of files) {
  const ism = JSON.parse(await fs.readFile(path.join(CONTENT_ISMS_DIR, file), 'utf8'));
  for (const node of ism.nodes ?? []) {
    for (const src of node.sources ?? []) {
      if (src.url) {
        const existingSrc = uniqueSources.get(src.url);
        if (existingSrc) {
          if (!existingSrc.nodeIds.includes(node.id)) existingSrc.nodeIds.push(node.id);
        } else {
          uniqueSources.set(src.url, { url: src.url, nodeIds: [node.id] });
        }
      }
    }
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
        const key = `bili:${v.bilibiliBvid}:${v.bilibiliPage ?? 1}`;
        const existing = uniqueVideos.get(key);
        if (existing) {
          if (!existing.nodeIds.includes(node.id)) existing.nodeIds.push(node.id);
        } else {
          uniqueVideos.set(key, {
            provider: 'bilibili',
            id: v.bilibiliBvid,
            page: v.bilibiliPage ?? 1,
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

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36';

async function fetchOnce(url, timeoutMs, headers = {}) {
  const startedAt = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers });
  return { res, latencyMs: Date.now() - startedAt };
}

const biliPageCache = new Map();

async function checkOne(item) {
  if (item.provider === 'bilibili') {
    const pageSuffix = item.page > 1 ? `?p=${item.page}` : '';
    const watchUrl = `https://www.bilibili.com/video/${item.id}${pageSuffix}`;
    const startedAt = Date.now();
    try {
      let cached = biliPageCache.get(item.id);
      if (!cached) {
        const { res, latencyMs } = await fetchOnce(`https://www.bilibili.com/video/${item.id}/`, 10000, {
          'User-Agent': BROWSER_UA,
        });
        const html = await res.text();
        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        const pageTitle = titleMatch ? titleMatch[1].replace(/_哔哩哔哩_bilibili$/i, '').trim() : '';
        const hasBvid = html.includes(`"bvid":"${item.id}"`);
        let pages = [];
        const pagesM = html.match(/"pages":(\[[^\]]+\])/);
        if (pagesM) {
          try {
            pages = JSON.parse(pagesM[1]);
          } catch {}
        }
        cached = { status: res.status, ok: res.ok, pageTitle, hasBvid, pages, latencyMs };
        biliPageCache.set(item.id, cached);
      }

      const dead =
        !cached.ok ||
        !cached.pageTitle ||
        cached.pageTitle.includes('视频去哪了') ||
        !cached.hasBvid;
      const partObj =
        item.page > 1 && cached.pages.length > 0
          ? cached.pages.find((p) => p.page === item.page)
          : null;
      const pageMissing = Boolean(item.page > 1 && cached.pages.length > 0 && !partObj);

      return {
        ...item,
        watchUrl,
        ok: !dead && !pageMissing,
        httpStatus: cached.status,
        latencyMs: cached.latencyMs,
        oembedTitle: partObj?.part ? `${cached.pageTitle} [P${item.page}: ${partObj.part}]` : cached.pageTitle,
        error: dead
          ? 'Video unavailable on Bilibili'
          : pageMissing
            ? `Missing episode p=${item.page}`
            : undefined,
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

const sourceList = Array.from(uniqueSources.values());
const sourceResults = new Array(sourceList.length);
let srcCursor = 0;
await Promise.all(
  Array.from({ length: Math.min(6, sourceList.length) }, async () => {
    while (true) {
      const idx = srcCursor++;
      if (idx >= sourceList.length) break;
      const src = sourceList[idx];
      const startedAt = Date.now();
      try {
        let res = await fetch(src.url, {
          method: 'HEAD',
          redirect: 'follow',
          signal: AbortSignal.timeout(8000),
          headers: { 'User-Agent': BROWSER_UA },
        });
        if (!res.ok) {
          res = await fetch(src.url, {
            method: 'GET',
            redirect: 'follow',
            signal: AbortSignal.timeout(8000),
            headers: { 'User-Agent': BROWSER_UA },
          });
        }
        sourceResults[idx] = {
          ...src,
          ok: res.ok,
          httpStatus: res.status,
          latencyMs: Date.now() - startedAt,
        };
      } catch (err) {
        sourceResults[idx] = {
          ...src,
          ok: false,
          httpStatus: null,
          latencyMs: Date.now() - startedAt,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }
  }),
);

const okCount = results.filter((r) => r.ok).length;
const failCount = results.length - okCount;
const srcOkCount = sourceResults.filter((r) => r.ok).length;
const srcFailCount = sourceResults.length - srcOkCount;

const report = {
  checkedAt: new Date().toISOString(),
  totalUniqueVideos: results.length,
  okCount,
  failCount,
  totalUniqueSources: sourceResults.length,
  srcOkCount,
  srcFailCount,
  results,
  sourceResults,
};

await fs.mkdir(REPORT_DIR, { recursive: true });
await fs.writeFile(REPORT_OUT, JSON.stringify(report, null, 2), 'utf8');

console.log(
  `=== Starlight Mind Video & Source Health Check (Videos ${okCount}/${results.length} OK | Sources ${srcOkCount}/${sourceResults.length} OK) ===`,
);
for (const r of results) {
  const statusTag = r.skipped ? 'SKIP(412)' : r.ok ? 'PASS' : 'FAIL';
  console.log(
    `[${statusTag}] ${r.provider}:${r.id}${r.page && r.page > 1 ? `?p=${r.page}` : ''} (${r.httpStatus ?? 'ERR'}, ${r.latencyMs}ms) -> ${r.oembedTitle ?? r.note ?? r.error}`,
  );
}
for (const s of sourceResults.filter((x) => !x.ok)) {
  console.log(`[FAIL SOURCE] ${s.url} (${s.httpStatus ?? 'ERR'}) -> ${s.error}`);
}
console.log(`Saved report to ${path.relative(ROOT, REPORT_OUT)}`);

if (failCount > 0 || srcFailCount > 0) {
  process.exitCode = 1;
}
