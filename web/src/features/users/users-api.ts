import {
  testKeyResponseSchema,
  userSchema,
  usersResponseSchema,
  type KeyTestResult,
  type User,
} from '@gym-hero/shared';
import { apiDelete, apiGet, apiPatch, apiPost } from '../../api/client.ts';

const userPath = (id: string) => `/api/users/${encodeURIComponent(id)}`;

export const USERS_KEY = ['users'];
export const userKey = (id: string) => ['user', id];

export const fetchUsers = () => apiGet('/api/users', usersResponseSchema);

export const fetchUser = (id: string): Promise<User> => apiGet(userPath(id), userSchema);

export const createUser = (name: string, garminKey: string): Promise<User> =>
  apiPost('/api/users', userSchema, { name, garminKey });

export const renameUser = (id: string, name: string): Promise<User> =>
  apiPatch(userPath(id), userSchema, { name });

export const replaceUserKey = (id: string, garminKey: string): Promise<User> =>
  apiPatch(userPath(id), userSchema, { garminKey });

export const removeUser = (id: string) => apiDelete(userPath(id));

// Tests a typed key that is not saved, or the saved key of a user.
export const testKey = async (
  target: { garminKey: string } | { userId: string },
): Promise<KeyTestResult> =>
  (await apiPost('/api/users/test-key', testKeyResponseSchema, target)).result;
