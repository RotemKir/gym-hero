import { describe, expect, it } from 'vitest';
import { formatBuildInfo } from './build-info.ts';

describe('formatBuildInfo', () => {
  it('shortens a full commit hash to seven characters', () => {
    expect(formatBuildInfo('0.2.0', '0fb3cc5a1b2c3d4e5f60718293a4b5c6d7e8f901')).toBe(
      'v0.2.0 (0fb3cc5)',
    );
  });

  it('keeps the native-run placeholders readable', () => {
    expect(formatBuildInfo('dev', 'unknown')).toBe('dev (unknown)');
  });
});
