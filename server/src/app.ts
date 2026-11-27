import fastifyStatic from '@fastify/static';
import fastifySwagger, { type FastifyStaticSwaggerOptions } from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import { healthResponseSchema } from '@gym-hero/shared';
import { pingDatabase, type Database } from './db/client.ts';
import { createOfflineGarminClient, type GarminClient } from './garmin/garmin-client.ts';
import { buildOpenApiDocument } from './openapi.ts';
import { createActivityStore } from './repositories/activity-db-store.ts';
import { createExerciseStore } from './repositories/exercise-db-store.ts';
import { createSyncStore } from './repositories/sync-db-store.ts';
import { createUserStore } from './repositories/user-db-store.ts';
import { createWorkoutStore } from './repositories/workout-db-store.ts';
import { registerActivityRoutes } from './routes/activity-routes.ts';
import { registerExerciseRoutes } from './routes/exercise-routes.ts';
import { registerUserRoutes } from './routes/user-routes.ts';
import { registerWorkoutRoutes } from './routes/workout-routes.ts';
import { registerSyncRoutes } from './routes/sync-routes.ts';
import { createActivityService } from './services/activity-service.ts';
import { createExerciseService } from './services/exercise-service.ts';
import { createUserService } from './services/user-service.ts';
import { createWorkoutService } from './services/workout-service.ts';
import { createSyncService } from './services/sync-service.ts';

type StaticDocument = Extract<
  NonNullable<FastifyStaticSwaggerOptions['specification']>,
  { document: unknown }
>['document'];

export interface AppOptions {
  // Built SPA to serve; absent in `npm run dev`, where Vite serves it.
  webRoot?: string;
  buildInfo?: BuildInfo;
  // Without a client every sync fails as if Garmin were unreachable.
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
    garmin = createOfflineGarminClient(),
    clock = () => new Date(),
  }: AppOptions = {},
): FastifyInstance {
  const app = Fastify({ logger: true });

  // The spec is at /api/docs/json and the UI at /api/docs. Both sit under /api, so the SPA fallback skips them.
  void app.register(fastifySwagger, {
    mode: 'static',
    // The plugin types only name OpenAPI 2 and 3.0, but it passes a 3.1 document through unchanged.
    specification: {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      document: buildOpenApiDocument(buildInfo.version) as unknown as StaticDocument,
    },
  });
  void app.register(fastifySwaggerUi, { routePrefix: '/api/docs' });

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

  const sync = createSyncService({
    store: createSyncStore(db),
    garmin,
    clock,
    log: { error: (details, message) => app.log.error({ err: details }, message) },
  });
  const users = createUserService(
    createUserStore(db),
    garmin,
    (userId) => sync.cancel(userId),
    () => sync.runningUserId(),
  );

  registerActivityRoutes(app, createActivityService(createActivityStore(db)), users);
  registerExerciseRoutes(app, createExerciseService(createExerciseStore(db)));
  registerUserRoutes(app, users);
  registerWorkoutRoutes(app, createWorkoutService(createWorkoutStore(db)), users);
  registerSyncRoutes(app, sync, users);

  if (webRoot) {
    void app.register(fastifyStatic, { root: webRoot });
  }

  // Framework errors (bad JSON, body too large) and unexpected failures use the documented shape.
  // A 5xx never sends the error text, because database errors carry the failed SQL and its parameters.
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const status = typeof error.statusCode === 'number' ? error.statusCode : 500;
    if (status >= 500) {
      request.log.error(error, 'request failed');
      return reply
        .code(500)
        .send({ error: { code: 'internal_error', message: 'Something went wrong' } });
    }
    const code = status === 413 ? 'payload_too_large' : 'invalid_request';
    return reply.code(status).send({ error: { code, message: error.message } });
  });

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
