import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from './client.ts';

const connection = createDatabase(testDatabaseUrl());
afterAll(() => connection.close());

async function indexNames(table: string): Promise<string[]> {
  const result = await connection.db.execute<{ indexname: string }>(
    sql`select indexname from pg_indexes where tablename = ${table}`,
  );
  return result.rows.map((row) => row.indexname);
}

describe('activity indexes (real Postgres)', () => {
  it('indexes the user and local start for the lists and has no unused start_at index', async () => {
    const names = await indexNames('activity');
    expect(names).toContain('activity_user_start_local_idx');
    expect(names).not.toContain('activity_start_local_idx');
    expect(names).not.toContain('activity_start_at_idx');
  });

  it('makes the Garmin id unique per user and not across users', async () => {
    const names = await indexNames('activity');
    expect(names).toContain('activity_user_garmin_id_unique');
    expect(names).not.toContain('activity_garmin_id_unique');
  });

  it('indexes the sync runs by user and start time', async () => {
    const names = await indexNames('sync_run');
    expect(names).toContain('sync_run_user_started_at_idx');
    expect(names).not.toContain('sync_run_started_at_idx');
  });
});
