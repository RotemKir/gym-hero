import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySet, exercise } from '../db/schema.ts';
import { upsertActivities } from './activity-repository.ts';
import { createWorkoutStore } from './workout-store.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

async function seedActivity(): Promise<string> {
  const values = activityRow();
  await upsertActivities(db, [values]);
  const [row] = await db
    .select({ id: activity.id })
    .from(activity)
    .where(eq(activity.garminId, values.garminId));
  if (!row) {
    throw new Error('Seed failed');
  }
  return row.id;
}

describe('workout store readSnapshot (real Postgres)', () => {
  it('answers null for an unknown activity', async () => {
    const snapshot = await createWorkoutStore(db).readSnapshot(crypto.randomUUID());
    expect(snapshot).toBeNull();
  });

  it('answers the version with the items, also when there are none', async () => {
    const activityId = await seedActivity();
    expect(await createWorkoutStore(db).readSnapshot(activityId)).toEqual({
      version: 0,
      items: [],
    });

    const [row] = await db
      .insert(exercise)
      .values({ name: 'Squat', nameKey: 'squat' })
      .returning({ id: exercise.id });
    await db
      .insert(activitySet)
      .values({ activityId, exerciseId: row?.id ?? '', position: 0, repetitions: 10 });
    const snapshot = await createWorkoutStore(db).readSnapshot(activityId);
    expect(snapshot?.items).toHaveLength(1);
  });

  it('reads both in one repeatable read, read only transaction', async () => {
    const activityId = await seedActivity();
    const spy = vi.spyOn(db, 'transaction');
    await createWorkoutStore(db).readSnapshot(activityId);
    expect(spy).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'repeatable read',
      accessMode: 'read only',
    });
    spy.mockRestore();
  });
});
