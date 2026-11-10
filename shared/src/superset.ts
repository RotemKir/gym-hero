import { z } from 'zod';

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
