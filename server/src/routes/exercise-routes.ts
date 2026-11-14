import type { FastifyInstance } from 'fastify';
import {
  createExerciseBodySchema,
  exerciseSchema,
  exerciseWithCountSchema,
  exercisesResponseSchema,
  renameExerciseBodySchema,
} from '@gym-hero/shared';
import { isId, sendExerciseFailure, sendInvalidRequest } from './http.ts';
import type { ExerciseService } from '../services/exercise-service.ts';

const NAME_MESSAGE = 'The exercise name must be 1 to 60 characters';

export function registerExerciseRoutes(app: FastifyInstance, exercises: ExerciseService): void {
  app.get('/api/exercises', async () =>
    exercisesResponseSchema.parse({ items: await exercises.list() }),
  );

  app.get<{ Params: { id: string } }>('/api/exercises/:id', async (request, reply) => {
    const found = isId(request.params.id) ? await exercises.find(request.params.id) : null;
    return found
      ? exerciseWithCountSchema.parse(found)
      : sendExerciseFailure(reply, 'exercise_not_found');
  });

  app.post('/api/exercises', async (request, reply) => {
    const body = createExerciseBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, NAME_MESSAGE, body.error);
    }
    const result = await exercises.create(body.data.name);
    return result.ok
      ? reply.code(201).send(exerciseSchema.parse(result.value))
      : sendExerciseFailure(reply, result.failure);
  });

  app.patch<{ Params: { id: string } }>('/api/exercises/:id', async (request, reply) => {
    const body = renameExerciseBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, NAME_MESSAGE, body.error);
    }
    if (!isId(request.params.id)) {
      return sendExerciseFailure(reply, 'exercise_not_found');
    }
    const result = await exercises.rename(request.params.id, body.data.name);
    return result.ok
      ? exerciseWithCountSchema.parse(result.value)
      : sendExerciseFailure(reply, result.failure);
  });

  app.delete<{ Params: { id: string } }>('/api/exercises/:id', async (request, reply) => {
    if (!isId(request.params.id)) {
      return sendExerciseFailure(reply, 'exercise_not_found');
    }
    const result = await exercises.remove(request.params.id);
    return result.ok ? reply.code(204).send() : sendExerciseFailure(reply, result.failure);
  });
}
