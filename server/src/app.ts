import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { healthResponseSchema } from '@gym-hero/shared';
import { pingDatabase, type Database } from './db/client.ts';
import { createUnconfiguredGarminClient, type GarminClient } from './garmin/garmin-client.ts';
import { createSyncStore } from './repositories/sync-store.ts';
import { registerActivityRoutes } from './routes/activity-routes.ts';
import { registerExerciseRoutes } from './routes/exercise-routes.ts';
import { registerSetRoutes } from './routes/set-routes.ts';
import { registerSupersetRoutes } from './routes/superset-routes.ts';
import { registerSyncRoutes } from './routes/sync-routes.ts';
import { createActivityService } from './services/activity-service.ts';
import { createExerciseService } from './services/exercise-service.ts';
import { createSetService } from './services/set-service.ts';
import { createSupersetService } from './services/superset-service.ts';
import { createSyncService } from './services/sync-service.ts';

export interface AppOptions {
  // Built SPA to serve; absent in `npm run dev`, where Vite serves it.
  webRoot?: string;
  buildInfo?: BuildInfo;
  // Without a client every sync fails with the missing-key message.
  garmin?: GarminClient;
  clock?: () => Date;
}

export interface BuildInfo {
  version: string;
  commit: string;
}

export function buildApp(
  db: Database,
  {
    webRoot,
    buildInfo = { version: 'dev', commit: 'unknown' },
    garmin = createUnconfiguredGarminClient(),
    clock = () => new Date(),
  }: AppOptions = {},
): FastifyInstance {
  const app = Fastify({ logger: true });

  app.get('/api/health', async (request, reply) => {
    try {
      await pingDatabase(db);
    } catch (error) {
      request.log.error(error, 'database health check failed');
      return reply
        .code(503)
        .send({ error: { code: 'database_unavailable', message: 'Database is not reachable' } });
    }
    return healthResponseSchema.parse({ status: 'ok', database: 'ok', ...buildInfo });
  });

  registerActivityRoutes(app, createActivityService(db));

  registerExerciseRoutes(app, createExerciseService(db));
  registerSetRoutes(app, createSetService(db));
  registerSupersetRoutes(app, createSupersetService(db));

  registerSyncRoutes(
    app,
    createSyncService({
      store: createSyncStore(db),
      garmin,
      clock,
      log: { error: (details, message) => app.log.error({ err: details }, message) },
    }),
  );

  if (webRoot) {
    void app.register(fastifyStatic, { root: webRoot });
  }

  app.setNotFoundHandler((request, reply) => {
    const isApi = request.url === '/api' || request.url.startsWith('/api/');
    if (webRoot && request.method === 'GET' && !isApi) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).send({
      error: { code: 'not_found', message: `Route ${request.method} ${request.url} not found` },
    });
  });

  return app;
}
