import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorMessage } from '../../test/helpers.ts';
import { GarminError } from './garmin-error.ts';
import { mapGarminActivity } from './map-activity.ts';

const samplePath = fileURLToPath(
  new URL('../../../docs/samples/garmin/activity-list-sample.json', import.meta.url),
);
const sample = z
  .array(z.record(z.string(), z.unknown()))
  .parse(JSON.parse(readFileSync(samplePath, 'utf8')));

const typeKeyOf = (entry: Record<string, unknown>) =>
  z.object({ typeKey: z.string() }).safeParse(entry.activityType).data?.typeKey;

function item(typeKey: string): Record<string, unknown> {
  const found = sample.find((entry) => typeKeyOf(entry) === typeKey);
  if (!found) {
    throw new Error(`The sample has no ${typeKey} activity`);
  }
  return found;
}

const minimal = {
  activityId: 7,
  activityName: 'Walk',
  startTimeGMT: '2026-10-01 06:30:00',
  startTimeLocal: '2026-10-01 08:30:00',
  activityType: { typeKey: 'walking' },
  duration: 600.4,
};

describe('mapGarminActivity with the saved strength sample', () => {
  const mapped = mapGarminActivity(item('strength_training'));

  it('maps the identity, type and times', () => {
    expect(mapped).toMatchObject({
      garminId: 24896201687,
      type: 'strength_training',
      name: 'Strength',
      startAt: new Date('2026-10-29T17:00:59.000Z'),
      startLocal: '2026-10-29 19:00:59',
    });
  });

  it('maps the duration, calories and heart rate', () => {
    expect(mapped).toMatchObject({
      durationS: 3574,
      calories: 497,
      activeCalories: 414,
      avgHr: 139,
      maxHr: 179,
    });
  });

  it('maps the heart rate zones to whole seconds', () => {
    expect(mapped).toMatchObject({
      hrZone1S: 367,
      hrZone2S: 443,
      hrZone3S: 1053,
      hrZone4S: 1363,
      hrZone5S: 346,
    });
  });

  it('maps the training effects to one decimal, and the sweat loss', () => {
    expect(mapped).toMatchObject({
      aerobicEffect: 3.8,
      anaerobicEffect: 3,
      sweatLossMl: 917,
    });
  });

  it('keeps the whole item as raw data, including the training load', () => {
    expect(mapped.rawJson).toMatchObject({
      activityId: 24896201687,
      activityTrainingLoad: 201.0184783935547,
    });
  });
});

describe('mapGarminActivity with the other saved samples', () => {
  it.each(['indoor_cardio', 'walking', 'running'])('maps a %s activity', (typeKey) => {
    const mapped = mapGarminActivity(item(typeKey));
    expect(mapped.type).toBe(typeKey);
    expect(mapped.durationS).toBeGreaterThan(0);
  });
});

describe('mapGarminActivity edge cases', () => {
  it('leaves every optional metric empty when Garmin sends none', () => {
    expect(mapGarminActivity(minimal)).toMatchObject({
      durationS: 600,
      calories: null,
      activeCalories: null,
      avgHr: null,
      maxHr: null,
      hrZone1S: null,
      hrZone5S: null,
      aerobicEffect: null,
      anaerobicEffect: null,
      sweatLossMl: null,
    });
  });

  it('stores an out-of-range value as empty instead of failing', () => {
    const mapped = mapGarminActivity({
      ...minimal,
      calories: -5,
      aerobicTrainingEffect: 7.2,
      anaerobicTrainingEffect: -1,
      hrTimeInZone_2: -30,
      waterEstimated: -1,
      averageHR: 'high',
    });
    expect(mapped).toMatchObject({
      calories: null,
      aerobicEffect: null,
      anaerobicEffect: null,
      hrZone2S: null,
      sweatLossMl: null,
      avgHr: null,
    });
  });

  it('has no active calories when the resting calories exceed the total', () => {
    expect(
      mapGarminActivity({ ...minimal, calories: 50, bmrCalories: 83 }).activeCalories,
    ).toBeNull();
  });

  it('rounds the training effects to one decimal', () => {
    const mapped = mapGarminActivity({ ...minimal, aerobicTrainingEffect: 3.84999 });
    expect(mapped.aerobicEffect).toBe(3.8);
  });

  it('removes owner fields from the raw data', () => {
    const mapped = mapGarminActivity({
      ...minimal,
      ownerId: 99,
      ownerDisplayName: 'Someone',
      ownerProfileImageUrlSmall: 'https://example.invalid/a.png',
    });
    expect(mapped.rawJson).toEqual(minimal);
  });

  it.each([
    ['a missing activity id', { ...minimal, activityId: undefined }],
    ['a non-integer activity id', { ...minimal, activityId: 'abc' }],
    ['a missing type', { ...minimal, activityType: undefined }],
    ['a missing name', { ...minimal, activityName: undefined }],
    ['a missing duration', { ...minimal, duration: undefined }],
    ['a negative duration', { ...minimal, duration: -1 }],
    ['a start time that is not a date', { ...minimal, startTimeGMT: 'soon' }],
    ['a local start time that is not a date', { ...minimal, startTimeLocal: 'soon' }],
    ['a local start time without seconds', { ...minimal, startTimeLocal: '2026-10-01 08:30' }],
    [
      'a local start time on a day that does not exist',
      { ...minimal, startTimeLocal: '2026-02-30 08:30:00' },
    ],
    [
      'a local start time with an hour above 23',
      { ...minimal, startTimeLocal: '2026-10-01 24:00:00' },
    ],
    ['a payload that is not an object', 'nope'],
  ])('rejects %s', (_label, payload) => {
    expect(() => mapGarminActivity(payload)).toThrow(GarminError);
  });

  it('names the activity in the error without echoing the payload', () => {
    let caught: unknown;
    try {
      mapGarminActivity({ ...minimal, duration: 'x', secret: 'do-not-leak' });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(GarminError);
    expect(caught).toMatchObject({ code: 'unexpected_response' });
    expect(errorMessage(caught)).toContain('7');
    expect(errorMessage(caught)).not.toContain('do-not-leak');
  });
});
