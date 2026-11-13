import type { FastifyInstance } from 'fastify';
import { syncRunSchema, syncRunsResponseSchema, type SyncRun } from '@gym-hero/shared';
import { z } from 'zod';
import type { SyncRunRow } from '../db/schema.ts';
import { SyncInProgressError, type SyncService } from '../services/sync-service.ts';

export const syncRunsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

function toApiRun(row: SyncRunRow): SyncRun {
  return syncRunSchema.parse({
    id: row.id,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt.toISOString(),
    isSuccess: row.isSuccess,
    error: row.error,
    newCount: row.newCount,
    updatedCount: row.updatedCount,
  });
}

export function registerSyncRoutes(app: FastifyInstance, sync: SyncService): void {
  // A failed sync is a saved result, not an HTTP failure, so it answers 200 with `isSuccess: false`.
  app.post('/api/sync', async (_request, reply) => {
    try {
      return toApiRun(await sync.run());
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
      return reply.code(400).send({
        error: {
          code: 'invalid_request',
          message: 'The limit must be a whole number from 1 to 200',
          details: z.flattenError(query.error).fieldErrors,
        },
      });
    }
    const status = await sync.status(query.data.limit);
    return syncRunsResponseSchema.parse({
      isRunning: status.isRunning,
      lastSuccess: status.lastSuccess ? toApiRun(status.lastSuccess) : null,
      runs: status.runs.map(toApiRun),
    });
  });
}
