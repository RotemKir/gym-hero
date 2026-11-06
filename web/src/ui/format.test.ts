import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDuration } from './format.ts';

// Built from local parts so the tests pass in any time zone.
const local = (year: number, month: number, day: number, hour: number, minute: number) =>
  new Date(year, month, day, hour, minute).toISOString();

describe('formatDateTime', () => {
  it('writes dd/mm/yyyy with a 24-hour time', () => {
    expect(formatDateTime(local(2026, 10, 6, 18, 42))).toBe('06/11/2026 18:42');
  });

  it('puts the day before the month even when the day is above 12', () => {
    expect(formatDateTime(local(2026, 11, 25, 9, 30))).toBe('25/12/2026 09:30');
  });

  it('pads single digits and uses midnight as 00:00', () => {
    expect(formatDateTime(local(2026, 0, 5, 0, 7))).toBe('05/01/2026 00:07');
  });

  it('never writes a relative day', () => {
    expect(formatDateTime(new Date().toISOString())).toMatch(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  });
});

describe('formatDuration', () => {
  const start = '2026-11-06T16:00:00.000Z';
  const after = (milliseconds: number) => new Date(Date.parse(start) + milliseconds).toISOString();

  it.each([
    [0, '0 s'],
    [4, '4 s'],
    [59, '59 s'],
    [60, '1 min'],
    [65, '1 min 5 s'],
    [3600, '60 min'],
  ])('formats %i seconds as %s', (seconds, expected) => {
    expect(formatDuration(start, after(seconds * 1000))).toBe(expected);
  });

  it('rounds to whole seconds', () => {
    expect(formatDuration(start, after(4400))).toBe('4 s');
  });
});
