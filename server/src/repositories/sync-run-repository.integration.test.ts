import { z } from 'zod';
import { describeError } from '../../test/helpers.ts';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../test/reset-database.ts';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from '../db/client.ts';
import type { NewSyncRunRow } from '../db/schema.ts';
import { findLastSuccessfulSyncRun, insertSyncRun, listSyncRuns } from './sync-run-repository.ts';

const connection = createDatabase(testDatabaseUrl());
const { db } = connection;

beforeEach(() => resetDatabase(db));
afterAll(() => connection.close());

function run(startedAt: string, overrides: Partial<NewSyncRunRow> = {}): NewSyncRunRow {
  const start = new Date(startedAt);
  return {
    startedAt: start,
    finishedAt: new Date(start.getTime() + 4000),
    isSuccess: true,
    error: null,
    newCount: 3,
    updatedCount: 1,
    ...overrides,
  };
}

describe('sync run repository (real Postgres)', () => {
  it('saves a run and returns it with a generated id', async () => {
    const saved = await insertSyncRun(db, run('2026-11-06T16:42:00Z'));
    expect(saved).toEqual({ ...run('2026-11-06T16:42:00Z'), id: saved.id });
    expect(z.uuid().safeParse(saved.id).success).toBe(true);
  });

  it('defaults the counts to zero', async () => {
    const saved = await insertSyncRun(db, {
      startedAt: new Date('2026-11-06T16:42:00Z'),
      finishedAt: new Date('2026-11-06T16:42:01Z'),
      isSuccess: true,
    });
    expect(saved).toMatchObject({ newCount: 0, updatedCount: 0 });
  });

  it('lists runs newest first and honours the limit', async () => {
    await insertSyncRun(db, run('2026-11-01T10:00:00Z'));
    await insertSyncRun(db, run('2026-11-03T10:00:00Z'));
    await insertSyncRun(db, run('2026-11-02T10:00:00Z'));
    const all = await listSyncRuns(db, 10);
    expect(all.map((r) => r.startedAt.toISOString())).toEqual([
      '2026-11-03T10:00:00.000Z',
      '2026-11-02T10:00:00.000Z',
      '2026-11-01T10:00:00.000Z',
    ]);
    expect(await listSyncRuns(db, 2)).toHaveLength(2);
  });

  it('returns an empty list when nothing was saved', async () => {
    expect(await listSyncRuns(db, 10)).toEqual([]);
  });

  it('finds the last successful run and ignores newer failed runs', async () => {
    await insertSyncRun(db, run('2026-11-01T10:00:00Z'));
    await insertSyncRun(db, run('2026-11-02T10:00:00Z'));
    await insertSyncRun(db, run('2026-11-03T10:00:00Z', { isSuccess: false, error: 'timeout' }));
    const last = await findLastSuccessfulSyncRun(db);
    expect(last?.startedAt.toISOString()).toBe('2026-11-02T10:00:00.000Z');
  });

  it('finds no last successful run when there is none', async () => {
    expect(await findLastSuccessfulSyncRun(db)).toBeNull();
    await insertSyncRun(db, run('2026-11-03T10:00:00Z', { isSuccess: false, error: 'timeout' }));
    expect(await findLastSuccessfulSyncRun(db)).toBeNull();
  });
});

describe('sync_run constraints (real Postgres)', () => {
  const rejected: [string, Partial<NewSyncRunRow>, string][] = [
    [
      'a run that finishes before it starts',
      { finishedAt: new Date('2026-11-06T16:41:00Z') },
      'sync_run_finished_after_started',
    ],
    ['a negative new count', { newCount: -1 }, 'sync_run_counts_non_negative'],
    ['a negative updated count', { updatedCount: -1 }, 'sync_run_counts_non_negative'],
    ['a failed run without an error', { isSuccess: false }, 'sync_run_error_matches_result'],
    ['a successful run with an error', { error: 'boom' }, 'sync_run_error_matches_result'],
  ];

  it.each(rejected)('rejects %s', async (_label, overrides, constraint) => {
    const error = await insertSyncRun(db, run('2026-11-06T16:42:00Z', overrides)).catch(
      (e: unknown) => e,
    );
    expect(describeError(error)).toContain(constraint);
  });
});
