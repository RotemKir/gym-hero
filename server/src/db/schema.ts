import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const activity = pgTable(
  'activity',
  {
    id: uuid().primaryKey().defaultRandom(),
    // Removing the user removes their activities, and the sets follow through their own cascade.
    userId: uuid('user_id')
      .notNull()
      .references(() => appUser.id, { onDelete: 'cascade' }),
    // Garmin's activityId. Unique per user, so a sync can upsert by it and two users can hold the same one.
    garminId: bigint('garmin_id', { mode: 'number' }).notNull(),
    // Garmin's activityType.typeKey, for example strength_training.
    type: text().notNull(),
    name: text().notNull(),
    startAt: timestamp('start_at', { withTimezone: true, mode: 'date' }).notNull(),
    // Garmin's local start time. The list has no IANA timezone, so it is stored without a zone.
    startLocal: timestamp('start_local', { mode: 'string' }).notNull(),
    durationS: integer('duration_s').notNull(),
    calories: integer(),
    activeCalories: integer('active_calories'),
    avgHr: integer('avg_hr'),
    maxHr: integer('max_hr'),
    hrZone1S: integer('hr_zone_1_s'),
    hrZone2S: integer('hr_zone_2_s'),
    hrZone3S: integer('hr_zone_3_s'),
    hrZone4S: integer('hr_zone_4_s'),
    hrZone5S: integer('hr_zone_5_s'),
    aerobicEffect: numeric('aerobic_effect', { precision: 2, scale: 1, mode: 'number' }),
    anaerobicEffect: numeric('anaerobic_effect', { precision: 2, scale: 1, mode: 'number' }),
    sweatLossMl: integer('sweat_loss_ml'),
    // The version of the workout, which only a workout save bumps. It is the ETag of the workout.
    workoutVersion: integer('workout_version').notNull().default(0),
    // The full Garmin list item with owner fields removed, so later columns can be backfilled.
    rawJson: jsonb('raw_json').notNull(),
  },
  (table) => [
    // The date filter of the list works on the local start. The list and the neighbours sort by
    // start_at and id, which the second index covers.
    unique('activity_user_garmin_id_unique').on(table.userId, table.garminId),
    index('activity_user_start_local_idx').on(table.userId, table.startLocal),
    index('activity_user_start_at_id_idx').on(table.userId, table.startAt.desc(), table.id.desc()),
    check('activity_raw_json_is_object', sql`jsonb_typeof(${table.rawJson}) = 'object'`),
    check('activity_duration_non_negative', sql`${table.durationS} >= 0`),
    check('activity_workout_version_non_negative', sql`${table.workoutVersion} >= 0`),
    check(
      'activity_hr_zones_non_negative',
      sql`coalesce(${table.hrZone1S}, 0) >= 0 and coalesce(${table.hrZone2S}, 0) >= 0 and coalesce(${table.hrZone3S}, 0) >= 0 and coalesce(${table.hrZone4S}, 0) >= 0 and coalesce(${table.hrZone5S}, 0) >= 0`,
    ),
    check(
      'activity_hr_positive',
      sql`coalesce(${table.avgHr}, 1) > 0 and coalesce(${table.maxHr}, 1) > 0`,
    ),
    check(
      'activity_effects_in_range',
      sql`coalesce(${table.aerobicEffect}, 0) between 0 and 5 and coalesce(${table.anaerobicEffect}, 0) between 0 and 5`,
    ),
    check(
      'activity_non_negative_amounts',
      sql`coalesce(${table.calories}, 0) >= 0 and coalesce(${table.activeCalories}, 0) >= 0 and coalesce(${table.sweatLossMl}, 0) >= 0`,
    ),
  ],
);

export const syncRun = pgTable(
  'sync_run',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => appUser.id, { onDelete: 'cascade' }),
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true, mode: 'date' }).notNull(),
    isSuccess: boolean('is_success').notNull(),
    // A short message without secrets. Only set when the run failed.
    error: text(),
    newCount: integer('new_count').notNull().default(0),
    updatedCount: integer('updated_count').notNull().default(0),
  },
  (table) => [
    index('sync_run_user_started_at_idx').on(table.userId, table.startedAt.desc()),
    check('sync_run_finished_after_started', sql`${table.finishedAt} >= ${table.startedAt}`),
    check(
      'sync_run_counts_non_negative',
      sql`${table.newCount} >= 0 and ${table.updatedCount} >= 0`,
    ),
    check(
      'sync_run_error_matches_result',
      sql`(${table.isSuccess} and ${table.error} is null) or (not ${table.isSuccess} and ${table.error} is not null)`,
    ),
  ],
);

export type ActivityRow = typeof activity.$inferSelect;
export type NewActivityRow = typeof activity.$inferInsert;
// What Garmin gives. The sync adds the user.
export type GarminActivityRow = Omit<NewActivityRow, 'userId'>;
export type SyncRunRow = typeof syncRun.$inferSelect;
export type NewSyncRunRow = typeof syncRun.$inferInsert;

