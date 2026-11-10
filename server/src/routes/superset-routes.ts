import type { FastifyInstance, FastifyReply } from 'fastify';
import {
  supersetBodySchema,
  supersetDetailSchema,
  supersetSchema,
  supersetsResponseSchema,
  updateSupersetBodySchema,
} from '@gym-hero/shared';
import { z } from 'zod';
import type {
  SupersetFailure,
  SupersetResult,
  SupersetService,
} from '../services/superset-service.ts';

const failures: Record<SupersetFailure, { status: number; message: string }> = {
  activity_not_found: { status: 404, message: 'Activity not found' },
  superset_not_found: { status: 404, message: 'Superset not found' },
  set_not_found: { status: 404, message: 'Set not found' },
  too_few_sets: { status: 422, message: 'A superset needs two or more sets' },
  set_other_activity: { status: 422, message: 'A set belongs to another activity' },
  set_in_superset: { status: 422, message: 'A set is already in another superset' },
  sets_not_adjacent: { status: 422, message: 'The sets are not next to each other' },
};

const sendFailure = (reply: FastifyReply, failure: SupersetFailure) =>
  reply
    .code(failures[failure].status)
    .send({ error: { code: failure, message: failures[failure].message } });

const sendResult = (reply: FastifyReply, result: SupersetResult, status: number) =>
  result.ok
    ? reply.code(status).send(supersetSchema.parse(result.superset))
    : sendFailure(reply, result.failure);

const invalidBody = (reply: FastifyReply, error: z.ZodError) =>
  reply.code(400).send({
    error: {
      code: 'invalid_request',
      message: 'The superset body is not valid',
      details: z.flattenError(error).fieldErrors,
    },
  });

// A malformed id cannot exist, so it answers 404 like an unknown one.
const isId = (value: string) => z.uuid().safeParse(value).success;

export function registerSupersetRoutes(app: FastifyInstance, supersets: SupersetService): void {
  app.get<{ Params: { id: string } }>('/api/activities/:id/supersets', async (request, reply) => {
    const items = isId(request.params.id) ? await supersets.list(request.params.id) : null;
    return items
      ? supersetsResponseSchema.parse({ items })
      : sendFailure(reply, 'activity_not_found');
  });

  app.post<{ Params: { id: string } }>('/api/activities/:id/supersets', async (request, reply) => {
    const body = supersetBodySchema.safeParse(request.body);
    if (!body.success) {
      return invalidBody(reply, body.error);
    }
    if (!isId(request.params.id)) {
      return sendFailure(reply, 'activity_not_found');
    }
    return sendResult(reply, await supersets.create(request.params.id, body.data.setIds), 201);
  });

  app.put<{ Params: { id: string; supersetId: string } }>(
    '/api/activities/:id/supersets/:supersetId',
    async (request, reply) => {
      const body = supersetBodySchema.safeParse(request.body);
      if (!body.success) {
        return invalidBody(reply, body.error);
      }
      const { id, supersetId } = request.params;
      if (!isId(id) || !isId(supersetId)) {
        return sendFailure(reply, 'superset_not_found');
      }
      return sendResult(reply, await supersets.replace(id, supersetId, body.data.setIds), 200);
    },
  );

  app.patch<{ Params: { id: string; supersetId: string } }>(
    '/api/activities/:id/supersets/:supersetId',
    async (request, reply) => {
      const body = updateSupersetBodySchema.safeParse(request.body);
      if (!body.success) {
        return invalidBody(reply, body.error);
      }
      const { id, supersetId } = request.params;
      if (!isId(id) || !isId(supersetId)) {
        return sendFailure(reply, 'superset_not_found');
      }
      const result = await supersets.update(id, supersetId, body.data);
      return result.ok
        ? supersetDetailSchema.parse(result.superset)
        : sendFailure(reply, result.failure);
    },
  );

  app.delete<{ Params: { id: string; supersetId: string } }>(
    '/api/activities/:id/supersets/:supersetId',
    async (request, reply) => {
      const { id, supersetId } = request.params;
      if (!isId(id) || !isId(supersetId) || !(await supersets.ungroup(id, supersetId))) {
        return sendFailure(reply, 'superset_not_found');
      }
      return reply.code(204).send();
    },
  );
}
