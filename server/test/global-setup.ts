import { createDatabase } from '../src/db/client.ts';
import { runMigrations } from '../src/db/migrate.ts';
import { allTestDatabaseUrls } from './test-database.ts';

async function migrate(url: string): Promise<void> {
  const { db, close } = createDatabase(url);
  try {
    await runMigrations(db);
  } finally {
    await close();
  }
}

// Runs once per test run: brings every worker's test database to the latest migration (a no-op when already there).
export default async function setup(): Promise<void> {
  try {
    await Promise.all(allTestDatabaseUrls().map(migrate));
  } catch (error) {
    throw new Error(
      'Could not migrate the test databases. Is Postgres up (`npm run db:up`) and are they created (`npm run db:create-databases`)?',
      { cause: error },
    );
  }
}
