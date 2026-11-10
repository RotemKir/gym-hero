import { z } from 'zod';
import { DURATION_SECONDS_MAX, ROUNDS_MAX } from './exercise.ts';

// The most sets one request can name. It only bounds the body, since a list is short in practice.
export const SUPERSET_SETS_MAX = 100;

export const supersetSchema = z.object({
  id: z.uuid(),
  setIds: z.array(z.uuid()),
});

export type Superset = z.infer<typeof supersetSchema>;

// Body of POST and PUT on the supersets of an activity. The count rules are checked by the
// service, because too few sets is a 422 and not a malformed body.
export const supersetBodySchema = z.object({
  setIds: z.array(z.uuid()).max(SUPERSET_SETS_MAX),
});

export type SupersetBody = z.infer<typeof supersetBodySchema>;

// Whether the chosen ids are one unbroken run of the ordered list, in any order of choosing.
// A repeated id, an id missing from the list or an empty choice is not a run.
export function isAdjacentRun(
  orderedIds: readonly string[],
  chosenIds: readonly string[],
): boolean {
  const chosen = new Set(chosenIds);
  if (chosen.size === 0 || chosen.size !== chosenIds.length) {
    return false;
  }
  const positions = orderedIds.flatMap((id, index) => (chosen.has(id) ? [index] : []));
  const [first] = positions;
  return (
    first !== undefined &&
    positions.length === chosen.size &&
    positions.at(-1) === first + chosen.size - 1
  );
}

const wholeNumber = (max: number) => z.number().int().min(1).max(max);

// A superset with its own values. Each is null when empty, and a superset may hold both.
export const supersetDetailSchema = z.object({
  id: z.uuid(),
  rounds: wholeNumber(ROUNDS_MAX).nullable(),
  durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
});

export type SupersetDetail = z.infer<typeof supersetDetailSchema>;

export const supersetsResponseSchema = z.object({ items: z.array(supersetDetailSchema) });

export type SupersetsResponse = z.infer<typeof supersetsResponseSchema>;

// Body of PATCH on a superset. A missing field is kept and null clears it.
export const updateSupersetBodySchema = z
  .object({
    rounds: wholeNumber(ROUNDS_MAX).nullable(),
    durationSeconds: wholeNumber(DURATION_SECONDS_MAX).nullable(),
  })
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'The body needs at least one field',
  });

export type UpdateSupersetBody = z.infer<typeof updateSupersetBodySchema>;
