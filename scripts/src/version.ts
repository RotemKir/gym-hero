export type BumpKind = 'major' | 'minor' | 'patch';

const HEADER = /^(?<type>[a-z]+)(?:\([^)]*\))?(?<breaking>!)?: \S/;
const BREAKING_FOOTER = /^BREAKING[ -]CHANGE: /m;
const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;
const README_LINE = /^(Current version: `)[^`]*(` <!-- version -->)$/m;
const RANK: Record<BumpKind, number> = { patch: 0, minor: 1, major: 2 };

function kindForMessage(message: string): BumpKind {
  const match = HEADER.exec(message);
  if (!match?.groups) {
    throw new Error(`Not a Conventional Commit: "${message.split('\n')[0]}"`);
  }
  if (match.groups['breaking'] || BREAKING_FOOTER.test(message)) return 'major';
  return match.groups['type'] === 'feat' ? 'minor' : 'patch';
}

// The largest bump wins, so a branch with one feat and several fixes is a minor.
export function bumpKindFromMessages(messages: readonly string[]): BumpKind {
  if (messages.length === 0) throw new Error('No commit messages to derive a bump from');
  return messages.map(kindForMessage).reduce((a, b) => (RANK[a] >= RANK[b] ? a : b));
}

export function applyBump(version: string, kind: BumpKind): string {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`Not a SemVer version: "${version}"`);
  const [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // While on 0.x a breaking change only bumps the minor, per SemVer's initial-development rule.
  const effective = kind === 'major' && major === 0 ? 'minor' : kind;
  if (effective === 'major') return `${major + 1}.0.0`;
  if (effective === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseObject(text: string, what: string): JsonObject {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) throw new Error(`${what} is not a JSON object`);
  return value;
}

// A base without a version field is the pre-versioning state and counts as 0.0.0.
export function readVersion(packageJson: string): string {
  const { version } = parseObject(packageJson, 'package.json');
  return typeof version === 'string' ? version : '0.0.0';
}

function stringify(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}
`;
}

// Rebuilt so that `version` sits right after `name`, where npm puts it.
function withVersionAfterName(object: JsonObject, version: string): JsonObject {
  const { name, version: _old, ...rest } = object;
  return { name, version, ...rest };
}

export function setPackageVersion(packageJson: string, version: string): string {
  return stringify(withVersionAfterName(parseObject(packageJson, 'package.json'), version));
}

export function setLockVersion(lockJson: string, version: string): string {
  const lock = parseObject(lockJson, 'package-lock.json');
  const { packages } = lock;
  const root = isObject(packages) ? packages[''] : undefined;
  if (!isObject(packages) || !isObject(root)) {
    throw new Error('package-lock.json has no root package entry');
  }
  return stringify({
    ...withVersionAfterName(lock, version),
    packages: { ...packages, '': withVersionAfterName(root, version) },
  });
}

export function setReadmeVersion(readme: string, version: string): string {
  if (!README_LINE.test(readme)) throw new Error('README.md has no marked version line');
  return readme.replace(README_LINE, `$1${version}$2`);
}

export interface VersionFiles {
  package: string;
  lock: string;
  readme: string;
}

// The version on the marked README line, or undefined when there is no such line.
function readReadmeVersion(readme: string): string | undefined {
  const match = README_LINE.exec(readme);
  return match
    ? match[0].slice(match[1]?.length, match[0].length - (match[2]?.length ?? 0))
    : undefined;
}

// Both version fields of the lockfile must match, as `setLockVersion` writes both.
function lockIsAt(lockJson: string, version: string): boolean {
  const lock = parseObject(lockJson, 'package-lock.json');
  const root = isObject(lock['packages']) ? lock['packages'][''] : undefined;
  return lock['version'] === version && isObject(root) && root['version'] === version;
}

// The files that do not carry `expected`, so a check can name them. Empty when all three agree.
export function findStaleFiles(files: VersionFiles, expected: string): string[] {
  const stale: string[] = [];
  if (readVersion(files.package) !== expected) stale.push('package.json');
  if (!lockIsAt(files.lock, expected)) stale.push('package-lock.json');
  if (readReadmeVersion(files.readme) !== expected) stale.push('README.md');
  return stale;
}
