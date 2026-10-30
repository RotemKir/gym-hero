import { healthResponseSchema } from '@gym-hero/shared';
import { apiGet } from './client.ts';

export const fetchHealth = () => apiGet('/api/health', healthResponseSchema);
