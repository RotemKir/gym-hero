import { buildApp } from './app.ts';
import { buildDatabaseUrl, loadConfig } from './config.ts';
import { createDatabase, pingDatabase } from './db/client.ts';

const config = loadConfig();
const { db, close } = createDatabase(buildDatabaseUrl(config));
// Fail fast if Postgres is unreachable instead of at the first request.
await pingDatabase(db);

const app = buildApp(db);
app.addHook('onClose', close);

await app.listen({ port: config.PORT, host: '0.0.0.0' });
