import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import { describeError, rejectionOf } from '../../test/helpers.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from './client.ts';
import { activity, activitySet, exercise } from './schema.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

async function seedActivity(): Promise<string> {
  const userId = await insertUser(db);
  const [row] = await db
    .insert(activity)
    .values({ ...activityRow(), userId })
    .returning({ id: activity.id });
  if (!row) {
    throw new Error('Seed failed');
  }
  return row.id;
}

describe('non-negative checks (real Postgres)', () => {
  it('rejects a negative workout version', async () => {
    const id = await seedActivity();
    const error = await rejectionOf(
      db.update(activity).set({ workoutVersion: -1 }).where(eq(activity.id, id)),
    );
    expect(describeError(error)).toContain('activity_workout_version_non_negative');
  });

  it('rejects a negative set position', async () => {
    const activityId = await seedActivity();
    const [row] = await db
      .insert(exercise)
      .values({ name: 'Squat', nameKey: 'squat' })
      .returning({ id: exercise.id });
    const error = await rejectionOf(
      db.insert(activitySet).values({ activityId, exerciseId: row?.id ?? '', position: -1 }),
    );
    expect(describeError(error)).toContain('activity_set_position_non_negative');
  });
});

describe('exercise and heart rate checks (real Postgres)', () => {
  it('rejects a blank exercise name', async () => {
    const error = await rejectionOf(db.insert(exercise).values({ name: '  ', nameKey: 'x' }));
    expect(describeError(error)).toContain('exercise_name_not_empty');
  });

  it('rejects an empty exercise name key', async () => {
    const error = await rejectionOf(db.insert(exercise).values({ name: 'Squat', nameKey: '' }));
    expect(describeError(error)).toContain('exercise_name_key_not_empty');
  });

  it('rejects a heart rate of zero', async () => {
    const id = await seedActivity();
    const average = await rejectionOf(
      db.update(activity).set({ avgHr: 0 }).where(eq(activity.id, id)),
    );
    expect(describeError(average)).toContain('activity_hr_positive');
    const maximum = await rejectionOf(
      db.update(activity).set({ maxHr: 0 }).where(eq(activity.id, id)),
    );
    expect(describeError(maximum)).toContain('activity_hr_positive');
  });

  it('accepts a missing heart rate', async () => {
    const id = await seedActivity();
    await db.update(activity).set({ avgHr: null, maxHr: null }).where(eq(activity.id, id));
    const [row] = await db.select({ avgHr: activity.avgHr }).from(activity);
    expect(row?.avgHr).toBeNull();
  });
});
