import { buildDatabaseUrl, parseDatabaseConfig } from '../src/config.ts';

export const TEST_DATABASE_NAME = 'gym_hero_test';

// Same host and credentials as dev, but always the test database, so tests can never touch dev data.
export function testDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  return buildDatabaseUrl(parseDatabaseConfig({ ...env, POSTGRES_DB: TEST_DATABASE_NAME }));
}
