import type { Workout, WorkoutItem } from '@gym-hero/shared';
import { ApiError } from '../../api/client.ts';
import { DRAFT_FORMAT, sameItems, type DraftStore, type WorkoutDraft } from './workout-draft.ts';

export interface ServerWorkout {
  workout: Workout;
  etag: string;
}

// The two calls the saver makes. The page binds them to the API.
export interface SaverApi {
  load(activityId: string): Promise<ServerWorkout>;
  save(activityId: string, items: WorkoutItem[], etag: string): Promise<ServerWorkout>;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'retrying';

// A draft the user can restore, or discard, because the workout changed somewhere else.
export interface Conflict {
  changedAt: string;
}

export interface SaverState {
  // What the server last answered. Null before the first load.
  serverWorkout: Workout | null;
  etag: string | null;
  // What the page shows.
  localWorkout: WorkoutItem[];
  isSaving: boolean;
  isDirty: boolean;
  status: SaveStatus;
  conflict: Conflict | null;
  // Set when the server refused a save for a broken rule, which is a bug. The page raises the
  // error toast from it, so the user never sees the request text.
  error: Error | null;
}

export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000, 16000, 30000];

export interface SaverDeps {
  activityId: string;
  api: SaverApi;
  drafts: DraftStore;
  now?: () => Date;
  // Called with every reply that is the server's workout, so the page can keep one query in step.
  onServerWorkout?: (server: ServerWorkout) => void;
}

const isRetryable = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500 || error.status === 408;

// The local copy of one workout and the logic that saves it. The page never waits for a save:
// a change applies at once, one save runs at a time, and the latest local state is sent when the
// running one completes. Until a save is confirmed the change is also kept as a draft.
export class WorkoutSaver {
  private readonly deps: SaverDeps;
  private state: SaverState = {
    serverWorkout: null,
    etag: null,
    localWorkout: [],
    isSaving: false,
    isDirty: false,
    status: 'idle',
    conflict: null,
    error: null,
  };
  private readonly listeners = new Set<() => void>();
  private draftOnHold: WorkoutDraft | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private isOpened = false;
  private isReloading = false;

  constructor(deps: SaverDeps) {
    this.deps = deps;
  }

  // For useSyncExternalStore. The state is replaced, never changed in place.
  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getState = () => this.state;

