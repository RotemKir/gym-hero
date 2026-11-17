import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import { describeError, rejectionOf } from '../../test/helpers.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from './client.ts';
import { activity, activitySet, activitySuperset, exercise } from './schema.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

async function seed() {
  const userId = await insertUser(db);
  const [first, second] = await db
    .insert(activity)
    .values([
      { ...activityRow({ garminId: 1 }), userId },
      { ...activityRow({ garminId: 2 }), userId },
    ])
    .returning({ id: activity.id });
  const [row] = await db
    .insert(exercise)
    .values({ name: 'Squat', nameKey: 'squat' })
    .returning({ id: exercise.id });
  if (!first || !second || !row) {
    throw new Error('Seed failed');
  }
  return { activityId: first.id, otherActivityId: second.id, exerciseId: row.id };
}

describe('superset integrity (real Postgres)', () => {
  it('rejects a set that points at a superset of another activity', async () => {
    const { activityId, otherActivityId, exerciseId } = await seed();
    const [superset] = await db
      .insert(activitySuperset)
      .values({ activityId })
      .returning({ id: activitySuperset.id });

    const error = await rejectionOf(
      db.insert(activitySet).values({
        activityId: otherActivityId,
        exerciseId,
        position: 0,
        supersetId: superset?.id ?? null,
      }),
    );

    expect(describeError(error)).toContain('activity_set_superset_activity_fk');
  });

  it('keeps the activity of a set when its superset is deleted', async () => {
    const { activityId, exerciseId } = await seed();
    const [superset] = await db
      .insert(activitySuperset)
      .values({ activityId })
      .returning({ id: activitySuperset.id });
    await db
      .insert(activitySet)
      .values({ activityId, exerciseId, position: 0, supersetId: superset?.id ?? null });

    await db.delete(activitySuperset).where(eq(activitySuperset.activityId, activityId));

    const sets = await db.select().from(activitySet);
    expect(sets).toHaveLength(1);
    expect(sets[0]).toMatchObject({ activityId, supersetId: null });
  });
});
