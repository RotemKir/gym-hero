import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import { healthResponseSchema } from '@gym-hero/shared';
import { pingDatabase, type Database } from './db/client.ts';

export interface AppOptions {
  // Built SPA to serve; absent in `npm run dev`, where Vite serves it.
  webRoot?: string;
  buildInfo?: BuildInfo;
}

export interface BuildInfo {
  version: string;
  commit: string;
}

export function buildApp(
  db: Database,
  { webRoot, buildInfo = { version: 'dev', commit: 'unknown' } }: AppOptions = {},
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
