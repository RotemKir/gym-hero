import {
  exerciseSchema,
  exerciseWithCountSchema,
  exercisesResponseSchema,
  type ExerciseWithCount,
} from '@gym-hero/shared';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../api/client.ts';

const exercisePath = (id: string) => `/api/exercises/${encodeURIComponent(id)}`;

export const fetchExercises = () => apiGet('/api/exercises', exercisesResponseSchema);

export const createExercise = (name: string) => apiPost('/api/exercises', exerciseSchema, { name });

export const fetchExercise = (id: string): Promise<ExerciseWithCount> =>
  apiGet(exercisePath(id), exerciseWithCountSchema);

export const renameExercise = (id: string, name: string): Promise<ExerciseWithCount> =>
  apiPatch(exercisePath(id), exerciseWithCountSchema, { name });

export const removeExercise = (id: string) => apiDelete(exercisePath(id));
