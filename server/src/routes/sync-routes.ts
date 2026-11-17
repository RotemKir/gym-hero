import type { FastifyInstance } from 'fastify';
import { syncRunSchema, syncRunsQuerySchema, syncRunsResponseSchema } from '@gym-hero/shared';
import { findUserId, sendInvalidRequest, sendUserFailure, type UserParams } from './http.ts';
import {
  SyncInProgressError,
  SyncUserNotFoundError,
  type SyncService,
} from '../services/sync-service.ts';
import type { UserService } from '../services/user-service.ts';

export function registerSyncRoutes(
  app: FastifyInstance,
  sync: SyncService,
  users: UserService,
): void {
  // A failed sync is a saved result, not an HTTP failure, so it answers 200 with `isSuccess: false`.
  app.post<{ Params: UserParams }>('/api/users/:userId/sync', async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    try {
      return syncRunSchema.parse(await sync.run(userId));
    } catch (error) {
      if (error instanceof SyncInProgressError) {
        return reply
          .code(409)
          .send({ error: { code: 'sync_in_progress', message: 'A sync is already running' } });
      }
      // The user was removed between the check and the key read.
      if (error instanceof SyncUserNotFoundError) {
        return sendUserFailure(reply, 'user_not_found');
      }
      throw error;
    }
  });

  app.get<{ Params: UserParams }>('/api/users/:userId/sync-runs', async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    const query = syncRunsQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(
        reply,
        'The limit must be a whole number from 1 to 200',
        query.error,
      );
    }
    const status = await sync.status(userId, query.data.limit);
    return syncRunsResponseSchema.parse(status);
  });
}
