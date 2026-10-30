import Fastify, { type FastifyInstance } from 'fastify';
import { healthResponseSchema } from '@gym-hero/shared';

export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: true });

  app.get('/api/health', () => healthResponseSchema.parse({ status: 'ok' }));

  return app;
}
