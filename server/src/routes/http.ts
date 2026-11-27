import type { FastifyReply } from 'fastify';
import { z } from 'zod';
import type { UserService } from '../services/user-service.ts';

export const ACTIVITY_NOT_FOUND_MESSAGE = 'Activity not found';

// A malformed id cannot exist, so routes answer 404 for it like for an unknown id.
export const isId = (value: string) => z.uuid().safeParse(value).success;

export const sendInvalidRequest = (reply: FastifyReply, message: string, error: z.ZodError) =>
  reply.code(400).send({
    error: { code: 'invalid_request', message, details: z.flattenError(error).fieldErrors },
  });

export const sendActivityNotFound = (reply: FastifyReply) =>
  reply
    .code(404)
    .send({ error: { code: 'activity_not_found', message: ACTIVITY_NOT_FOUND_MESSAGE } });

export const exerciseFailures = {
  exercise_not_found: { status: 404, message: 'Exercise not found' },
  exercise_name_taken: { status: 409, message: 'An exercise with that name already exists' },
  exercise_in_use: { status: 409, message: 'Sets use this exercise, so it cannot be removed' },
} as const;

export const sendExerciseFailure = (reply: FastifyReply, failure: keyof typeof exerciseFailures) =>
  reply
    .code(exerciseFailures[failure].status)
    .send({ error: { code: failure, message: exerciseFailures[failure].message } });

export const userFailures = {
  user_not_found: { status: 404, message: 'User not found' },
  user_name_taken: { status: 409, message: 'A user with that name already exists' },
} as const;

// The user of a path. Null for a malformed or unknown id, which both answer 404 user_not_found.
export async function findUserId(users: UserService, id: string): Promise<string | null> {
  return isId(id) && (await users.exists(id)) ? id : null;
}

export interface UserParams {
  userId: string;
}

export interface UserActivityParams extends UserParams {
  id: string;
}

export const sendUserFailure = (reply: FastifyReply, failure: keyof typeof userFailures) =>
  reply
    .code(userFailures[failure].status)
    .send({ error: { code: failure, message: userFailures[failure].message } });
