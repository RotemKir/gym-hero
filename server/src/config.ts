import { z } from 'zod';

const databaseConfigSchema = z.object({
  POSTGRES_HOST: z.string().min(1).default('localhost'),
  POSTGRES_PORT: z.coerce
    .number({ error: 'POSTGRES_PORT must be a number between 1 and 65535' })
    .int()
    .min(1)
    .max(65535)
    .default(5432),
  POSTGRES_USER: z.string().min(1),
  POSTGRES_PASSWORD: z.string().min(1),
  POSTGRES_DB: z.string().min(1),
});

const configSchema = databaseConfigSchema.extend({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce
    .number({ error: 'PORT must be a number between 1 and 65535' })
    .int()
    .min(1)
    .max(65535),
  // Set by the Docker build. Native runs keep the defaults.
  // Optional so the app starts without it, and an empty `GARMIN_API_KEY=` line counts as unset.
  // A sync then fails with a clear message.
  GARMIN_API_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().optional(),
  ),
  GARMIN_API_BASE_URL: z.url().default('https://personal.connectapi.garmin.com'),
  GARMIN_REQUEST_TIMEOUT_MS: z.coerce
    .number({ error: 'GARMIN_REQUEST_TIMEOUT_MS must be a number of milliseconds' })
    .int()
    .min(1000)
    .default(30000),
  APP_VERSION: z.string().min(1).default('dev'),
  GIT_COMMIT: z.string().min(1).default('unknown'),
});

export type Config = z.infer<typeof configSchema>;
export type DatabaseConfig = z.infer<typeof databaseConfigSchema>;

export function parseConfig(env: Record<string, string | undefined>): Config {
  return configSchema.parse(env);
}

export function parseDatabaseConfig(env: Record<string, string | undefined>): DatabaseConfig {
  return databaseConfigSchema.parse(env);
}

export function buildDatabaseUrl(config: DatabaseConfig): string {
  const user = encodeURIComponent(config.POSTGRES_USER);
  const password = encodeURIComponent(config.POSTGRES_PASSWORD);
  return `postgres://${user}:${password}@${config.POSTGRES_HOST}:${config.POSTGRES_PORT}/${config.POSTGRES_DB}`;
}

export function loadConfig(): Config {
  try {
    return parseConfig(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error(`Invalid configuration:\n${z.prettifyError(error)}`);
      process.exit(1);
    }
    throw error;
  }
}
