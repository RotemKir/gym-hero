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
import { isId, sendActivityNotFound, sendInvalidRequest } from './http.ts';
import type { ActivityService } from '../services/activity-service.ts';

export function registerActivityRoutes(app: FastifyInstance, activities: ActivityService): void {
  app.get('/api/activities', async (request, reply) => {
    const query = activityQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
    }
    return activityListResponseSchema.parse(await activities.list(query.data));
  });

  // Registered before `:id` so the word "types" is never read as an id.
  app.get('/api/activities/types', async () =>
    activityTypesResponseSchema.parse({ types: await activities.types() }),
  );

  // Also registered before `:id`.
  app.get('/api/activities/metrics', async (request, reply) => {
    const query = activityMetricsQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
    }
    return activityMetricsResponseSchema.parse({ items: await activities.metrics(query.data) });
  });

  app.get<{ Params: { id: string } }>('/api/activities/:id', async (request, reply) => {
    const query = activityDetailQuerySchema.safeParse(request.query);
    if (!query.success) {
      return sendInvalidRequest(reply, 'The activity filters are not valid', query.error);
    }
    const detail = isId(request.params.id)
      ? await activities.find(request.params.id, query.data)
      : null;
    if (!detail) {
      return sendActivityNotFound(reply);
    }
    return activityDetailResponseSchema.parse(detail);
  });
}
