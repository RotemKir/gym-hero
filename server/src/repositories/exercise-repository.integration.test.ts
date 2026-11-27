import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { activityRow } from '../../test/activity-fixtures.ts';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { insertUser } from '../../test/user-fixtures.ts';
import { createDatabase } from '../db/client.ts';
import { activity, activitySet } from '../db/schema.ts';
import { createExercise, deleteExercise, renameExercise } from './exercise-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

async function insertSetOf(exerciseId: string): Promise<void> {
  const userId = await insertUser(db);
  const [row] = await db
    .insert(activity)
    .values({ ...activityRow(), userId })
    .returning({ id: activity.id });
  if (!row) {
    throw new Error('Inserting an activity returned no row');
  }
  await db.insert(activitySet).values({ activityId: row.id, exerciseId, position: 0 });
}

describe('exercise repository (real Postgres)', () => {
  describe('renameExercise', () => {
    it('renames an exercise', async () => {
      const squat = await createExercise(db, 'Squat', 'squat');
      const renamed = await renameExercise(db, squat?.id ?? '', 'Back squat', 'back squat');
      expect(renamed).toMatchObject({ name: 'Back squat', nameKey: 'back squat' });
    });

    it('answers null for an unknown exercise', async () => {
      const renamed = await renameExercise(
        db,
        '0b1c3d1e-6a7e-4f6a-9d0a-5a1d5b6f7c80',
        'Row',
        'row',
      );
      expect(renamed).toBeNull();
    });

    it('answers name_taken when another exercise took the key in the meantime', async () => {
      const squat = await createExercise(db, 'Squat', 'squat');
      await createExercise(db, 'Row', 'row');
      expect(await renameExercise(db, squat?.id ?? '', 'Row', 'row')).toBe('name_taken');
    });
  });

  describe('deleteExercise', () => {
    it('removes an exercise that no set uses', async () => {
      const squat = await createExercise(db, 'Squat', 'squat');
      expect(await deleteExercise(db, squat?.id ?? '')).toBe('removed');
    });

    it('answers in_use when a set took the exercise in the meantime', async () => {
      const squat = await createExercise(db, 'Squat', 'squat');
      await insertSetOf(squat?.id ?? '');
      expect(await deleteExercise(db, squat?.id ?? '')).toBe('in_use');
    });
  });
});
