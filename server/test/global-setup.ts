import { createDatabase } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { testDatabaseUrl } from './test-database.ts';

// Runs once per test run: brings the test database to the latest migration (a no-op when already there).
export default async function setup(): Promise<void> {
  const { db, close } = createDatabase(testDatabaseUrl());
  try {
    await runMigrations(db);
  } catch (error) {
    throw new Error(
      'Could not migrate the test database. Is Postgres up (`npm run db:up`) and gym_hero_test created (`npm run db:create-databases`)?',
      { cause: error },
    );
  } finally {
    await close();
  }
}
