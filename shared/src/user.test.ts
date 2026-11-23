import { describe, expect, it } from 'vitest';
import {
  createUserBodySchema,
  deriveUserSyncStatus,
  maskGarminKey,
  normalizeUserName,
  testKeyBodySchema,
  updateUserBodySchema,
  userNameKey,
} from './user.ts';

const ID = '3f0c1f0e-6a4e-4a53-9a43-6b0f0c1d2e3f';

describe('normalizeUserName and userNameKey', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normalizeUserName('  Ann \t  Lee ')).toBe('Ann Lee');
  });

  it('ignores case and spacing in the key', () => {
    expect(userNameKey(' ANN   Lee')).toBe('ann lee');
  });
});

describe('maskGarminKey', () => {
  it('shows the first 14 characters and 12 bullets', () => {
    expect(maskGarminKey('abcd-1234-secret-key-0123456789')).toBe('abcd-1234-secr••••••••••••');
  });

  it('always ends in 12 bullets, so they hide the length', () => {
    expect(maskGarminKey('abcdefghijklmnopqrstuvwxyz0123456789').endsWith('•'.repeat(12))).toBe(
      true,
    );
    expect(maskGarminKey('abcdefghijklmnopqrstuvwxyz0123456789').length).toBe(26);
  });

  it('shows at most half of a short key', () => {
    expect(maskGarminKey('abcdefgh')).toBe(`abcd${'•'.repeat(12)}`);
  });
});

describe('createUserBodySchema', () => {
  it('returns the normalised name and a trimmed key', () => {
    expect(createUserBodySchema.parse({ name: '  Ann  Lee ', garminKey: ' key-123 ' })).toEqual({
      name: 'Ann Lee',
      garminKey: 'key-123',
    });
  });

  it('rejects an empty or blank name and key', () => {
    expect(createUserBodySchema.safeParse({ name: '  ', garminKey: 'k' }).success).toBe(false);
    expect(createUserBodySchema.safeParse({ name: 'Ann', garminKey: '   ' }).success).toBe(false);
    expect(createUserBodySchema.safeParse({ name: 'Ann' }).success).toBe(false);
  });

  it('accepts 60 characters and rejects 61', () => {
    expect(createUserBodySchema.safeParse({ name: 'a'.repeat(60), garminKey: 'k' }).success).toBe(
      true,
    );
    expect(createUserBodySchema.safeParse({ name: 'a'.repeat(61), garminKey: 'k' }).success).toBe(
      false,
    );
  });
});

describe('updateUserBodySchema', () => {
  it('accepts one field or both', () => {
    expect(updateUserBodySchema.parse({ name: ' Bo ' })).toEqual({ name: 'Bo' });
    expect(updateUserBodySchema.parse({ garminKey: 'k2' })).toEqual({ garminKey: 'k2' });
    expect(updateUserBodySchema.safeParse({ name: 'Bo', garminKey: 'k2' }).success).toBe(true);
  });

  it('rejects an empty body and an invalid field', () => {
    expect(updateUserBodySchema.safeParse({}).success).toBe(false);
    expect(updateUserBodySchema.safeParse({ name: '' }).success).toBe(false);
  });
});

describe('testKeyBodySchema', () => {
  it('accepts a typed key or a user id', () => {
    expect(testKeyBodySchema.parse({ garminKey: ' k ' })).toEqual({ garminKey: 'k' });
    expect(testKeyBodySchema.parse({ userId: ID })).toEqual({ userId: ID });
  });

  it('rejects both, neither and a bad id', () => {
    expect(testKeyBodySchema.safeParse({ garminKey: 'k', userId: ID }).success).toBe(false);
    expect(testKeyBodySchema.safeParse({}).success).toBe(false);
    expect(testKeyBodySchema.safeParse({ userId: 'nope' }).success).toBe(false);
  });
});

describe('deriveUserSyncStatus', () => {
  it('is syncing while the user syncs, whatever the last run was', () => {
    expect(deriveUserSyncStatus(true, false)).toBe('syncing');
    expect(deriveUserSyncStatus(true, null)).toBe('syncing');
  });

  it('follows the latest run when the user is not syncing', () => {
    expect(deriveUserSyncStatus(false, false)).toBe('error');
    expect(deriveUserSyncStatus(false, true)).toBe('synced');
  });

  it('is never for a user with no run', () => {
    expect(deriveUserSyncStatus(false, null)).toBe('never');
  });
});
