// Runs `docker compose` with the build info the image needs: `npm run compose -- up --build`.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readVersion, setLockVersion, setPackageVersion } from './version.ts';

// Every PR bumps the version, which would invalidate the install layers of the image on each build.
// The install stages read these copies, where the version is fixed, so the layers stay cached.
const MANIFEST_VERSION = '0.0.0';
const manifestsDir = join('node_modules', '.cache', 'docker-manifests');
mkdirSync(manifestsDir, { recursive: true });
const packageJson = readFileSync('package.json', 'utf8');
writeFileSync(join(manifestsDir, 'package.json'), setPackageVersion(packageJson, MANIFEST_VERSION));
writeFileSync(
  join(manifestsDir, 'package-lock.json'),
  setLockVersion(readFileSync('package-lock.json', 'utf8'), MANIFEST_VERSION),
);
copyFileSync('.npmrc', join(manifestsDir, '.npmrc'));

const env = {
  ...process.env,
  APP_VERSION: readVersion(packageJson),
  GIT_COMMIT: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  MANIFESTS_DIR: manifestsDir,
};
const result = spawnSync('docker', ['compose', ...process.argv.slice(2)], {
  env,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
