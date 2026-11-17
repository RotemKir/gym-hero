import type { FastifyInstance } from 'fastify';
import {
  createUserBodySchema,
  testKeyBodySchema,
  testKeyResponseSchema,
  updateUserBodySchema,
  userSchema,
  usersResponseSchema,
} from '@gym-hero/shared';
import { isId, sendInvalidRequest, sendUserFailure } from './http.ts';
import type { UserService } from '../services/user-service.ts';

const CREATE_MESSAGE = 'Send a name of 1 to 60 characters and a Garmin key';
const UPDATE_MESSAGE = 'Send a name of 1 to 60 characters or a Garmin key';
const TEST_MESSAGE = 'Send either a Garmin key or a user id';

// No message or log here repeats a request body, because a body can hold a Garmin key.
export function registerUserRoutes(app: FastifyInstance, users: UserService): void {
  app.get('/api/users', async () => usersResponseSchema.parse({ items: await users.list() }));

  app.get<{ Params: { id: string } }>('/api/users/:id', async (request, reply) => {
    const found = isId(request.params.id) ? await users.find(request.params.id) : null;
    return found ? userSchema.parse(found) : sendUserFailure(reply, 'user_not_found');
  });

  app.post('/api/users', async (request, reply) => {
    const body = createUserBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, CREATE_MESSAGE, body.error);
    }
    const result = await users.create(body.data.name, body.data.garminKey);
    return result.ok
      ? reply.code(201).send(userSchema.parse(result.value))
      : sendUserFailure(reply, result.failure);
  });

  app.post('/api/users/test-key', async (request, reply) => {
    const body = testKeyBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, TEST_MESSAGE, body.error);
    }
    const result = await users.testKey(body.data);
    return result.ok
      ? testKeyResponseSchema.parse({ result: result.value })
      : sendUserFailure(reply, result.failure);
  });

  app.patch<{ Params: { id: string } }>('/api/users/:id', async (request, reply) => {
    const body = updateUserBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, UPDATE_MESSAGE, body.error);
    }
    if (!isId(request.params.id)) {
      return sendUserFailure(reply, 'user_not_found');
    }
    const result = await users.update(request.params.id, body.data);
    return result.ok ? userSchema.parse(result.value) : sendUserFailure(reply, result.failure);
  });

  app.delete<{ Params: { id: string } }>('/api/users/:id', async (request, reply) => {
    if (!isId(request.params.id)) {
      return sendUserFailure(reply, 'user_not_found');
    }
    const result = await users.remove(request.params.id);
    return result.ok ? reply.code(204).send() : sendUserFailure(reply, result.failure);
  });
}
