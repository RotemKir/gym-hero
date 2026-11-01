import { afterAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase } from './client.ts';
import { runMigrations } from './migrate.ts';

describe('runMigrations (real Postgres)', () => {
  const connection = createDatabase(testDatabaseUrl());
  afterAll(() => connection.close());

  it('is idempotent: running again on a migrated database succeeds', async () => {
    await expect(runMigrations(connection.db)).resolves.toBeUndefined();
    await expect(runMigrations(connection.db)).resolves.toBeUndefined();
  });
});
