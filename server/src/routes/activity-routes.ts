import type { FastifyInstance } from 'fastify';
import {
  activityDetailQuerySchema,
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityMetricsQuerySchema,
  activityMetricsResponseSchema,
  activityQuerySchema,
  activityTypesResponseSchema,
} from '@gym-hero/shared';
import {
  findUserId,
  isId,
  sendActivityNotFound,
  sendInvalidRequest,
  sendUserFailure,
  type UserActivityParams,
  type UserParams,
} from './http.ts';
import type { ActivityService } from '../services/activity-service.ts';
import type { UserService } from '../services/user-service.ts';

// Every route is under the user, so an activity is only ever read through its owner.
export function registerActivityRoutes(
  app: FastifyInstance,
  activities: ActivityService,
  users: UserService,
): void {
  app.get<{ Params: UserParams }>('/api/users/:userId/activities', async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    const query = activityQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
    }
    return activityListResponseSchema.parse(await activities.list(userId, query.data));
  });

  // Registered before `:id` so the word "types" is never read as an id.
  app.get<{ Params: UserParams }>('/api/users/:userId/activities/types', async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    return activityTypesResponseSchema.parse({ types: await activities.types(userId) });
  });

  // Also registered before `:id`.
  app.get<{ Params: UserParams }>(
    '/api/users/:userId/activities/metrics',
    async (request, reply) => {
      const userId = await findUserId(users, request.params.userId);
      if (userId === null) {
        return sendUserFailure(reply, 'user_not_found');
      }
      const query = activityMetricsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
      }
      return activityMetricsResponseSchema.parse({
        items: await activities.metrics(userId, query.data),
      });
    },
  );

  app.get<{ Params: UserActivityParams }>(
    '/api/users/:userId/activities/:id',
    async (request, reply) => {
      const userId = await findUserId(users, request.params.userId);
      if (userId === null) {
        return sendUserFailure(reply, 'user_not_found');
      }
      const query = activityDetailQuerySchema.safeParse(request.query);
      if (!query.success) {
        return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
      }
      const detail = isId(request.params.id)
        ? await activities.find(userId, request.params.id, query.data)
        : null;
      if (!detail) {
        return sendActivityNotFound(reply);
      }
      return activityDetailResponseSchema.parse(detail);
    },
  );
}
