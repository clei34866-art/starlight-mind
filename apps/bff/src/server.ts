import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { ContentStore } from './contentStore.js';
import { VideoResolver } from './videoResolver.js';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '127.0.0.1';

const store = new ContentStore();
const stats = await store.load();
store.startWatching();

const videoResolver = new VideoResolver();
const app = createApp(store, videoResolver);

const server = serve(
  {
    fetch: app.fetch,
    hostname: HOST,
    port: PORT,
  },
  (info) => {
    console.log(
      `[bff] listening on http://${HOST}:${info.port} | contentDir=${stats.contentDir} | isms=${stats.ismCount} | nodes=${stats.nodeCount}`,
    );
  },
);

const shutdown = (signal: string) => {
  console.log(`[bff] received ${signal}, shutting down...`);
  store.stopWatching();
  server.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
