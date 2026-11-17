import { syncRunSchema, syncRunsResponseSchema } from '@gym-hero/shared';
import { apiGet, apiPost } from '../../api/client.ts';

const userPath = (userId: string) => `/api/users/${encodeURIComponent(userId)}`;

export const fetchSyncRuns = (userId: string) =>
  apiGet(`${userPath(userId)}/sync-runs`, syncRunsResponseSchema);

export const startSync = (userId: string) => apiPost(`${userPath(userId)}/sync`, syncRunSchema);
