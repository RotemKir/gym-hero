import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addSet, type Workout, type WorkoutItem, type WorkoutSet } from '@gym-hero/shared';
import { ApiError } from '../../api/client.ts';
import { ERROR_MESSAGES, errorMessage } from '../../api/error-message.ts';
import { DRAFT_FORMAT, createDraftStore, type WorkoutDraft } from './workout-draft.ts';
import {
  RETRY_DELAYS_MS,
  WorkoutSaver,
  type SaverApi,
  type ServerWorkout,
} from './workout-saver.ts';

const ACTIVITY = '00000000-0000-4000-8000-0000000000aa';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const makeSet = (n: number, repetitions: number | null = null): WorkoutSet => ({
  id: id(n),
  exerciseId: id(900),
  exerciseName: 'Squat',
  repetitions,
  durationSeconds: null,
  rounds: null,
  weightKg: null,
  weightCount: null,
});

const plain = (n: number, repetitions: number | null = null): WorkoutItem => ({
  type: 'set',
  set: makeSet(n, repetitions),
});

const server = (items: WorkoutItem[], etag: string): ServerWorkout => ({
  workout: { activityId: ACTIVITY, items },
  etag,
});

// A promise that a test settles by hand, so a save can be kept running.
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

class FakeStorage {
  readonly map = new Map<string, string>();
  getItem = (key: string) => this.map.get(key) ?? null;
  setItem = (key: string, value: string) => void this.map.set(key, value);
  removeItem = (key: string) => void this.map.delete(key);
}

const KEY = `gym-hero:workout-draft:${ACTIVITY}`;

