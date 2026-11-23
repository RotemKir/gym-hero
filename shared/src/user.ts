import { z } from 'zod';

export const USER_NAME_MAX = 60;

// The first characters of a key that the UI shows. The rest is hidden.
export const GARMIN_KEY_VISIBLE = 14;
export const GARMIN_KEY_MASK_DOTS = 12;
const MASK_DOT = '•';

// The display name: trimmed, with inner runs of whitespace collapsed to one space.
export function normalizeUserName(name: string): string {
  return name.trim().replaceAll(/\s+/g, ' ');
}

// The key that makes names unique without regard to case.
export function userNameKey(name: string): string {
  return normalizeUserName(name).toLowerCase();
}

// The first 14 characters and 12 bullets. A short key shows at most half of its characters, so the
// mask never reveals a whole key. The bullets are the same for every key, so they hide the length.
export function maskGarminKey(key: string): string {
  const visible = Math.min(GARMIN_KEY_VISIBLE, Math.floor(key.length / 2));
  return key.slice(0, visible) + MASK_DOT.repeat(GARMIN_KEY_MASK_DOTS);
}

const userNameSchema = z
  .string()
  .transform(normalizeUserName)
  .pipe(z.string().min(1).max(USER_NAME_MAX));

// A key is pasted from Garmin Connect, so stray spaces around it are dropped.
const garminKeySchema = z
  .string()
  .transform((key) => key.trim())
  .pipe(z.string().min(1).max(512));

// `syncing` while the user is the one syncing, else `error` or `synced` by the latest run, else `never`.
export const USER_SYNC_STATUSES = ['syncing', 'error', 'synced', 'never'] as const;

export type UserSyncStatus = (typeof USER_SYNC_STATUSES)[number];

// `latestRunSucceeded` is null when the user has no run.
export function deriveUserSyncStatus(
  isSyncing: boolean,
  latestRunSucceeded: boolean | null,
): UserSyncStatus {
  if (isSyncing) {
    return 'syncing';
  }
  if (latestRunSucceeded === null) {
    return 'never';
  }
  return latestRunSucceeded ? 'synced' : 'error';
}

export const userSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(USER_NAME_MAX),
  // Never the full key.
  garminKeyMask: z.string(),
  syncStatus: z.enum(USER_SYNC_STATUSES),
});

export type User = z.infer<typeof userSchema>;

export const usersResponseSchema = z.object({ items: z.array(userSchema) });

export type UsersResponse = z.infer<typeof usersResponseSchema>;

export const createUserBodySchema = z.object({
  name: userNameSchema,
  garminKey: garminKeySchema,
});

export type CreateUserBody = z.infer<typeof createUserBodySchema>;

// At least one field, so an empty body is a mistake and not a no-op.
export const updateUserBodySchema = z
  .object({ name: userNameSchema, garminKey: garminKeySchema })
  .partial()
  .refine((body) => body.name !== undefined || body.garminKey !== undefined, {
    message: 'Send a name or a Garmin key',
  });

export type UpdateUserBody = z.infer<typeof updateUserBodySchema>;

// Exactly one of the two: a typed key that is not saved, or the id of a user whose saved key is tested.
export const testKeyBodySchema = z.union([
  z.strictObject({ garminKey: garminKeySchema }),
  z.strictObject({ userId: z.uuid() }),
]);

export type TestKeyBody = z.infer<typeof testKeyBodySchema>;

export const KEY_TEST_RESULTS = ['accepted', 'rejected', 'no-answer'] as const;

export type KeyTestResult = (typeof KEY_TEST_RESULTS)[number];

export const testKeyResponseSchema = z.object({ result: z.enum(KEY_TEST_RESULTS) });

export type TestKeyResponse = z.infer<typeof testKeyResponseSchema>;
