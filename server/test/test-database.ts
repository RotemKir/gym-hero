import { buildDatabaseUrl, parseDatabaseConfig } from '../src/config.ts';

// One test database per parallel worker. Keep equal to TEST_DB_COUNT in db/init/01-create-databases.sh.
export const TEST_DATABASE_COUNT = 4;

// Vitest numbers its workers from 1 and sets VITEST_POOL_ID in each of them.
export function testDatabaseName(env: Record<string, string | undefined> = process.env): string {
  const poolId = Number(env.VITEST_POOL_ID ?? 1);
  if (!Number.isInteger(poolId) || poolId < 1 || poolId > TEST_DATABASE_COUNT) {
    throw new Error(
      `No test database for worker ${env.VITEST_POOL_ID}. Limit the workers to ${TEST_DATABASE_COUNT}.`,
    );
  }
  return `gym_hero_test_${poolId}`;
}

// Same host and credentials as dev, but always a test database, so tests can never touch dev data.
export function testDatabaseUrl(env: Record<string, string | undefined> = process.env): string {
  return buildDatabaseUrl(parseDatabaseConfig({ ...env, POSTGRES_DB: testDatabaseName(env) }));
}

// Used by the global setup, which migrates every worker database.
export function allTestDatabaseUrls(
  env: Record<string, string | undefined> = process.env,
): string[] {
  return Array.from({ length: TEST_DATABASE_COUNT }, (_, i) =>
    testDatabaseUrl({ ...env, VITEST_POOL_ID: String(i + 1) }),
  );
}
