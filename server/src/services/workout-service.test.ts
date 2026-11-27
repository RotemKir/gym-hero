import type { WorkoutBody, WorkoutItem } from '@gym-hero/shared';
import { describe, expect, it } from 'vitest';
import { createWorkoutService } from './workout-service.ts';
import type { WorkoutStore, WorkoutTransaction } from './workout-store.ts';

const ACTIVITY = '00000000-0000-4000-8000-000000000001';
const USER = '00000000-0000-4000-8000-0000000000aa';
const EXERCISE = '00000000-0000-4000-8000-0000000000e1';
const SET_A = '00000000-0000-4000-8000-0000000000a1';
const SET_B = '00000000-0000-4000-8000-0000000000a2';
const SET_C = '00000000-0000-4000-8000-0000000000a3';
const SUPERSET = '00000000-0000-4000-8000-0000000000b1';

const setBody = (id: string) => ({
  id,
  exerciseId: EXERCISE,
  repetitions: 10,
  durationSeconds: null,
  rounds: null,
  weightKg: null,
  weightCount: null,
});

const plainSet = (id: string): WorkoutBody['items'][number] => ({
  type: 'set',
  set: setBody(id),
});

const storedSet = (id: string): WorkoutItem => ({
  type: 'set',
  set: { ...setBody(id), exerciseName: 'Squat' },
});

interface Fake {
  store: WorkoutStore;
  calls: string[];
  rolledBack: () => boolean;
}

interface FakeOptions {
  // What the version bump answers. Null means the expected version did not match.
  bumped?: number | null;
  activityType?: string | null;
  exercisesFound?: number;
  idOfOther?: boolean;
}

function fake(options: FakeOptions = {}): Fake {
  const { bumped = 4, activityType = 'strength_training', idOfOther = false } = options;
  const calls: string[] = [];
  let rolledBack = false;
  const tx: WorkoutTransaction = {
    bumpVersion: async () => {
      calls.push('bump');
      return bumped;
    },
    findActivityType: async () => activityType,
    countExercises: async (ids) => options.exercisesFound ?? ids.length,
    deleteRows: async () => {
      calls.push('delete');
    },
    isIdOfOtherActivity: async () => idOfOther,
    insertRows: async () => {
      calls.push('insert');
    },
    readItems: async () => [storedSet(SET_A)],
  };
  const store: WorkoutStore = {
    readSnapshot: async () =>
      bumped === null ? null : { version: bumped, items: [storedSet(SET_A)] },
    transaction: async (_userId, work) => {
      try {
        return await work(tx);
      } catch (error) {
        rolledBack = true;
        throw error;
      }
    },
  };
  return { store, calls, rolledBack: () => rolledBack };
}

const save = (f: Fake, body: WorkoutBody = { items: [plainSet(SET_A)] }) =>
  createWorkoutService(f.store).save(USER, ACTIVITY, 3, body);

describe('workout service get', () => {
  it('answers null for an unknown activity', async () => {
    const { store } = fake({ bumped: null });
    expect(await createWorkoutService(store).get(USER, ACTIVITY)).toBeNull();
  });

  it('answers the items with the version', async () => {
    const { store } = fake();
    expect(await createWorkoutService(store).get(USER, ACTIVITY)).toEqual({
      version: 4,
      workout: { activityId: ACTIVITY, items: [storedSet(SET_A)] },
    });
  });
});

describe('workout service save', () => {
  it('replaces the rows and answers what is read back', async () => {
    const f = fake();
    expect(await save(f)).toEqual({
      ok: true,
      version: 4,
      workout: { activityId: ACTIVITY, items: [storedSet(SET_A)] },
    });
    expect(f.calls).toEqual(['bump', 'delete', 'insert']);
  });

  it('reports an unknown activity before a version mismatch', async () => {
    const f = fake({ bumped: null, activityType: null });
    expect(await save(f)).toEqual({ ok: false, failure: 'activity_not_found' });
  });

  it('refuses a stale version', async () => {
    const f = fake({ bumped: null });
    expect(await save(f)).toEqual({ ok: false, failure: 'version_mismatch' });
    expect(f.calls).toEqual(['bump']);
  });

  it('refuses an activity that is not strength training', async () => {
    expect(await save(fake({ activityType: 'running' }))).toEqual({
      ok: false,
      failure: 'not_strength',
    });
  });

  it('refuses a broken rule with the code of the validator', async () => {
    const body: WorkoutBody = {
      items: [{ type: 'superset', id: SUPERSET, rounds: null, durationSeconds: null, sets: [] }],
    };
    expect(await save(fake(), body)).toEqual({ ok: false, failure: 'superset_too_small' });
  });

  it('refuses an exercise that does not exist', async () => {
    const f = fake({ exercisesFound: 0 });
    expect(await save(f)).toEqual({ ok: false, failure: 'exercise_not_found' });
    expect(f.calls).toEqual(['bump']);
  });

  it('refuses an id that belongs to another activity', async () => {
    const f = fake({ idOfOther: true });
    const body: WorkoutBody = {
      items: [
        plainSet(SET_A),
        {
          type: 'superset',
          id: SUPERSET,
          rounds: 3,
          durationSeconds: null,
          sets: [setBody(SET_B), setBody(SET_C)],
        },
      ],
    };
    expect(await save(f, body)).toEqual({ ok: false, failure: 'id_in_other_activity' });
    expect(f.calls).toEqual(['bump', 'delete']);
  });

  it('rolls the transaction back on a refusal', async () => {
    const f = fake({ activityType: 'running' });
    await save(f);
    expect(f.rolledBack()).toBe(true);
  });

  it('passes an unexpected error on', async () => {
    const failing: WorkoutStore = {
      ...fake().store,
      transaction: async () => {
        throw new Error('connection lost');
      },
    };
    await expect(
      createWorkoutService(failing).save(USER, ACTIVITY, 3, { items: [] }),
    ).rejects.toThrow('connection lost');
  });
});
