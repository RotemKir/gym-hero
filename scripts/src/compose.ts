// Runs `docker compose` with the build info the image needs: `npm run compose -- up --build`.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { readVersion } from './version.ts';

const env = {
  ...process.env,
  APP_VERSION: readVersion(readFileSync('package.json', 'utf8')),
  GIT_COMMIT: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
};
const result = spawnSync('docker', ['compose', ...process.argv.slice(2)], {
  env,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
