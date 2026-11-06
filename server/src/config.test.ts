import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildDatabaseUrl, loadConfig, parseConfig, parseDatabaseConfig } from './config.ts';

const validEnv = {
  PORT: '3000',
  POSTGRES_USER: 'user',
  POSTGRES_PASSWORD: 'secret',
  POSTGRES_DB: 'gym',
};

describe('parseConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    expect(parseConfig(validEnv)).toEqual({
      APP_VERSION: 'dev',
      GARMIN_API_BASE_URL: 'https://personal.connectapi.garmin.com',
      GARMIN_REQUEST_TIMEOUT_MS: 30000,
      GIT_COMMIT: 'unknown',
      NODE_ENV: 'development',
      PORT: 3000,
      POSTGRES_HOST: 'localhost',
      POSTGRES_PORT: 5432,
      POSTGRES_USER: 'user',
      POSTGRES_PASSWORD: 'secret',
      POSTGRES_DB: 'gym',
    });
  });

  it('reads the build info set by the Docker build', () => {
    expect(parseConfig({ ...validEnv, APP_VERSION: '0.2.0', GIT_COMMIT: 'abc1234' })).toMatchObject(
      {
        APP_VERSION: '0.2.0',
        GIT_COMMIT: 'abc1234',
      },
    );
  });

  it('reads the Garmin settings', () => {
    expect(
      parseConfig({
        ...validEnv,
        GARMIN_API_KEY: 'key',
        GARMIN_API_BASE_URL: 'http://localhost:9999',
        GARMIN_REQUEST_TIMEOUT_MS: '5000',
      }),
    ).toMatchObject({
      GARMIN_API_KEY: 'key',
      GARMIN_API_BASE_URL: 'http://localhost:9999',
      GARMIN_REQUEST_TIMEOUT_MS: 5000,
    });
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('treats a %s Garmin key as unset', (_label, value) => {
    expect(parseConfig({ ...validEnv, GARMIN_API_KEY: value }).GARMIN_API_KEY).toBeUndefined();
  });

  it.each(['PORT', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB'])(
    'rejects a missing %s',
    (name) => {
      const env: Record<string, string | undefined> = { ...validEnv };
      delete env[name];
      expect(() => parseConfig(env)).toThrow(name);
    },
  );

  it.each([
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['POSTGRES_PORT', 'abc'],
    ['POSTGRES_PORT', '1.5'],
    ['NODE_ENV', 'staging'],
    ['GARMIN_API_BASE_URL', 'not a url'],
    ['GARMIN_REQUEST_TIMEOUT_MS', 'abc'],
    ['GARMIN_REQUEST_TIMEOUT_MS', '10'],
  ])('rejects %s=%s', (name, value) => {
    expect(() => parseConfig({ ...validEnv, [name]: value })).toThrow(name);
  });
});

describe('buildDatabaseUrl', () => {
  it('builds a URL and URL-encodes the credentials', () => {
    const config = parseDatabaseConfig({
      ...validEnv,
      POSTGRES_USER: 'a@b',
      POSTGRES_PASSWORD: 'p:/ss',
      POSTGRES_HOST: 'db',
      POSTGRES_PORT: '5433',
    });
    expect(buildDatabaseUrl(config)).toBe('postgres://a%40b:p%3A%2Fss@db:5433/gym');
  });
});

describe('loadConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('returns the config from process.env', () => {
    for (const [name, value] of Object.entries(validEnv)) vi.stubEnv(name, value);
    expect(loadConfig().PORT).toBe(3000);
  });

  it('logs the problem and exits when the configuration is invalid', () => {
    for (const [name, value] of Object.entries(validEnv)) vi.stubEnv(name, value);
    vi.stubEnv('PORT', 'abc');
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('exit called');
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => loadConfig()).toThrow('exit called');
    expect(exit).toHaveBeenCalledWith(1);
    expect(String(log.mock.calls[0]?.[0])).toContain('PORT');
  });
});
