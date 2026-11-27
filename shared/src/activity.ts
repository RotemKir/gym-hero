import { z } from 'zod';

// 2026-02-30 matches the pattern but is not a day, so the date must survive the round trip.
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((iso) => toIsoDate(fromIsoDate(iso)) === iso, { message: 'Not a real calendar date' });

export const PAGE_SIZE = 10;

// The local start is Garmin's wall-clock time without a zone, so it is never converted.
const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

export const activityListItemSchema = z.object({
  id: z.uuid(),
  type: z.string().min(1),
  startLocal: localDateTime,
  durationS: z.number().int().min(0),
});

export type ActivityListItem = z.infer<typeof activityListItemSchema>;

export const activityListResponseSchema = z.object({
  // Newest first.
  items: z.array(activityListItemSchema),
  // All matches of the filters, not only this page.
  total: z.number().int().min(0),
});

export type ActivityListResponse = z.infer<typeof activityListResponseSchema>;

export const activityTypesResponseSchema = z.object({ types: z.array(z.string().min(1)) });

export type ActivityTypesResponse = z.infer<typeof activityTypesResponseSchema>;

const nullableCount = z.number().int().min(0).nullable();
const nullableEffect = z.number().min(0).max(5).nullable();

export const activityDetailSchema = activityListItemSchema.extend({
  calories: nullableCount,
  activeCalories: nullableCount,
  avgHr: nullableCount,
  maxHr: nullableCount,
  sweatLossMl: nullableCount,
  aerobicEffect: nullableEffect,
  anaerobicEffect: nullableEffect,
  // Seconds in heart-rate zones 1 to 5, or null when Garmin gave no zone times.
  hrZonesS: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()]).nullable(),
});

export type ActivityDetail = z.infer<typeof activityDetailSchema>;

// The detail response also names the neighbours in the filtered grid order.
// `previousId` is the next newer activity and `nextId` the next older one. Null means there is none.
export const activityDetailResponseSchema = activityDetailSchema.extend({
  previousId: z.uuid().nullable(),
  nextId: z.uuid().nullable(),
});

export type ActivityDetailResponse = z.infer<typeof activityDetailResponseSchema>;

const filterShape = {
  types: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => (value === undefined ? [] : [value].flat())),
  from: isoDate.optional(),
  to: isoDate.optional(),
};

const hasValidRange = (query: { from?: string | undefined; to?: string | undefined }) =>
  !query.from || !query.to || query.to >= query.from;

const rangeError = { message: 'to must be on or after from', path: ['to'] };

// Query of GET /api/activities. `types` repeats, and the dates are inclusive local dates.
export const activityQuerySchema = z
  .object({
    ...filterShape,
    limit: z.coerce.number().int().min(1).max(200).default(PAGE_SIZE),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .refine(hasValidRange, rangeError);

// Query of GET /api/activities/:id. The filters that decide the neighbours.
export const activityDetailQuerySchema = z.object(filterShape).refine(hasValidRange, rangeError);

export type ActivityQuery = z.infer<typeof activityQuerySchema>;

const EFFECT_LEVELS = [
  'No benefit',
  'Minor',
  'Maintaining',
  'Improving',
  'Highly improving',
  'Overreaching',
] as const;

// Garmin's 0 to 5 training effect as a level from 0 to 5. Decimals round down.
export function effectLevel(value: number): number {
  return Math.min(5, Math.max(0, Math.floor(value)));
}

// Garmin's 0 to 5 training effect as a word.
export function effectLabel(value: number | null): string | null {
  if (value === null) {
    return null;
  }
  // Not a number has no level.
  return EFFECT_LEVELS[effectLevel(value)] ?? null;
}

// Garmin type keys are snake_case words, for example strength_training.
export function activityTypeLabel(type: string): string {
  const words = type.replaceAll('_', ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Percent of the total for each zone, as whole numbers. All zeros when nothing was recorded.
export function zoneShares(zonesS: readonly number[]): number[] {
  const total = zonesS.reduce((sum, seconds) => sum + seconds, 0);
  return zonesS.map((seconds) => (total === 0 ? 0 : Math.round((seconds / total) * 100)));
}

const pad = (value: number) => String(value).padStart(2, '0');

// h:mm:ss, for example 1:02:14.
export function formatActivityDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}:${pad(minutes)}:${pad(seconds % 60)}`;
}

// m:ss for a time under an hour, for example 5:30, and h:mm:ss from an hour up.
export function formatZoneTime(seconds: number): string {
  return formatActivityDuration(seconds).replace(/^0:0?/, '');
}

// Total calories include the resting burn, so the active part is the cleaner number to compare.
export function activeCalories(calories: number | null, bmrCalories: number | null): number | null {
  if (calories === null || bmrCalories === null) {
    return null;
  }
  const active = calories - bmrCalories;
  return active < 0 ? null : active;
}

// 2026-10-29T19:00:59 becomes 29/10/2026 19:00.
export function formatLocalDateTime(local: string): string {
  const [date = '', time = ''] = local.split('T');
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year} ${time.slice(0, 5)}`;
}

// The page shows 30 days up to today by default, in local time.
export function defaultDateRange(today: Date): { from: string; to: string } {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
  return { from: toIsoDate(start), to: toIsoDate(today) };
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// dd/mm/yyyy as typed by the user, or null when it is not a real date.
export function parseDisplayDate(text: string): string | null {
  const display = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const trimmed = text.trim();
  if (!display.test(trimmed)) {
    return null;
  }
  const iso = trimmed.replace(display, '$3-$2-$1');
  // 31/04 is a valid pattern but not a day, so the date must survive the round trip.
  return toIsoDate(fromIsoDate(iso)) === iso ? iso : null;
}

// A local calendar date from yyyy-mm-dd, at local midnight. Without an offset, the text is read as local time.
export function fromIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}

export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}
