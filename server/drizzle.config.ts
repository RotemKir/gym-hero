import { defineConfig } from 'drizzle-kit';
import { buildDatabaseUrl, parseDatabaseConfig } from './src/config.ts';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: buildDatabaseUrl(parseDatabaseConfig(process.env)) },
});
