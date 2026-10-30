import Fastify, { type FastifyInstance } from 'fastify';
import { healthResponseSchema } from '@gym-hero/shared';
import { pingDatabase, type Database } from './db/client.ts';

export function buildApp(db: Database): FastifyInstance {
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
    return healthResponseSchema.parse({ status: 'ok', database: 'ok' });
  });

  return app;
}
