import { describe, expect, it } from 'vitest';
import type { ActivityRow } from '../db/schema.ts';
import { createActivityService } from './activity-service.ts';
import type { ActivityStore } from './activity-store.ts';

const USER = '00000000-0000-4000-8000-0000000000aa';

const row = (): ActivityRow => ({
  id: '00000000-0000-4000-8000-000000000001',
  userId: USER,
  garminId: 1,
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
  workoutVersion: 0,
  type: 'strength_training',
  rawJson: {},
});

function fakeStore(rows: ActivityRow[]): ActivityStore & { neighbourCalls: number } {
  const store = {
    neighbourCalls: 0,
    list: async () => ({ rows, total: 42 }),
    types: async () => ['running', 'strength_training'],
    metrics: async () => rows,
    find: async (userId: string, id: string) =>
      rows.find((r) => r.userId === userId && r.id === id) ?? null,
    neighbours: async () => {
      store.neighbourCalls += 1;
      return { previousId: 'newer', nextId: null };
    },
  };
  return store;
}

describe('activity service', () => {
  it('maps the stored rows to list items and keeps the total', async () => {
    const service = createActivityService(fakeStore([row()]));
    const page = await service.list(USER, { types: [], limit: 10, offset: 0 });
    expect(page.total).toBe(42);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.startLocal).toBe('2026-10-29T19:00:59');
  });

  it('maps the stored rows to metric items without the zones', async () => {
    const items = await createActivityService(fakeStore([row()])).metrics(USER, { types: [] });
    expect(items).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000001',
        type: 'strength_training',
        startLocal: '2026-10-29T19:00:59',
        durationS: 3574,
        calories: 497,
        activeCalories: 414,
        avgHr: 139,
        maxHr: 179,
        sweatLossMl: 917,
        aerobicEffect: 3.8,
        anaerobicEffect: 3,
      },
    ]);
  });

  it('passes the types through', async () => {
    expect(await createActivityService(fakeStore([])).types(USER)).toEqual([
      'running',
      'strength_training',
    ]);
  });

  it('answers null for an unknown activity without asking for neighbours', async () => {
    const store = fakeStore([]);
    expect(await createActivityService(store).find(USER, 'missing', { types: [] })).toBeNull();
    expect(store.neighbourCalls).toBe(0);
  });

  it('adds the neighbours to the detail', async () => {
    const found = row();
    const detail = await createActivityService(fakeStore([found])).find(USER, found.id, {
      types: [],
    });
    expect(detail).toMatchObject({ id: found.id, previousId: 'newer', nextId: null });
  });
});
