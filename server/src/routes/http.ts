import type { FastifyReply } from 'fastify';
import { z } from 'zod';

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
