import { describe, expect, it } from 'vitest';
import { nameKey, normalizeName } from './name.ts';

describe('normalizeName', () => {
  it('trims the name and collapses inner whitespace to one space', () => {
    expect(normalizeName('  Ann \t  Lee\n')).toBe('Ann Lee');
  });

  it('keeps the case', () => {
    expect(normalizeName('Bench Press')).toBe('Bench Press');
  });
});

describe('nameKey', () => {
  it('lower-cases the normalized name', () => {
    expect(nameKey('  Bench   PRESS ')).toBe('bench press');
  });

  it('is the same for names that differ only by case and spacing', () => {
    expect(nameKey('Squat  Rack')).toBe(nameKey(' squat rack'));
  });
});
