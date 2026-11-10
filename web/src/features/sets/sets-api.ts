import {
  activitySetSchema,
  activitySetsResponseSchema,
  exerciseSchema,
  exercisesResponseSchema,
  supersetDetailSchema,
  supersetSchema,
  supersetsResponseSchema,
  type CreateSetBody,
  type UpdateSetBody,
  type UpdateSupersetBody,
} from '@gym-hero/shared';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../../api/client.ts';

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

const supersetsPath = (activityId: string) =>
  `/api/activities/${encodeURIComponent(activityId)}/supersets`;

const supersetPath = (activityId: string, supersetId: string) =>
  `${supersetsPath(activityId)}/${encodeURIComponent(supersetId)}`;

export const groupSets = (activityId: string, setIds: string[]) =>
  apiPost(supersetsPath(activityId), supersetSchema, { setIds });

export const replaceSupersetSets = (activityId: string, supersetId: string, setIds: string[]) =>
  apiPut(supersetPath(activityId, supersetId), supersetSchema, { setIds });

export const ungroupSuperset = (activityId: string, supersetId: string) =>
  apiDelete(supersetPath(activityId, supersetId));

export const fetchSupersets = (activityId: string) =>
  apiGet(supersetsPath(activityId), supersetsResponseSchema);

export const updateSuperset = (activityId: string, supersetId: string, body: UpdateSupersetBody) =>
  apiPatch(supersetPath(activityId, supersetId), supersetDetailSchema, body);
