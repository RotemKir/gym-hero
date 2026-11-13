import type { FastifyInstance } from 'fastify';
import {
  createExerciseBodySchema,
  exerciseSchema,
  exercisesResponseSchema,
} from '@gym-hero/shared';
import { sendInvalidRequest } from './http.ts';
import type { ExerciseService } from '../services/exercise-service.ts';

export function registerExerciseRoutes(app: FastifyInstance, exercises: ExerciseService): void {
  app.get('/api/exercises', async () =>
    exercisesResponseSchema.parse({ items: await exercises.list() }),
  );

  app.post('/api/exercises', async (request, reply) => {
    const body = createExerciseBodySchema.safeParse(request.body);
    if (!body.success) {
      return sendInvalidRequest(reply, 'The exercise name must be 1 to 60 characters', body.error);
    }
    const { exercise, isNew } = await exercises.create(body.data.name);
    return reply.code(isNew ? 201 : 200).send(exerciseSchema.parse(exercise));
  });
}
