import { describe, expect, it } from 'vitest';
import type { ExerciseRow } from '../db/schema.ts';
import { createExerciseService } from './exercise-service.ts';
import type { ExerciseStore, ExerciseWithCountRow } from './exercise-store.ts';

const SQUAT = '00000000-0000-4000-8000-0000000000aa';
const PRESS = '00000000-0000-4000-8000-0000000000bb';
const UNKNOWN = '00000000-0000-4000-8000-0000000000dd';

function exerciseRow(id: string, name: string, setCount = 0): ExerciseWithCountRow {
  return {
    id,
    name,
    nameKey: name.toLowerCase(),
    createdAt: new Date('2026-11-01T10:00:00Z'),
    setCount,
  };
}

interface FakeStore extends ExerciseStore {
  rows: ExerciseWithCountRow[];
}

// A store in memory. The key is unique, like the real constraint.
function fakeStore(
  rows = [exerciseRow(SQUAT, 'Squat', 3), exerciseRow(PRESS, 'Bench press')],
): FakeStore {
  const store: FakeStore = {
    rows,
    list: async () => store.rows,
    find: async (id) => store.rows.find((row) => row.id === id) ?? null,
    findByKey: async (nameKey) => store.rows.find((row) => row.nameKey === nameKey) ?? null,
    create: async (name, nameKey) => {
      if (store.rows.some((row) => row.nameKey === nameKey)) {
        return null;
      }
      const row = { ...exerciseRow('00000000-0000-4000-8000-0000000000cc', name), nameKey };
      store.rows.push(row);
      return row;
    },
    rename: async (id, name, nameKey): Promise<ExerciseRow | 'name_taken' | null> => {
      const row = store.rows.find((candidate) => candidate.id === id);
      if (!row) {
        return null;
      }
      Object.assign(row, { name, nameKey });
      return row;
    },
    remove: async (id) => {
      store.rows = store.rows.filter((row) => row.id !== id);
      return 'removed';
    },
  };
  return store;
}

// A request that wins the race between the check of the service and its write.
function losingTheRace(store: FakeStore, outcome: Partial<ExerciseStore>): FakeStore {
  return { ...store, ...outcome };
}

describe('exercise service', () => {
  it('lists the exercises with the number of sets that use each', async () => {
    const list = await createExerciseService(fakeStore()).list();
    expect(list.map((item) => [item.name, item.setCount])).toEqual([
      ['Squat', 3],
      ['Bench press', 0],
    ]);
  });

  it('answers null for an unknown exercise', async () => {
    expect(await createExerciseService(fakeStore()).find(UNKNOWN)).toBeNull();
  });

  describe('create', () => {
    it('tidies the name before saving it', async () => {
      const result = await createExerciseService(fakeStore()).create('  Deadlift   bar ');
      expect(result).toMatchObject({ ok: true, value: { name: 'Deadlift bar' } });
    });

    it('fails when the name matches one in another case', async () => {
      const result = await createExerciseService(fakeStore()).create('SQUAT');
      expect(result).toEqual({ ok: false, failure: 'exercise_name_taken' });
    });
  });

  describe('rename', () => {
    it('fails for an unknown exercise', async () => {
      const result = await createExerciseService(fakeStore()).rename(UNKNOWN, 'Row');
      expect(result).toEqual({ ok: false, failure: 'exercise_not_found' });
    });

    it('fails when another exercise has the name', async () => {
      const result = await createExerciseService(fakeStore()).rename(PRESS, 'squat');
      expect(result).toEqual({ ok: false, failure: 'exercise_name_taken' });
    });

    it('fails when another request takes the name before the update', async () => {
      const store = losingTheRace(fakeStore(), { rename: async () => 'name_taken' });
      const result = await createExerciseService(store).rename(SQUAT, 'Row');
      expect(result).toEqual({ ok: false, failure: 'exercise_name_taken' });
    });

    it('lets an exercise change only the case of its own name', async () => {
      const result = await createExerciseService(fakeStore()).rename(SQUAT, 'SQUAT');
      expect(result).toMatchObject({ ok: true, value: { id: SQUAT, name: 'SQUAT', setCount: 3 } });
    });
  });

  describe('remove', () => {
    it('fails for an unknown exercise', async () => {
      const result = await createExerciseService(fakeStore()).remove(UNKNOWN);
      expect(result).toEqual({ ok: false, failure: 'exercise_not_found' });
    });

    it('refuses an exercise that sets use and keeps it', async () => {
      const store = fakeStore();
      const result = await createExerciseService(store).remove(SQUAT);
      expect(result).toEqual({ ok: false, failure: 'exercise_in_use' });
      expect(store.rows).toHaveLength(2);
    });

    it('refuses when a set takes the exercise before the delete', async () => {
      const store = losingTheRace(fakeStore(), { remove: async () => 'in_use' });
      const result = await createExerciseService(store).remove(PRESS);
      expect(result).toEqual({ ok: false, failure: 'exercise_in_use' });
    });

    it('removes an exercise that no set uses', async () => {
      const store = fakeStore();
      const result = await createExerciseService(store).remove(PRESS);
      expect(result).toEqual({ ok: true, value: null });
      expect(store.rows.map((row) => row.id)).toEqual([SQUAT]);
    });
  });
});
