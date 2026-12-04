import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { WorldIdSchema } from '@starlight/schema';
import type { ContentStore } from './contentStore.js';
import { InvalidVideoIdError, type VideoResolver } from './videoResolver.js';

export function createApp(store: ContentStore, videoResolver: VideoResolver) {
  const app = new Hono();

  app.use(
    '/api/*',
    cors({
      origin: (origin) =>
        !origin || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
          ? origin || 'http://127.0.0.1:5173'
          : 'http://127.0.0.1:5173',
      allowMethods: ['GET', 'POST', 'OPTIONS'],
    }),
  );

  app.onError((err, c) => {
    if (err instanceof InvalidVideoIdError) {
      return c.json({ error: err.message }, 400);
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    return c.json({ error: message }, 500);
  });

  app.get('/api/health', (c) => {
    return c.json({
      ok: true,
      service: '@starlight/bff',
      ...store.getStats(),
    });
  });

  app.get('/api/isms', (c) => {
    return c.json(store.getManifest());
  });

  app.get('/api/universe', (c) => {
    return c.json(store.getUniverse());
  });

  app.get('/api/isms/:id', (c) => {
    const id = c.req.param('id');
    const ism = store.getIsm(id);
    if (!ism) {
      return c.json({ error: `Ism "${id}" not found` }, 404);
    }
    return c.json(ism);
  });

  app.get('/api/nodes/:id', (c) => {
    const id = decodeURIComponent(c.req.param('id'));
    const hit = store.getNodeById(id);
    if (!hit) {
      return c.json({ error: `Node "${id}" not found` }, 404);
    }
    return c.json(hit.node);
  });

  app.get('/api/isms/:id/nodes/:nodeIdOrSlug', (c) => {
    const ismId = c.req.param('id');
    const nodeIdOrSlug = decodeURIComponent(c.req.param('nodeIdOrSlug'));
    const node = store.getNodeInIsm(ismId, nodeIdOrSlug);
    if (!node) {
      return c.json({ error: `Node "${nodeIdOrSlug}" not found in ism "${ismId}"` }, 404);
    }
    return c.json(node);
  });

  app.get('/api/isms/:id/nodes/:nodeId/related', (c) => {
    const ismId = c.req.param('id');
    const nodeId = decodeURIComponent(c.req.param('nodeId'));
    const related = store.getRelatedNodes(ismId, nodeId);
    if (!related) {
      return c.json({ error: `Ism "${ismId}" not found` }, 404);
    }
    return c.json(related);
  });

  app.get('/api/search', (c) => {
    const q = c.req.query('q') ?? '';
    const worldRaw = c.req.query('world');
    const limitRaw = c.req.query('limit');

    let world;
    if (worldRaw) {
      const parsedWorld = WorldIdSchema.safeParse(worldRaw);
      if (!parsedWorld.success) {
        return c.json({ error: `Invalid world filter "${worldRaw}"` }, 400);
      }
      world = parsedWorld.data;
    }

    let limit = 24;
    if (limitRaw !== undefined) {
      const n = Number(limitRaw);
      if (!Number.isFinite(n) || n < 1) {
        return c.json({ error: `Invalid limit "${limitRaw}"` }, 400);
      }
      limit = Math.min(200, Math.floor(n));
    }

    return c.json(store.search(q, { world, limit }));
  });

  app.get('/api/videos/resolve', async (c) => {
    const provider = c.req.query('provider');
    const id = c.req.query('id');
    const pageRaw = c.req.query('page');

    if (provider !== 'youtube' && provider !== 'bilibili') {
      return c.json({ error: 'Query param "provider" must be youtube or bilibili' }, 400);
    }
    if (!id) {
      return c.json({ error: 'Query param "id" is required' }, 400);
    }

    const page = pageRaw ? Number(pageRaw) : undefined;
    const result = await videoResolver.resolve(
      provider,
      id,
      page && Number.isFinite(page) && page >= 1 ? Math.floor(page) : undefined,
    );
    return c.json(result);
  });

  app.post('/api/admin/reload', async (c) => {
    const stats = await store.reload('manual');
    return c.json({
      ok: !stats.lastReloadError,
      ...stats,
    });
  });

  return app;
}
