import type {
  ActivityDetailResponse,
  ActivityListItem,
  ActivityMetricItem,
} from '@gym-hero/shared';
import type {
  ActivityDetailRow,
  ActivityListRow,
  ActivityMetricRow,
  Neighbours,
} from './activity-store.ts';

// Postgres returns the local start as `2026-10-29 19:00:59`.
const toLocalIso = (startLocal: string) => startLocal.replace(' ', 'T').slice(0, 19);

export function toListItem(row: ActivityListRow): ActivityListItem {
  return {
    id: row.id,
    type: row.type,
    startLocal: toLocalIso(row.startLocal),
    durationS: row.durationS,
  };
}

export function toMetricItem(row: ActivityMetricRow): ActivityMetricItem {
  return {
    ...toListItem(row),
    calories: row.calories,
    activeCalories: row.activeCalories,
    avgHr: row.avgHr,
    maxHr: row.maxHr,
    sweatLossMl: row.sweatLossMl,
    aerobicEffect: row.aerobicEffect,
    anaerobicEffect: row.anaerobicEffect,
  };
}

// Zone times are only useful as a full set, so a partial set is hidden.
function toZones(row: ActivityDetailRow): ActivityDetailResponse['hrZonesS'] {
  const { hrZone1S: z1, hrZone2S: z2, hrZone3S: z3, hrZone4S: z4, hrZone5S: z5 } = row;
  return z1 === null || z2 === null || z3 === null || z4 === null || z5 === null
    ? null
    : [z1, z2, z3, z4, z5];
}

export function toDetail(row: ActivityDetailRow & Neighbours): ActivityDetailResponse {
  return {
    ...toListItem(row),
    calories: row.calories,
    activeCalories: row.activeCalories,
    avgHr: row.avgHr,
    maxHr: row.maxHr,
    sweatLossMl: row.sweatLossMl,
    aerobicEffect: row.aerobicEffect,
    anaerobicEffect: row.anaerobicEffect,
    hrZonesS: toZones(row),
    previousId: row.previousId,
    nextId: row.nextId,
  };
}
