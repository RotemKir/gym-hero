import type { FastifyInstance, FastifyReply } from 'fastify';
import {
  activitySetSchema,
  activitySetsResponseSchema,
  createSetBodySchema,
  updateSetBodySchema,
} from '@gym-hero/shared';
import { z } from 'zod';
import type { SetFailure, SetResult, SetService } from '../services/set-service.ts';

const failures: Record<SetFailure, { status: number; message: string }> = {
  activity_not_found: { status: 404, message: 'Activity not found' },
  exercise_not_found: { status: 404, message: 'Exercise not found' },
  set_not_found: { status: 404, message: 'Set not found' },
  not_strength: { status: 422, message: 'Only strength activities can have sets' },
  weight_count_without_weight: { status: 400, message: 'A weight count needs a weight' },
};

const sendFailure = (reply: FastifyReply, failure: SetFailure) =>
  reply
    .code(failures[failure].status)
    .send({ error: { code: failure, message: failures[failure].message } });

const sendResult = (reply: FastifyReply, result: SetResult, status: number) =>
  result.ok
    ? reply.code(status).send(activitySetSchema.parse(result.set))
    : sendFailure(reply, result.failure);

const invalidBody = (reply: FastifyReply, error: z.ZodError) =>
  reply.code(400).send({
    error: {
      code: 'invalid_request',
      message: 'The set body is not valid',
      details: z.flattenError(error).fieldErrors,
    },
  });

// A malformed id cannot exist, so it answers 404 like an unknown one.
const isId = (value: string) => z.uuid().safeParse(value).success;

export function registerSetRoutes(app: FastifyInstance, sets: SetService): void {
  app.get<{ Params: { id: string } }>('/api/activities/:id/sets', async (request, reply) => {
    const items = isId(request.params.id) ? await sets.list(request.params.id) : null;
    return items
      ? activitySetsResponseSchema.parse({ items })
      : sendFailure(reply, 'activity_not_found');
  });

  app.post<{ Params: { id: string } }>('/api/activities/:id/sets', async (request, reply) => {
    const body = createSetBodySchema.safeParse(request.body);
    if (!body.success) {
      return invalidBody(reply, body.error);
    }
    if (!isId(request.params.id)) {
      return sendFailure(reply, 'activity_not_found');
    }
    return sendResult(reply, await sets.add(request.params.id, body.data), 201);
  });

  app.patch<{ Params: { id: string; setId: string } }>(
    '/api/activities/:id/sets/:setId',
    async (request, reply) => {
      const body = updateSetBodySchema.safeParse(request.body);
      if (!body.success) {
        return invalidBody(reply, body.error);
      }
      const { id, setId } = request.params;
      if (!isId(id) || !isId(setId)) {
        return sendFailure(reply, 'set_not_found');
      }
      return sendResult(reply, await sets.update(id, setId, body.data), 200);
    },
  );

  app.delete<{ Params: { id: string; setId: string } }>(
    '/api/activities/:id/sets/:setId',
    async (request, reply) => {
      const { id, setId } = request.params;
      if (!isId(id) || !isId(setId) || !(await sets.remove(id, setId))) {
        return sendFailure(reply, 'set_not_found');
      }
      return reply.code(204).send();
    },
  );
}
