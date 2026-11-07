import type { FastifyInstance } from 'fastify';
import {
  activityDetailQuerySchema,
  activityDetailResponseSchema,
  activityListResponseSchema,
  activityQuerySchema,
  activityTypesResponseSchema,
  type ActivityDetailResponse,
  type ActivityListItem,
} from '@gym-hero/shared';
import { z } from 'zod';
import type { ActivityRow } from '../db/schema.ts';
import type { Neighbours } from '../repositories/activity-repository.ts';
import type { ActivityService } from '../services/activity-service.ts';

// Postgres returns the local start as `2026-10-29 19:00:59`.
const toLocalIso = (startLocal: string) => startLocal.replace(' ', 'T').slice(0, 19);

function toListItem(row: ActivityRow): ActivityListItem {
  return {
    id: row.id,
    type: row.type,
    startLocal: toLocalIso(row.startLocal),
    durationS: row.durationS,
  };
}

function toDetail(row: ActivityRow & Neighbours): ActivityDetailResponse {
  const zones = [row.hrZone1S, row.hrZone2S, row.hrZone3S, row.hrZone4S, row.hrZone5S];
  return activityDetailResponseSchema.parse({
    ...toListItem(row),
    calories: row.calories,
    activeCalories: row.activeCalories,
    avgHr: row.avgHr,
    maxHr: row.maxHr,
    sweatLossMl: row.sweatLossMl,
    aerobicEffect: row.aerobicEffect,
    anaerobicEffect: row.anaerobicEffect,
    hrZonesS: zones.every((seconds) => seconds !== null) ? zones : null,
    previousId: row.previousId,
    nextId: row.nextId,
  });
}

export function registerActivityRoutes(app: FastifyInstance, activities: ActivityService): void {
  app.get('/api/activities', async (request, reply) => {
    const query = activityQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({
        error: {
          code: 'invalid_request',
          message: 'The activity filters are not valid',
          details: z.flattenError(query.error).fieldErrors,
        },
      });
    }
    const page = await activities.list(query.data);
    return activityListResponseSchema.parse({
      items: page.rows.map(toListItem),
      total: page.total,
    });
  });

  // Registered before `:id` so the word "types" is never read as an id.
  app.get('/api/activities/types', async () =>
    activityTypesResponseSchema.parse({ types: await activities.types() }),
  );

  app.get<{ Params: { id: string } }>('/api/activities/:id', async (request, reply) => {
    const query = activityDetailQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({
        error: {
          code: 'invalid_request',
          message: 'The activity filters are not valid',
          details: z.flattenError(query.error).fieldErrors,
        },
      });
    }
    // A malformed id cannot exist, so it answers 404 like an unknown one.
    const row = z.uuid().safeParse(request.params.id).success
      ? await activities.find(request.params.id, query.data)
      : null;
    if (!row) {
      return reply
        .code(404)
        .send({ error: { code: 'activity_not_found', message: 'Activity not found' } });
    }
    return toDetail(row);
  });
}
