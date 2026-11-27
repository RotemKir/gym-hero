import { activeCalories } from '@gym-hero/shared';
import { z } from 'zod';
import type { GarminActivityRow } from '../db/schema.ts';
import { GarminError } from './garmin-error.ts';

// Garmin writes the local start as "2026-10-01 08:30:00". Postgres rejects anything else, and a bad
// value would otherwise fail the whole page upsert with no hint about the activity.
// The wall-clock time is read as UTC only to check it, so a day or hour that does not exist is caught.
const localStartSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?$/)
  .refine((value) => {
    const iso = value.replace(' ', 'T');
    const date = new Date(`${iso}Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso.slice(0, 10);
  });

// What an activity must have for us to store it. A missing or malformed value here fails the sync.
// Loose, so the optional metrics stay readable on the parsed object.
const requiredFieldsSchema = z.looseObject({
  activityId: z.number().int().positive(),
  activityName: z.string(),
  activityType: z.object({ typeKey: z.string().min(1) }),
  startTimeGMT: z.string(),
  startTimeLocal: localStartSchema,
  duration: z.number().finite().min(0),
});

// Optional metrics never fail a sync: a value that is missing, not a number or out of range becomes null.
function metric(value: unknown, { min, max }: { min: number; max?: number }): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min) {
    return null;
  }
  if (max !== undefined && value > max) {
    return null;
  }
  return value;
}

function wholeNumber(value: unknown, range: { min: number; max?: number }): number | null {
  const checked = metric(value, range);
  return checked === null ? null : Math.round(checked);
}

function effect(value: unknown): number | null {
  const checked = metric(value, { min: 0, max: 5 });
  // The column holds one decimal.
  return checked === null ? null : Math.round(checked * 10) / 10;
}

// Garmin writes "2026-10-29 17:00:59" in GMT.
function parseGmt(value: string, activityId: number): Date {
  const date = new Date(`${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) {
    throw new GarminError(
      'unexpected_response',
      `Garmin sent activity ${activityId} with a start time that is not a date`,
    );
  }
  return date;
}

// Owner fields hold personal data such as the name and profile images, and are never stored.
function withoutOwnerFields(item: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(item).filter(([key]) => !key.startsWith('owner')));
}

export function mapGarminActivity(item: unknown): GarminActivityRow {
  const parsed = requiredFieldsSchema.safeParse(item);
  if (!parsed.success) {
    const withId = z.object({ activityId: z.number() }).safeParse(item);
    const label = withId.success ? ` ${withId.data.activityId}` : '';
    // Only the field names are reported, never the values.
    const fields = [
      ...new Set(parsed.error.issues.map((issue) => issue.path.join('.') || 'activity')),
    ];
    throw new GarminError(
      'unexpected_response',
      `Garmin sent activity${label} in an unexpected format (check: ${fields.join(', ')})`,
    );
  }
  const raw = parsed.data;
  const { activityId, activityName, activityType, startTimeGMT, startTimeLocal, duration } = raw;
  const calories = wholeNumber(raw.calories, { min: 0 });
  const nonNegative = { min: 0 };

  return {
    garminId: activityId,
    type: activityType.typeKey,
    name: activityName,
    startAt: parseGmt(startTimeGMT, activityId),
    startLocal: startTimeLocal,
    durationS: Math.round(duration),
    calories,
    activeCalories: activeCalories(calories, wholeNumber(raw.bmrCalories, nonNegative)),
    avgHr: wholeNumber(raw.averageHR, { min: 1 }),
    maxHr: wholeNumber(raw.maxHR, { min: 1 }),
    hrZone1S: wholeNumber(raw.hrTimeInZone_1, nonNegative),
    hrZone2S: wholeNumber(raw.hrTimeInZone_2, nonNegative),
    hrZone3S: wholeNumber(raw.hrTimeInZone_3, nonNegative),
    hrZone4S: wholeNumber(raw.hrTimeInZone_4, nonNegative),
    hrZone5S: wholeNumber(raw.hrTimeInZone_5, nonNegative),
    aerobicEffect: effect(raw.aerobicTrainingEffect),
    anaerobicEffect: effect(raw.anaerobicTrainingEffect),
    sweatLossMl: wholeNumber(raw.waterEstimated, nonNegative),
    rawJson: withoutOwnerFields(raw),
  };
}