export const exercise = pgTable(
  'exercise',
  {
    id: uuid().primaryKey().defaultRandom(),
    // The display name after trimming and collapsing spaces.
    name: text().notNull(),
    // The lower-cased name. Unique, so two names never differ only by case.
    nameKey: text('name_key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    check('exercise_name_not_empty', sql`length(trim(${table.name})) > 0`),
    check('exercise_name_key_not_empty', sql`length(${table.nameKey}) > 0`),
  ],
);

// A group of sets done back to back. Deleting the row returns its sets to plain sets.
export const activitySuperset = pgTable(
  'activity_superset',
  {
    id: uuid().primaryKey().defaultRandom(),
    activityId: uuid('activity_id')
      .notNull()
      .references(() => activity.id, { onDelete: 'cascade' }),
    // Both are null when empty and may be set together. The time is for the whole block.
    rounds: smallint(),
    durationSeconds: smallint('duration_seconds'),
  },
  (table) => [
    // Lets a set reference the superset together with its activity.
    unique('activity_superset_id_activity_unique').on(table.id, table.activityId),
    // Serves the delete on every workout save and the cascade from the activity.
    index('activity_superset_activity_id_idx').on(table.activityId),
    check('activity_superset_rounds_in_range', sql`${table.rounds} between 1 and 20`),
    check('activity_superset_duration_in_range', sql`${table.durationSeconds} between 1 and 600`),
  ],
);

// Named activity_set because `set` is a reserved word in SQL.
export const activitySet = pgTable(
  'activity_set',
  {
    id: uuid().primaryKey().defaultRandom(),
    activityId: uuid('activity_id')
      .notNull()
      .references(() => activity.id, { onDelete: 'cascade' }),
    exerciseId: uuid('exercise_id')
      .notNull()
      .references(() => exercise.id, { onDelete: 'restrict' }),
    // The amount per round: repetitions or time, never both.
    repetitions: smallint(),
    durationSeconds: smallint('duration_seconds'),
    // Null when empty. The database has no default, because the default of 3 is UI logic.
    rounds: smallint(),
    // The kg of one weight. The count says whether there are one or two. Both are null or both set.
    weightKg: numeric('weight_kg', { precision: 4, scale: 1, mode: 'number' }),
    weightCount: smallint('weight_count').$type<1 | 2>(),
    // The display order of the workout from 0. A superset shows at the place of its first set.
    position: smallint().notNull(),
    supersetId: uuid('superset_id'),
  },
  (table) => [
    // The composite key forces a set and its superset into the same activity. Drizzle cannot write
    // the column list of ON DELETE SET NULL (superset_id), so the migration has it by hand.
    // It keeps activity_id, which is not null.
    foreignKey({
      name: 'activity_set_superset_activity_fk',
      columns: [table.supersetId, table.activityId],
      foreignColumns: [activitySuperset.id, activitySuperset.activityId],
    }).onDelete('set null'),
    unique('activity_set_activity_position_unique').on(table.activityId, table.position),
    index('activity_set_exercise_id_idx').on(table.exerciseId),
    index('activity_set_superset_id_idx').on(table.supersetId),
    check('activity_set_position_non_negative', sql`${table.position} >= 0`),
    check('activity_set_repetitions_in_range', sql`${table.repetitions} between 1 and 100`),
    check('activity_set_duration_in_range', sql`${table.durationSeconds} between 1 and 600`),
    check('activity_set_rounds_in_range', sql`${table.rounds} between 1 and 20`),
    check(
      'activity_set_weight_in_range',
      sql`${table.weightKg} between 3 and 100 and ${table.weightKg} * 2 = round(${table.weightKg} * 2)`,
    ),
    check('activity_set_weight_count_in_range', sql`${table.weightCount} between 1 and 2`),
    check(
      'activity_set_weight_with_count',
      sql`(${table.weightKg} is null) = (${table.weightCount} is null)`,
    ),
    check(
      'activity_set_reps_or_duration',
      sql`${table.repetitions} is null or ${table.durationSeconds} is null`,
    ),
  ],
);

export type ExerciseRow = typeof exercise.$inferSelect;
export type ActivitySetRow = typeof activitySet.$inferSelect;

// A profile, not a login. Activities and sync runs belong to it.
export const appUser = pgTable(
  'app_user',
  {
    id: uuid().primaryKey().defaultRandom(),
    // The display name after trimming and collapsing spaces.
    name: text().notNull(),
    // The full Garmin key. The API only ever returns a mask of it.
    garminKey: text('garmin_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    // Two names never differ only by case.
    uniqueIndex('app_user_name_lower_unique').on(sql`lower(${table.name})`),
    check('app_user_name_not_empty', sql`length(trim(${table.name})) > 0`),
    check('app_user_garmin_key_not_empty', sql`length(trim(${table.garminKey})) > 0`),
  ],
);

export type AppUserRow = typeof appUser.$inferSelect;
