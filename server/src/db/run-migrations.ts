import { buildDatabaseUrl, loadConfig } from '../config.ts';
import { createDatabase } from './client.ts';
import { runMigrations } from './migrate.ts';

const { db, close } = createDatabase(buildDatabaseUrl(loadConfig()));
try {
  await runMigrations(db);
  console.log('Migrations applied');
} finally {
  await close();
}
