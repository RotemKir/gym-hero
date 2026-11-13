import type { FastifyInstance } from 'fastify';
import { syncRunSchema, syncRunsQuerySchema, syncRunsResponseSchema } from '@gym-hero/shared';
import { sendInvalidRequest } from './http.ts';
import { SyncInProgressError, type SyncService } from '../services/sync-service.ts';

export function registerSyncRoutes(app: FastifyInstance, sync: SyncService): void {
  // A failed sync is a saved result, not an HTTP failure, so it answers 200 with `isSuccess: false`.
  app.post('/api/sync', async (_request, reply) => {
    try {
      return syncRunSchema.parse(await sync.run());
    } catch (error) {
      if (error instanceof SyncInProgressError) {
        return reply
          .code(409)
          .send({ error: { code: 'sync_in_progress', message: 'A sync is already running' } });
      }
      throw error;
    }
  });

  app.get('/api/sync-runs', async (request, reply) => {
    const query = syncRunsQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(
        reply,
        'The limit must be a whole number from 1 to 200',
        query.error,
      );
    }
    const status = await sync.status(query.data.limit);
    return syncRunsResponseSchema.parse(status);
  });
}
