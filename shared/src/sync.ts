import { z } from 'zod';

const count = z.number().int().min(0);

// A failed run always carries a message and a successful run never does, as the database checks enforce.
export const syncRunSchema = z
  .object({
    id: z.uuid(),
    startedAt: z.iso.datetime(),
    finishedAt: z.iso.datetime(),
    isSuccess: z.boolean(),
    error: z.string().min(1).nullable(),
    newCount: count,
    updatedCount: count,
  })
  .refine((run) => run.isSuccess === (run.error === null), {
    message: 'error must be set exactly when the run failed',
    path: ['error'],
  });

export type SyncRun = z.infer<typeof syncRunSchema>;

export const syncRunsResponseSchema = z.object({
  isRunning: z.boolean(),
  // Kept apart from `runs` so the last sync time survives a long streak of failed runs.
  lastSuccess: syncRunSchema.nullable(),
  // Newest first.
  runs: z.array(syncRunSchema),
});

export type SyncRunsResponse = z.infer<typeof syncRunsResponseSchema>;

export const syncRunsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

// Total calories include the resting burn, so the active part is the cleaner number to compare.
export function activeCalories(calories: number | null, bmrCalories: number | null): number | null {
  if (calories === null || bmrCalories === null) {
    return null;
  }
  const active = calories - bmrCalories;
  return active < 0 ? null : active;
}
