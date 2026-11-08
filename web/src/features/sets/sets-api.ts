import {
  activitySetSchema,
  activitySetsResponseSchema,
  exerciseSchema,
  exercisesResponseSchema,
  type CreateSetBody,
  type UpdateSetBody,
} from '@gym-hero/shared';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../api/client.ts';

const setsPath = (activityId: string) => `/api/activities/${encodeURIComponent(activityId)}/sets`;

export const fetchExercises = () => apiGet('/api/exercises', exercisesResponseSchema);

export const createExercise = (name: string) => apiPost('/api/exercises', exerciseSchema, { name });

export const fetchSets = (activityId: string) =>
  apiGet(setsPath(activityId), activitySetsResponseSchema);

export const addSet = (activityId: string, body: CreateSetBody) =>
  apiPost(setsPath(activityId), activitySetSchema, body);

export const updateSet = (activityId: string, setId: string, body: UpdateSetBody) =>
  apiPatch(`${setsPath(activityId)}/${encodeURIComponent(setId)}`, activitySetSchema, body);

export const removeSet = (activityId: string, setId: string) =>
  apiDelete(`${setsPath(activityId)}/${encodeURIComponent(setId)}`);
