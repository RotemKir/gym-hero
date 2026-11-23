import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import type { SupersetItem, WorkoutBody, WorkoutItem, WorkoutSetBody } from '@gym-hero/shared';
import type { Queryable } from '../db/client.ts';
import { activity, activitySet, activitySuperset, exercise } from '../db/schema.ts';

// The sets in their order, each with the values of its superset. A superset shows at the place of
// its first set, and its sets are next to each other by the rule of the save.
export async function readWorkoutItems(db: Queryable, activityId: string): Promise<WorkoutItem[]> {
  const rows = await db
    .select({
      id: activitySet.id,
      exerciseId: activitySet.exerciseId,
      exerciseName: exercise.name,
      repetitions: activitySet.repetitions,
      durationSeconds: activitySet.durationSeconds,
      rounds: activitySet.rounds,
      weightKg: activitySet.weightKg,
      weightCount: activitySet.weightCount,
      supersetId: activitySet.supersetId,
      supersetRounds: activitySuperset.rounds,
      supersetDurationSeconds: activitySuperset.durationSeconds,
    })
    .from(activitySet)
    .innerJoin(exercise, eq(exercise.id, activitySet.exerciseId))
    .leftJoin(activitySuperset, eq(activitySuperset.id, activitySet.supersetId))
    .where(eq(activitySet.activityId, activityId))
    .orderBy(asc(activitySet.position));

  const items: WorkoutItem[] = [];
  const supersets = new Map<string, SupersetItem>();
  for (const { supersetId, supersetRounds, supersetDurationSeconds, ...set } of rows) {
    if (supersetId === null) {
      items.push({ type: 'set', set });
      continue;
    }
    const existing = supersets.get(supersetId);
    if (existing) {
      existing.sets.push(set);
      continue;
    }
    const created: SupersetItem = {
      type: 'superset',
      id: supersetId,
      rounds: supersetRounds,
      durationSeconds: supersetDurationSeconds,
      sets: [set],
    };
    supersets.set(supersetId, created);
    items.push(created);
  }
  return items;
}

// The version of the workout, or null when the user has no such activity.
export async function readWorkoutVersion(
  db: Queryable,
  userId: string,
  activityId: string,
): Promise<number | null> {
  const [row] = await db
    .select({ version: activity.workoutVersion })
    .from(activity)
    .where(and(eq(activity.userId, userId), eq(activity.id, activityId)));
  return row?.version ?? null;
}

// Adds one to the version when the stored one is the expected one. Returns the new version, or null
// when no activity matched. The row stays locked until the transaction ends, so saves queue up.
export async function bumpWorkoutVersion(
  db: Queryable,
  userId: string,
  activityId: string,
  expected: number,
): Promise<number | null> {
  const [row] = await db
    .update(activity)
    .set({ workoutVersion: sql`${activity.workoutVersion} + 1` })
    .where(
      and(
        eq(activity.userId, userId),
        eq(activity.id, activityId),
        eq(activity.workoutVersion, expected),
      ),
    )
    .returning({ version: activity.workoutVersion });
  return row?.version ?? null;
}

// How many of these exercises exist.
export async function countExercises(db: Queryable, exerciseIds: string[]): Promise<number> {
  if (exerciseIds.length === 0) {
    return 0;
  }
  const rows = await db
    .select({ id: exercise.id })
    .from(exercise)
    .where(inArray(exercise.id, exerciseIds));
  return rows.length;
}

// Whether any of these ids is a set or a superset of another activity.
export async function isIdOfOtherActivity(
  db: Queryable,
  activityId: string,
  setIds: string[],
  supersetIds: string[],
): Promise<boolean> {
  if (setIds.length > 0) {
    const rows = await db
      .select({ id: activitySet.id })
      .from(activitySet)
      .where(and(inArray(activitySet.id, setIds), ne(activitySet.activityId, activityId)))
      .limit(1);
    if (rows.length > 0) {
      return true;
    }
  }
  if (supersetIds.length === 0) {
    return false;
  }
  const rows = await db
    .select({ id: activitySuperset.id })
    .from(activitySuperset)
    .where(
      and(inArray(activitySuperset.id, supersetIds), ne(activitySuperset.activityId, activityId)),
    )
    .limit(1);
  return rows.length > 0;
}

// The sets go first, because they point at the supersets.
export async function deleteWorkoutRows(db: Queryable, activityId: string): Promise<void> {
  await db.delete(activitySet).where(eq(activitySet.activityId, activityId));
  await db.delete(activitySuperset).where(eq(activitySuperset.activityId, activityId));
}

// Inserts the supersets, then the sets with positions 0 to n-1 in the order of the items.
export async function insertWorkoutRows(
  db: Queryable,
  activityId: string,
  items: WorkoutBody['items'],
): Promise<void> {
  const supersets = items.flatMap((item) =>
    item.type === 'superset'
      ? [{ id: item.id, activityId, rounds: item.rounds, durationSeconds: item.durationSeconds }]
      : [],
  );
  if (supersets.length > 0) {
    await db.insert(activitySuperset).values(supersets);
  }
  const flat = items.flatMap((item): { set: WorkoutSetBody; supersetId: string | null }[] =>
    item.type === 'set'
      ? [{ set: item.set, supersetId: null }]
      : item.sets.map((set) => ({ set, supersetId: item.id })),
  );
  const sets = flat.map(({ set, supersetId }, position) => ({
    ...set,
    activityId,
    supersetId,
    position,
  }));
  if (sets.length > 0) {
    await db.insert(activitySet).values(sets);
  }
}
