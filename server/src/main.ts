import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.ts';
import { buildDatabaseUrl, loadConfig } from './config.ts';
import { createDatabase, pingDatabase } from './db/client.ts';
import { createGarminClient } from './garmin/garmin-client.ts';
import { runMigrations } from './db/migrate.ts';

const config = loadConfig();
const { db, close } = createDatabase(buildDatabaseUrl(config));
// Fail fast if Postgres is unreachable instead of at the first request.
await pingDatabase(db);
// Single user, single instance: migrating on start is safe and keeps `docker compose up` hands-free.
await runMigrations(db);

const webRoot = fileURLToPath(new URL('../../web/dist', import.meta.url));
const app = buildApp(db, {
  webRoot: existsSync(webRoot) ? webRoot : undefined,
  buildInfo: { version: config.APP_VERSION, commit: config.GIT_COMMIT },
  garmin: createGarminClient({
    apiKey: config.GARMIN_API_KEY,
    baseUrl: config.GARMIN_API_BASE_URL,
    timeoutMs: config.GARMIN_REQUEST_TIMEOUT_MS,
  }),
});
app.addHook('onClose', close);

await app.listen({ port: config.PORT, host: '0.0.0.0' });

// Node is PID 1 in the container, where an unhandled SIGTERM is ignored; without this `docker compose stop` waits and then kills.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    app.log.info({ signal }, 'shutting down');
    app.close().then(
      () => process.exit(0),
      (error: unknown) => {
        app.log.error(error, 'shutdown failed');
        process.exit(1);
      },
    );
  });
}