function setup(
  opts: { stored?: ServerWorkout; draft?: WorkoutDraft; saveReply?: ServerWorkout } = {},
) {
  const storage = new FakeStorage();
  const drafts = createDraftStore(() => storage);
  if (opts.draft) {
    drafts.write(ACTIVITY, opts.draft);
  }
  const save = vi.fn<SaverApi['save']>();
  if (opts.saveReply) {
    save.mockResolvedValue(opts.saveReply);
  }
  const load = vi.fn<SaverApi['load']>();
  const onServerWorkout = vi.fn();
  const saver = new WorkoutSaver({
    activityId: ACTIVITY,
    api: { save, load },
    drafts,
    now: () => new Date('2026-11-11T09:30:00.000Z'),
    onServerWorkout,
  });
  saver.open(opts.stored ?? server([], '"0"'));
  return { saver, save, load, storage, drafts, onServerWorkout };
}

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('a change', () => {
  it('shows at once, writes a draft with the base ETag and starts one save', async () => {
    const { saver, save, storage } = setup();
    const running = deferred<ServerWorkout>();
    save.mockReturnValue(running.promise);

    saver.change((items) => addSet(items, makeSet(1, 5)));

    const state = saver.getState();
    expect(state.localWorkout).toHaveLength(1);
    expect(state.isSaving).toBe(true);
    expect(state.isDirty).toBe(false);
    expect(state.status).toBe('saving');
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(ACTIVITY, [plain(1, 5)], '"0"');
    const draft: unknown = JSON.parse(storage.map.get(KEY) ?? 'null');
    expect(draft).toMatchObject({ format: DRAFT_FORMAT, baseEtag: '"0"' });
  });

  it('on 200 stores the reply and the ETag, removes the draft and shows Saved', async () => {
    const { saver, save, storage, onServerWorkout } = setup();
    const reply = server([plain(1, 5)], '"1"');
    save.mockResolvedValue(reply);

    saver.change((items) => addSet(items, makeSet(1, 5)));
    await flush();

    const state = saver.getState();
    expect(state).toMatchObject({ etag: '"1"', isSaving: false, isDirty: false, status: 'saved' });
    expect(state.serverWorkout).toEqual(reply.workout);
    expect(storage.map.has(KEY)).toBe(false);
    expect(onServerWorkout).toHaveBeenCalledWith(reply);
  });

  it('during a save only sets dirty, then sends the latest state with the new ETag', async () => {
    const { saver, save, storage } = setup();
    const first = deferred<ServerWorkout>();
    save.mockReturnValueOnce(first.promise);
    saver.change((items) => addSet(items, makeSet(1, 5)));

    save.mockResolvedValueOnce(server([plain(1, 5), plain(2, 6), plain(3, 7)], '"2"'));
    saver.change((items) => addSet(items, makeSet(2, 6)));
    saver.change((items) => addSet(items, makeSet(3, 7)));
    expect(saver.getState()).toMatchObject({ isSaving: true, isDirty: true });
    expect(save).toHaveBeenCalledTimes(1);

    first.resolve(server([plain(1, 5)], '"1"'));
    await flush();

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(ACTIVITY, [plain(1, 5), plain(2, 6), plain(3, 7)], '"1"');
    expect(saver.getState()).toMatchObject({ etag: '"2"', isDirty: false, status: 'saved' });
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('keeps the draft on the new ETag while the next save is still running', async () => {
    const { saver, save, storage } = setup();
    const first = deferred<ServerWorkout>();
    save.mockReturnValueOnce(first.promise);
    saver.change((items) => addSet(items, makeSet(1)));
    saver.change((items) => addSet(items, makeSet(2)));
    save.mockReturnValueOnce(new Promise(() => undefined));

    first.resolve(server([plain(1)], '"1"'));
    await flush();

    expect(JSON.parse(storage.map.get(KEY) ?? '{}')).toMatchObject({ baseEtag: '"1"' });
  });

  it('is ignored when the function returns the same items', () => {
    const { saver, save } = setup();
    saver.change((items) => items);
    expect(save).not.toHaveBeenCalled();
    expect(saver.getState().isDirty).toBe(false);
  });
});

describe('retry', () => {
  it('keeps the draft and retries after 1, 2 and 4 seconds on a network error', async () => {
    const { saver, save, storage } = setup();
    save.mockRejectedValue(new TypeError('Failed to fetch'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();

    expect(saver.getState()).toMatchObject({ status: 'retrying', isDirty: true, isSaving: false });
    expect(storage.map.has(KEY)).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(4000);
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('retries on a 5xx and stops growing the delay at 30 seconds', async () => {
    const { saver, save } = setup();
    save.mockRejectedValue(new ApiError(503, 'down'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    for (const delay of RETRY_DELAYS_MS) {
      await vi.advanceTimersByTimeAsync(delay);
    }
    const before = save.mock.calls.length;
    await vi.advanceTimersByTimeAsync(29_999);
    expect(save).toHaveBeenCalledTimes(before);
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(before + 1);
  });

  it('finishes the save and clears the draft once the server answers again', async () => {
    const { saver, save, storage } = setup();
    save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    save.mockResolvedValueOnce(server([plain(1)], '"1"'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    await vi.advanceTimersByTimeAsync(1000);

    expect(saver.getState()).toMatchObject({ status: 'saved', isDirty: false, etag: '"1"' });
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('sends the newest state on the retry when changes came in while waiting', async () => {
    const { saver, save } = setup();
    save.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    saver.change((items) => addSet(items, makeSet(2)));
    expect(save).toHaveBeenCalledTimes(1);

    save.mockResolvedValueOnce(server([plain(1), plain(2)], '"1"'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenLastCalledWith(ACTIVITY, [plain(1), plain(2)], '"0"');
  });

  it('stops retrying after dispose and keeps the draft', async () => {
    const { saver, save, storage } = setup();
    save.mockRejectedValue(new TypeError('Failed to fetch'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    saver.dispose();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(storage.map.has(KEY)).toBe(true);
  });
});

describe('412', () => {
  async function conflicted() {
    const ctx = setup();
    ctx.save.mockRejectedValueOnce(new ApiError(412, 'stale'));
    ctx.load.mockResolvedValue(server([plain(7, 1)], '"3"'));
    ctx.saver.change((items) => addSet(items, makeSet(1, 5)));
    await flush();
    return ctx;
  }

  it('keeps the draft, loads the server workout and offers Restore or Discard', async () => {
    const { saver, storage, onServerWorkout } = await conflicted();
    const state = saver.getState();
    expect(state.etag).toBe('"3"');
    expect(state.localWorkout).toEqual([plain(7, 1)]);
    expect(state.conflict).toEqual({ changedAt: '2026-11-11T09:30:00.000Z' });
    expect(state.isDirty).toBe(false);
    expect(storage.map.has(KEY)).toBe(true);
    expect(onServerWorkout).toHaveBeenCalledWith(server([plain(7, 1)], '"3"'));
  });

  it('is read only until the user chooses', async () => {
    const { saver, save } = await conflicted();
    saver.change((items) => addSet(items, makeSet(2)));
    expect(save).toHaveBeenCalledTimes(1);
    expect(saver.getState().localWorkout).toEqual([plain(7, 1)]);
  });

  it('Restore saves the draft with the current ETag', async () => {
    const { saver, save, storage } = await conflicted();
    save.mockResolvedValueOnce(server([plain(1, 5)], '"4"'));
    saver.restore();
    expect(save).toHaveBeenLastCalledWith(ACTIVITY, [plain(1, 5)], '"3"');
    expect(saver.getState().conflict).toBeNull();
    await flush();
    expect(saver.getState()).toMatchObject({ etag: '"4"', status: 'saved' });
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('Discard drops the draft and keeps the server workout', async () => {
    const { saver, storage } = await conflicted();
    saver.discard();
    expect(saver.getState().conflict).toBeNull();
    expect(saver.getState().localWorkout).toEqual([plain(7, 1)]);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('retries the reload when the server cannot be reached', async () => {
    const ctx = setup();
    ctx.save.mockRejectedValueOnce(new ApiError(412, 'stale'));
    ctx.load.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    ctx.load.mockResolvedValueOnce(server([plain(7)], '"3"'));
    ctx.saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    expect(ctx.saver.getState().status).toBe('retrying');
    ctx.saver.change((items) => addSet(items, makeSet(2)));
    expect(ctx.saver.getState().localWorkout).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(ctx.saver.getState().conflict).not.toBeNull();
  });
});

describe('422', () => {
  it('loads the server workout, drops the draft and shows the error', async () => {
    const { saver, save, load, storage } = setup();
    save.mockRejectedValueOnce(new ApiError(422, 'POST failed with 422'));
    load.mockResolvedValue(server([plain(7)], '"2"'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();

    const state = saver.getState();
    expect(state.localWorkout).toEqual([plain(7)]);
    expect(state.etag).toBe('"2"');
    expect(state.error).toBeInstanceOf(ApiError);
    expect(state.conflict).toBeNull();
    expect(state.isDirty).toBe(false);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('gives a fixed message that holds no request path', async () => {
    const { saver, save, load } = setup();
    save.mockRejectedValueOnce(
      new ApiError(422, 'PUT /api/users/u1/activities/a1/workout failed with 422'),
    );
    load.mockResolvedValue(server([], '"2"'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();

    const message = errorMessage(saver.getState().error);
    expect(message).toBe(ERROR_MESSAGES.rejected);
    expect(message).not.toContain('/api/');
  });

  it('clears the error with the next change', async () => {
    const { saver, save, load } = setup();
    save.mockRejectedValueOnce(new ApiError(422, 'bad'));
    load.mockResolvedValue(server([], '"2"'));
    saver.change((items) => addSet(items, makeSet(1)));
    await flush();
    save.mockResolvedValue(server([plain(2)], '"3"'));
    saver.change((items) => addSet(items, makeSet(2)));
    expect(saver.getState().error).toBeNull();
  });
});

describe('opening an activity', () => {
  const draftOf = (items: WorkoutItem[], baseEtag: string): WorkoutDraft => ({
    format: DRAFT_FORMAT,
    baseEtag,
    workout: { items },
    changedAt: '2026-11-11T08:00:00.000Z',
  });

  it('shows the server workout when there is no draft', () => {
    const { saver, save } = setup({ stored: server([plain(1)], '"2"') });
    expect(saver.getState()).toMatchObject({
      localWorkout: [plain(1)],
      etag: '"2"',
      conflict: null,
    });
    expect(save).not.toHaveBeenCalled();
  });

  it('shows the draft and saves it at once when the base ETag matches', async () => {
    const stored = server([plain(1)], '"2"');
    const ctx = setup({
      stored,
      draft: draftOf([plain(1), plain(2)], '"2"'),
      saveReply: server([plain(1), plain(2)], '"3"'),
    });
    expect(ctx.saver.getState().localWorkout).toHaveLength(2);
    expect(ctx.save).toHaveBeenCalledWith(ACTIVITY, [plain(1), plain(2)], '"2"');
  });

  it('finishes the save from the draft', async () => {
    const stored = server([], '"0"');
    const storage = new FakeStorage();
    const drafts = createDraftStore(() => storage);
    drafts.write(ACTIVITY, draftOf([plain(1)], '"0"'));
    const save = vi.fn<SaverApi['save']>().mockResolvedValue(server([plain(1)], '"1"'));
    const saver = new WorkoutSaver({ activityId: ACTIVITY, api: { save, load: vi.fn() }, drafts });
    saver.open(stored);
    await flush();
    expect(saver.getState()).toMatchObject({ status: 'saved', etag: '"1"' });
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('shows the server workout and the notice when the ETags differ', () => {
    const { saver, save } = setup({
      stored: server([plain(1)], '"5"'),
      draft: draftOf([plain(1), plain(2)], '"2"'),
    });
    expect(saver.getState().localWorkout).toEqual([plain(1)]);
    expect(saver.getState().conflict).toEqual({ changedAt: '2026-11-11T08:00:00.000Z' });
    expect(save).not.toHaveBeenCalled();
  });

  it('Restore after the notice saves the draft with the server ETag', () => {
    const { saver, save } = setup({
      stored: server([plain(1)], '"5"'),
      draft: draftOf([plain(1), plain(2)], '"2"'),
    });
    save.mockReturnValue(new Promise(() => undefined));
    saver.restore();
    expect(save).toHaveBeenCalledWith(ACTIVITY, [plain(1), plain(2)], '"5"');
  });

  it('drops a draft that equals the server workout', () => {
    const { saver, storage, save } = setup({
      stored: server([plain(1)], '"5"'),
      draft: draftOf([plain(1)], '"2"'),
    });
    expect(saver.getState().conflict).toBeNull();
    expect(storage.map.has(KEY)).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it.each([
    ['not JSON', 'oops'],
    ['an old format', JSON.stringify({ format: 0 })],
    [
      'a workout that fails validateWorkout',
      JSON.stringify({
        ...draftOf([], '"2"'),
        workout: {
          items: [
            {
              type: 'superset',
              id: id(10),
              rounds: null,
              durationSeconds: null,
              sets: [makeSet(1)],
            },
          ],
        },
      }),
    ],
    [
      'a set that fails the schema',
      JSON.stringify({ ...draftOf([], '"2"'), workout: { items: [{ type: 'set', set: {} }] } }),
    ],
  ])('drops a draft that is %s', (_name, text) => {
    const storage = new FakeStorage();
    storage.map.set(KEY, text);
    const drafts = createDraftStore(() => storage);
    const save = vi.fn<SaverApi['save']>();
    const saver = new WorkoutSaver({ activityId: ACTIVITY, api: { save, load: vi.fn() }, drafts });
    saver.open(server([plain(1)], '"5"'));
    expect(saver.getState()).toMatchObject({ localWorkout: [plain(1)], conflict: null });
    expect(storage.map.has(KEY)).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('opens only once', () => {
    const { saver } = setup({ stored: server([plain(1)], '"1"') });
    saver.open(server([], '"9"'));
    expect(saver.getState().etag).toBe('"1"');
  });
});

describe('subscribe', () => {
  it('tells listeners about each state and stops after unsubscribe', () => {
    const { saver, save } = setup();
    save.mockReturnValue(new Promise(() => undefined));
    const listener = vi.fn();
    const unsubscribe = saver.subscribe(listener);
    saver.change((items) => addSet(items, makeSet(1)));
    expect(listener).toHaveBeenCalled();
    const calls = listener.mock.calls.length;
    unsubscribe();
    saver.change((items) => addSet(items, makeSet(2)));
    expect(listener).toHaveBeenCalledTimes(calls);
  });
});

describe('the draft store', () => {
  const workout: Workout = { activityId: ACTIVITY, items: [] };
  const draft: WorkoutDraft = {
    format: DRAFT_FORMAT,
    baseEtag: '"0"',
    workout: { items: workout.items },
    changedAt: '2026-11-11T08:00:00.000Z',
  };

  it('works from memory when localStorage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const drafts = createDraftStore(() => broken);
    drafts.write(ACTIVITY, draft);
    expect(drafts.read(ACTIVITY)).toEqual(draft);
    drafts.remove(ACTIVITY);
    expect(drafts.read(ACTIVITY)).toBeNull();
  });

  it('works from memory when there is no localStorage', () => {
    const drafts = createDraftStore(() => undefined);
    drafts.write(ACTIVITY, draft);
    expect(drafts.read(ACTIVITY)).toEqual(draft);
  });

  it('reads back what it wrote to localStorage', () => {
    const storage = new FakeStorage();
    const drafts = createDraftStore(() => storage);
    drafts.write(ACTIVITY, draft);
    expect(storage.map.get(KEY)).toBe(JSON.stringify(draft));
    expect(drafts.read(ACTIVITY)).toEqual(draft);
  });
});
