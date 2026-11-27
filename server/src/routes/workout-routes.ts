import type { FastifyInstance, FastifyReply } from 'fastify';
import { workoutBodySchema, workoutSchema } from '@gym-hero/shared';
import {
  findUserId,
  isId,
  sendActivityNotFound,
  sendInvalidRequest,
  sendUserFailure,
  type UserActivityParams,
} from './http.ts';
import { workoutFailures } from './workout-failures.ts';
import type { UserService } from '../services/user-service.ts';
import type { WorkoutFailure, WorkoutService } from '../services/workout-service.ts';

const sendFailure = (reply: FastifyReply, failure: WorkoutFailure) =>
  reply
    .code(workoutFailures[failure].status)
    .send({ error: { code: failure, message: workoutFailures[failure].message } });

const etag = (version: number) => `"${version}"`;

// workout_version is a Postgres integer. A larger number would fail in the query instead of mismatching.
const MAX_VERSION = 2_147_483_647;

// The version in an If-Match value such as "3". A value that is not a version never matches.
function parseVersion(header: string): number {
  const match = /^(?:W\/)?"(\d+)"$/.exec(header.trim());
  const version = match?.[1] === undefined ? -1 : Number(match[1]);
  return version > MAX_VERSION ? -1 : version;
}

export function registerWorkoutRoutes(
  app: FastifyInstance,
  workouts: WorkoutService,
  users: UserService,
): void {
  const workoutPath = '/api/users/:userId/activities/:id/workout';

  app.get<{ Params: UserActivityParams }>(workoutPath, async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    const stored = isId(request.params.id) ? await workouts.get(userId, request.params.id) : null;
    if (!stored) {
      return sendActivityNotFound(reply);
    }
    return reply.header('etag', etag(stored.version)).send(workoutSchema.parse(stored.workout));
  });

  app.put<{ Params: UserActivityParams }>(workoutPath, async (request, reply) => {
    const userId = await findUserId(users, request.params.userId);
    if (userId === null) {
      return sendUserFailure(reply, 'user_not_found');
    }
    if (!isId(request.params.id)) {
      return sendActivityNotFound(reply);
    }
    const ifMatch = request.headers['if-match'];
    if (ifMatch === undefined) {
      return reply.code(428).send({
        error: { code: 'precondition_required', message: 'The If-Match header is required' },
      });
    }
    const body = workoutBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, 'The workout body is not valid', body.error);
    }
    const result = await workouts.save(userId, request.params.id, parseVersion(ifMatch), body.data);
    if (!result.ok) {
      return sendFailure(reply, result.failure);
    }
    return reply.header('etag', etag(result.version)).send(workoutSchema.parse(result.workout));
  });
}
