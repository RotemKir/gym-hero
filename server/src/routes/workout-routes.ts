import type { FastifyInstance, FastifyReply } from 'fastify';
import { workoutBodySchema, workoutSchema } from '@gym-hero/shared';
import { z } from 'zod';
import type { WorkoutFailure, WorkoutService } from '../services/workout-service.ts';

const failures: Record<WorkoutFailure, { status: number; message: string }> = {
  activity_not_found: { status: 404, message: 'Activity not found' },
  version_mismatch: { status: 412, message: 'The workout changed since it was read' },
  not_strength: { status: 422, message: 'Only strength activities can have a workout' },
  exercise_not_found: { status: 422, message: 'An exercise does not exist' },
  superset_too_small: { status: 422, message: 'A superset needs two or more sets' },
  superset_value_on_set: {
    status: 422,
    message: 'A set holds a value that its superset holds',
  },
  duplicate_id: { status: 422, message: 'An id is used twice' },
  invalid_set_values: {
    status: 422,
    message: 'A set holds repetitions or time, not both, and a weight needs its count',
  },
  id_in_other_activity: { status: 422, message: 'An id belongs to another activity' },
};

const sendFailure = (reply: FastifyReply, failure: WorkoutFailure) =>
  reply
    .code(failures[failure].status)
    .send({ error: { code: failure, message: failures[failure].message } });

// A malformed id cannot exist, so it answers 404 like an unknown one.
const isId = (value: string) => z.uuid().safeParse(value).success;

const etag = (version: number) => `"${version}"`;

// The version in an If-Match value such as "3". A value that is not a version never matches.
function parseVersion(header: string): number {
  const match = /^(?:W\/)?"(\d+)"$/.exec(header.trim());
  return match?.[1] === undefined ? -1 : Number(match[1]);
}

export function registerWorkoutRoutes(app: FastifyInstance, workouts: WorkoutService): void {
  app.get<{ Params: { id: string } }>('/api/activities/:id/workout', async (request, reply) => {
    const stored = isId(request.params.id) ? await workouts.get(request.params.id) : null;
    if (!stored) {
      return sendFailure(reply, 'activity_not_found');
    }
    return reply.header('etag', etag(stored.version)).send(workoutSchema.parse(stored.workout));
  });

  app.put<{ Params: { id: string } }>('/api/activities/:id/workout', async (request, reply) => {
    const ifMatch = request.headers['if-match'];
    if (ifMatch === undefined) {
      return reply.code(428).send({
        error: { code: 'precondition_required', message: 'The If-Match header is required' },
      });
    }
    const body = workoutBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({
        error: {
          code: 'invalid_request',
          message: 'The workout body is not valid',
          details: z.flattenError(body.error).fieldErrors,
        },
      });
    }
    if (!isId(request.params.id)) {
      return sendFailure(reply, 'activity_not_found');
    }
    const result = await workouts.save(request.params.id, parseVersion(ifMatch), body.data);
    if (!result.ok) {
      return sendFailure(reply, result.failure);
    }
    return reply.header('etag', etag(result.version)).send(workoutSchema.parse(result.workout));
  });
}
