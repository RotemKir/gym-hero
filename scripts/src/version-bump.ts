// Computes the version a PR must carry: the version on the base branch plus the bump implied by
// the PR title (or, without a title, by the branch's commits). Pure of the current version, so
// rerunning it is idempotent. `--check` verifies instead of writing, which is what CI runs.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  applyBump,
  bumpKindFromMessages,
  findStaleFiles,
  readVersion,
  setLockVersion,
  setPackageVersion,
  setReadmeVersion,
} from './version.ts';

const { values } = parseArgs({
  options: {
    title: { type: 'string' },
    base: { type: 'string', default: 'origin/main' },
    check: { type: 'boolean', default: false },
  },
});
const base = values.base;

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8' });
}

const messages = values.title
  ? [values.title]
  : git('log', `${base}..HEAD`, '--format=%B%x00')
      .split('\0')
      .map((message) => message.trim())
      .filter(Boolean);

const baseVersion = readVersion(git('show', `${base}:package.json`));
const kind = bumpKindFromMessages(messages);
const expected = applyBump(baseVersion, kind);

const files = { package: 'package.json', lock: 'package-lock.json', readme: 'README.md' } as const;
const current = {
  package: readFileSync(files.package, 'utf8'),
  lock: readFileSync(files.lock, 'utf8'),
  readme: readFileSync(files.readme, 'utf8'),
};

if (values.check) {
  const stale = findStaleFiles(current, expected);
  if (stale.length > 0) {
    console.error(
      `${base} is ${baseVersion} and this PR is a ${kind} bump, so the version must be ${expected}. Out of date: ${stale.join(', ')}. Run: npm run version:bump -- --title "<PR title>"`,
    );
    process.exit(1);
  }
  console.log(`Version ${expected} is correct in all three files (${baseVersion} + ${kind}).`);
} else {
  writeFileSync(files.package, setPackageVersion(current.package, expected));
  writeFileSync(files.lock, setLockVersion(current.lock, expected));
  writeFileSync(files.readme, setReadmeVersion(current.readme, expected));
  console.log(`${baseVersion} + ${kind} -> ${expected}`);
}
