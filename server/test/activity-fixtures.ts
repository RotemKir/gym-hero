import type { GarminActivityRow } from '../src/db/schema.ts';

export function activityRow(overrides: Partial<GarminActivityRow> = {}): GarminActivityRow {
  return {
    garminId: 24896201687,
    type: 'strength_training',
    name: 'Strength',
    startAt: new Date('2026-10-29T17:00:59.000Z'),
    startLocal: '2026-10-29 19:00:59',
    durationS: 3574,
    calories: 497,
    activeCalories: 414,
    avgHr: 139,
    maxHr: 179,
    hrZone1S: 367,
    hrZone2S: 443,
    hrZone3S: 1053,
    hrZone4S: 1363,
    hrZone5S: 346,
    aerobicEffect: 3.8,
    anaerobicEffect: 3,
    sweatLossMl: 917,
    rawJson: { activityId: 24896201687 },
    ...overrides,
  };
}
