import { afterAll, describe, expect, it } from 'vitest';
import { testDatabaseUrl } from '../../test/test-database.ts';
import { createDatabase, pingDatabase } from './client.ts';

describe('pingDatabase (real Postgres)', () => {
  const connection = createDatabase(testDatabaseUrl());
  afterAll(() => connection.close());

  it('resolves when the database is reachable', async () => {
    await expect(pingDatabase(connection.db)).resolves.toBeUndefined();
  });

  it('rejects when the database is unreachable', async () => {
    // Port 1 has no listener, so the connection is refused.
    const unreachable = createDatabase(testDatabaseUrl({ ...process.env, POSTGRES_PORT: '1' }));
    try {
      await expect(pingDatabase(unreachable.db)).rejects.toThrow();
    } finally {
      await unreachable.close();
    }
  });
});
