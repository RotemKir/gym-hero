import { z } from 'zod';
import { validateWorkout, workoutItemSchema, type WorkoutItem } from '@gym-hero/shared';

export const DRAFT_FORMAT = 1;

// The workout as the user last saw it, with the ETag it was built on.
export interface WorkoutDraft {
  format: typeof DRAFT_FORMAT;
  baseEtag: string;
  workout: { items: WorkoutItem[] };
  // An ISO time. The notice shows it as HH:MM.
  changedAt: string;
}

const draftSchema = z.object({
  format: z.literal(DRAFT_FORMAT),
  baseEtag: z.string(),
  workout: z.object({ items: z.array(workoutItemSchema) }),
  changedAt: z.iso.datetime(),
});

// Text that is not JSON is a broken draft like any other.
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// The part of Storage the drafts need.
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const draftKey = (activityId: string) => `gym-hero:workout-draft:${activityId}`;

// Where drafts are kept. Reads give back the stored value, which may be anything.
export interface DraftStore {
  read(activityId: string): WorkoutDraft | null;
  write(activityId: string, draft: WorkoutDraft): void;
  remove(activityId: string): void;
}

// A draft that cannot be trusted is dropped by the reader, so no caller sees a broken one.
export function parseDraft(raw: unknown): WorkoutDraft | null {
  const parsed = draftSchema.safeParse(raw);
  if (!parsed.success || validateWorkout(parsed.data.workout.items) !== null) {
    return null;
  }
  return parsed.data;
}

// localStorage can be missing, full or blocked. Every access is wrapped, and the draft then lives in
// memory, which still covers a retry but not a closed tab.
export function createDraftStore(
  storage: () => StorageLike | undefined = () => globalThis.localStorage,
): DraftStore {
  const memory = new Map<string, WorkoutDraft>();
  return {
    read(activityId) {
      try {
        const text = storage()?.getItem(draftKey(activityId));
        if (text != null) {
          const draft = parseDraft(parseJson(text));
          if (draft === null) {
            storage()?.removeItem(draftKey(activityId));
          }
          return draft;
        }
      } catch {
        // Falls back to memory.
      }
      return memory.get(activityId) ?? null;
    },
    write(activityId, draft) {
      memory.set(activityId, draft);
      try {
        storage()?.setItem(draftKey(activityId), JSON.stringify(draft));
      } catch {
        // The memory copy stays.
      }
    },
    remove(activityId) {
      memory.delete(activityId);
      try {
        storage()?.removeItem(draftKey(activityId));
      } catch {
        // Nothing to do.
      }
    },
  };
}

// Deep equality of two lists of items, which hold only plain data.
export function sameItems(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false;
  }
  const entries = Object.entries(a);
  const other = new Map(Object.entries(b));
  return (
    entries.length === other.size &&
    entries.every(([key, value]) => other.has(key) && sameItems(value, other.get(key)))
  );
}
