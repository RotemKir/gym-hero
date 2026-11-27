import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  applyBump,
  bumpKindFromMessages,
  findStaleFiles,
  readVersion,
  setLockVersion,
  setPackageVersion,
  setReadmeVersion,
} from './version.ts';

describe('bumpKindFromMessages', () => {
  it.each([
    ['feat: add sync', 'minor'],
    ['feat(web): add footer', 'minor'],
    ['fix: handle null', 'patch'],
    ['docs: explain setup', 'patch'],
    ['chore: tidy', 'patch'],
    ['feat!: drop the old route', 'major'],
    ['fix(api)!: change the error shape', 'major'],
    ['feat: add thing\n\nBREAKING CHANGE: removes the old thing', 'major'],
    ['fix: tweak\n\nBREAKING-CHANGE: renamed', 'major'],
  ] as const)('maps "%s" to %s', (message, kind) => {
    expect(bumpKindFromMessages([message])).toBe(kind);
  });

  it('takes the largest bump across messages', () => {
    expect(bumpKindFromMessages(['fix: a', 'feat: b', 'docs: c'])).toBe('minor');
    expect(bumpKindFromMessages(['feat: a', 'fix!: b'])).toBe('major');
    expect(bumpKindFromMessages(['feat: a', 'fix: b'])).toBe('minor');
  });

  it('rejects titles that are not Conventional Commits', () => {
    expect(() => bumpKindFromMessages(['Add a thing'])).toThrow('Not a Conventional Commit');
    expect(() => bumpKindFromMessages(['feat:no space'])).toThrow('Not a Conventional Commit');
  });

  it('rejects an empty list', () => {
    expect(() => bumpKindFromMessages([])).toThrow('No commit messages');
  });
});

describe('applyBump', () => {
  it.each([
    ['0.0.0', 'minor', '0.1.0'],
    ['0.1.4', 'minor', '0.2.0'],
    ['0.1.4', 'patch', '0.1.5'],
    ['0.1.4', 'major', '0.2.0'],
    ['1.2.3', 'major', '2.0.0'],
    ['1.2.3', 'minor', '1.3.0'],
    ['1.2.3', 'patch', '1.2.4'],
  ] as const)('%s + %s = %s', (version, kind, expected) => {
    expect(applyBump(version, kind)).toBe(expected);
  });

  it('is a pure function of the base, so rerunning gives the same result', () => {
    expect(applyBump('0.3.0', 'patch')).toBe(applyBump('0.3.0', 'patch'));
  });

  it('rejects a malformed version', () => {
    expect(() => applyBump('1.2', 'patch')).toThrow('Not a SemVer version');
  });
});

describe('file rewriting', () => {
  const pkg = '{\n  "name": "gym-hero",\n  "private": true\n}\n';

  it('reads the version, defaulting to 0.0.0 when absent', () => {
    expect(readVersion(pkg)).toBe('0.0.0');
    expect(readVersion('{"name":"x","version":"1.2.3"}')).toBe('1.2.3');
  });

  it('inserts the version after the name and replaces an existing one', () => {
    const first = setPackageVersion(pkg, '0.1.0');
    expect(first).toBe('{\n  "name": "gym-hero",\n  "version": "0.1.0",\n  "private": true\n}\n');
    expect(setPackageVersion(first, '0.2.0')).toContain('"version": "0.2.0"');
    expect(setPackageVersion(first, '0.1.0')).toBe(first);
  });

  it('updates both version fields of the lockfile and is idempotent', () => {
    const lock = JSON.stringify({
      name: 'gym-hero',
      lockfileVersion: 3,
      packages: {
        '': { name: 'gym-hero', workspaces: ['a'] },
        'node_modules/x': { version: '9.9.9' },
      },
    });
    const updated = setLockVersion(lock, '0.1.0');
    const parsed = z
      .object({
        version: z.string(),
        packages: z.record(z.string(), z.object({ version: z.string() })),
      })
      .parse(JSON.parse(updated));
    expect(parsed.version).toBe('0.1.0');
    expect(parsed.packages['']?.version).toBe('0.1.0');
    expect(parsed.packages['node_modules/x']?.version).toBe('9.9.9');
    expect(setLockVersion(updated, '0.1.0')).toBe(updated);
  });

  it('rejects a lockfile without a root entry', () => {
    expect(() => setLockVersion('{"name":"x","packages":{}}', '0.1.0')).toThrow('root package');
  });

  it('rejects JSON that is not an object', () => {
    expect(() => readVersion('[]')).toThrow('not a JSON object');
  });

  it('rewrites only the marked README line', () => {
    const readme =
      '# T\n\nCurrent version: `0.0.0` <!-- version -->\n\nVersion `1.0.0` elsewhere\n';
    expect(setReadmeVersion(readme, '0.2.0')).toBe(
      '# T\n\nCurrent version: `0.2.0` <!-- version -->\n\nVersion `1.0.0` elsewhere\n',
    );
  });

  it('rejects a README without the marker', () => {
    expect(() => setReadmeVersion('# T\n', '0.1.0')).toThrow('marked version line');
  });
});

describe('findStaleFiles', () => {
  const files = (
    version: string,
    overrides: Partial<Record<'package' | 'lock' | 'readme', string>> = {},
  ) => ({
    package: `{"name":"gym-hero","version":"${version}"}`,
    lock: JSON.stringify({
      name: 'gym-hero',
      version,
      packages: { '': { name: 'gym-hero', version }, 'node_modules/x': { version: '9.9.9' } },
    }),
    readme: `# T\n\nCurrent version: \`${version}\` <!-- version -->\n`,
    ...overrides,
  });

  it('finds nothing when the three files carry the expected version', () => {
    expect(findStaleFiles(files('0.2.0'), '0.2.0')).toEqual([]);
  });

  it('names a package.json with another version', () => {
    expect(findStaleFiles(files('0.1.0'), '0.2.0')).toEqual([
      'package.json',
      'package-lock.json',
      'README.md',
    ]);
  });

  it('names only the lockfile when its top version is stale', () => {
    const stale = files('0.2.0', { lock: files('0.1.0').lock });
    expect(findStaleFiles(stale, '0.2.0')).toEqual(['package-lock.json']);
  });

  it('names the lockfile when only the root entry is stale', () => {
    const lock = JSON.stringify({
      name: 'gym-hero',
      version: '0.2.0',
      packages: { '': { name: 'gym-hero', version: '0.1.0' } },
    });
    expect(findStaleFiles(files('0.2.0', { lock }), '0.2.0')).toEqual(['package-lock.json']);
  });

  it('names the lockfile when it has no root entry', () => {
    const lock = JSON.stringify({ name: 'gym-hero', version: '0.2.0', packages: {} });
    expect(findStaleFiles(files('0.2.0', { lock }), '0.2.0')).toEqual(['package-lock.json']);
  });

  it('names only the README when its version line is stale', () => {
    const stale = files('0.2.0', { readme: files('0.1.0').readme });
    expect(findStaleFiles(stale, '0.2.0')).toEqual(['README.md']);
  });

  it('names a README without the marked line', () => {
    expect(findStaleFiles(files('0.2.0', { readme: '# T\n' }), '0.2.0')).toEqual(['README.md']);
  });
});
