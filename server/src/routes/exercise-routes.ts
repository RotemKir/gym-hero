import type { FastifyInstance } from 'fastify';
import {
  createExerciseBodySchema,
  exerciseSchema,
  exercisesResponseSchema,
} from '@gym-hero/shared';
import { z } from 'zod';
import type { ExerciseService } from '../services/exercise-service.ts';

export function registerExerciseRoutes(app: FastifyInstance, exercises: ExerciseService): void {
  app.get('/api/exercises', async () =>
    exercisesResponseSchema.parse({ items: await exercises.list() }),
  );

  app.post('/api/exercises', async (request, reply) => {
    const body = createExerciseBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({
        error: {
          code: 'invalid_request',
          message: 'The exercise name must be 1 to 60 characters',
          details: z.flattenError(body.error).fieldErrors,
        },
      });
    }
    const { exercise, isNew } = await exercises.create(body.data.name);
    return reply.code(isNew ? 201 : 200).send(exerciseSchema.parse(exercise));
  });
}
