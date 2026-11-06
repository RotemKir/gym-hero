import { syncRunSchema, syncRunsResponseSchema } from '@gym-hero/shared';
import { apiGet, apiPost } from '../../api/client.ts';

export const fetchSyncRuns = () => apiGet('/api/sync-runs', syncRunsResponseSchema);

export const startSync = () => apiPost('/api/sync', syncRunSchema);
