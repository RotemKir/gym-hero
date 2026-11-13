import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from './client.ts';

const connection = createDatabase(testDatabaseUrl());
afterAll(() => connection.close());

describe('activity indexes (real Postgres)', () => {
  it('indexes start_local for the date filter and has no unused start_at index', async () => {
    const result = await connection.db.execute<{ indexname: string }>(
      sql`select indexname from pg_indexes where tablename = 'activity'`,
    );
    const names = result.rows.map((row) => row.indexname);
    expect(names).toContain('activity_start_local_idx');
    expect(names).not.toContain('activity_start_at_idx');
  });
});