  private set(patch: Partial<SaverState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      listener();
    }
  }

  private now() {
    return (this.deps.now?.() ?? new Date()).toISOString();
  }

  private writeDraft(items: WorkoutItem[], etag: string, changedAt = this.now()) {
    this.deps.drafts.write(this.deps.activityId, {
      format: DRAFT_FORMAT,
      baseEtag: etag,
      workout: { items },
      changedAt,
    });
  }

  // Shows the server's workout, then deals with a draft the way the use case says.
  open(server: ServerWorkout): void {
    if (this.isOpened) {
      return;
    }
    this.isOpened = true;
    const { activityId, drafts } = this.deps;
    const draft = drafts.read(activityId);
    this.set({
      serverWorkout: server.workout,
      etag: server.etag,
      localWorkout: server.workout.items,
    });
    if (!draft) {
      return;
    }
    if (sameItems(draft.workout.items, server.workout.items)) {
      drafts.remove(activityId);
    } else if (draft.baseEtag === server.etag) {
      this.set({ localWorkout: draft.workout.items, isDirty: true });
      this.startSave();
    } else {
      this.draftOnHold = draft;
      this.set({ conflict: { changedAt: draft.changedAt } });
    }
  }

  // Applies a change function to the local workout. While the notice is open the page is read only.
  change(apply: (items: WorkoutItem[]) => WorkoutItem[]): void {
    const { etag, conflict, localWorkout } = this.state;
    if (etag === null || conflict || this.isReloading) {
      return;
    }
    const next = apply(localWorkout);
    if (next === localWorkout) {
      return;
    }
    this.writeDraft(next, etag);
    this.set({ localWorkout: next, isDirty: true, error: null });
    this.startSave();
  }

  // Saves the draft with the server's current ETag, since the user chose it over the server's workout.
  restore(): void {
    const draft = this.draftOnHold;
    const { etag } = this.state;
    if (!draft || etag === null) {
      return;
    }
    this.draftOnHold = null;
    this.writeDraft(draft.workout.items, etag, draft.changedAt);
    this.set({ localWorkout: draft.workout.items, conflict: null, isDirty: true });
    this.startSave();
  }

  discard(): void {
    this.draftOnHold = null;
    this.deps.drafts.remove(this.deps.activityId);
    this.set({ conflict: null });
  }

  // For the unmount of the page. A running save still ends, and the draft stays for the next visit.
  dispose(): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
  }

  private startSave(): void {
    const { isDirty, isSaving, etag, localWorkout, conflict } = this.state;
    if (
      !isDirty ||
      isSaving ||
      etag === null ||
      conflict ||
      this.isReloading ||
      this.retryTimer !== undefined
    ) {
      return;
    }
    this.set({ isSaving: true, isDirty: false, status: 'saving' });
    this.deps.api.save(this.deps.activityId, localWorkout, etag).then(
      (reply) => this.saved(reply),
      (error: unknown) => this.failed(error),
    );
  }

  private saved(reply: ServerWorkout): void {
    this.failures = 0;
    this.deps.onServerWorkout?.(reply);
    const { isDirty, localWorkout } = this.state;
    const patch: Partial<SaverState> = {
      serverWorkout: reply.workout,
      etag: reply.etag,
      isSaving: false,
    };
    if (isDirty) {
      // A change came in during the save. It goes out next, built on the new ETag.
      this.writeDraft(localWorkout, reply.etag);
      this.set(patch);
      this.startSave();
      return;
    }
    this.deps.drafts.remove(this.deps.activityId);
    this.set({ ...patch, localWorkout: reply.workout.items, status: 'saved' });
  }

  private nextDelay(): number {
    const delay = RETRY_DELAYS_MS[Math.min(this.failures, RETRY_DELAYS_MS.length - 1)] ?? 30000;
    this.failures += 1;
    return delay;
  }

  private failed(error: unknown): void {
    if (isRetryable(error)) {
      // What was sent is not saved, so the page is dirty again and the draft stays.
      this.set({ isSaving: false, isDirty: true, status: 'retrying' });
      this.retryTimer = setTimeout(() => {
        this.retryTimer = undefined;
        this.startSave();
      }, this.nextDelay());
      return;
    }
    this.failures = 0;
    this.set({ isSaving: false, isDirty: false });
    const isConflict = error instanceof ApiError && error.status === 412;
    void this.reload(isConflict, error instanceof Error ? error : new Error(String(error)));
  }

  // Loads the server's workout after a 412 or a 422. A 412 keeps the draft for Restore or Discard.
  // A 422 is a bug, so the draft goes and the error shows. Page changes wait until this is done.
  private async reload(isConflict: boolean, cause: Error): Promise<void> {
    const { activityId, drafts } = this.deps;
    this.isReloading = true;
    if (isConflict && !this.draftOnHold) {
      this.draftOnHold = drafts.read(activityId);
    } else if (!isConflict) {
      drafts.remove(activityId);
    }
    try {
      const server = await this.deps.api.load(activityId);
      this.failures = 0;
      this.isReloading = false;
      this.deps.onServerWorkout?.(server);
      this.set({
        serverWorkout: server.workout,
        etag: server.etag,
        localWorkout: server.workout.items,
        conflict: isConflict && this.draftOnHold ? { changedAt: this.draftOnHold.changedAt } : null,
        error: isConflict ? null : cause,
        status: 'idle',
      });
    } catch {
      this.set({ status: 'retrying' });
      this.retryTimer = setTimeout(() => {
        this.retryTimer = undefined;
        void this.reload(isConflict, cause);
      }, this.nextDelay());
    }
  }
}
