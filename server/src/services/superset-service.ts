import { isAdjacentRun, type Superset } from '@gym-hero/shared';
import type { Database } from '../db/client.ts';
import { findActivity } from '../repositories/activity-repository.ts';
import { listSets } from '../repositories/set-repository.ts';
import {
  deleteSuperset,
  findSetActivities,
  findSuperset,
  insertSuperset,
  replaceSupersetSets,
} from '../repositories/superset-repository.ts';

export type SupersetFailure =
  | 'activity_not_found'
  | 'superset_not_found'
  | 'set_not_found'
  | 'too_few_sets'
  | 'set_other_activity'
  | 'set_in_superset'
  | 'sets_not_adjacent';

export type SupersetResult =
  | { ok: true; superset: Superset }
  | { ok: false; failure: SupersetFailure };

export interface SupersetService {
  create(activityId: string, setIds: string[]): Promise<SupersetResult>;
  replace(activityId: string, supersetId: string, setIds: string[]): Promise<SupersetResult>;
  // Returns whether a superset was ungrouped.
  ungroup(activityId: string, supersetId: string): Promise<boolean>;
}

const fail = (failure: SupersetFailure): SupersetResult => ({ ok: false, failure });

// The failure that stops these sets from forming the superset, or null when they can.
// `ownSupersetId` is the superset being edited, whose own sets may be named again.
async function rulesBroken(
  db: Database,
  activityId: string,
  setIds: string[],
  ownSupersetId: string | null,
): Promise<SupersetFailure | null> {
  if (setIds.length < 2) {
    return 'too_few_sets';
  }
  const sets = await listSets(db, activityId);
  const inList = new Set(sets.map((set) => set.id));
  const outside = setIds.filter((id) => !inList.has(id));
  if (outside.length > 0) {
    const elsewhere = await findSetActivities(db, outside);
    return outside.every((id) => elsewhere.has(id)) ? 'set_other_activity' : 'set_not_found';
  }
  const chosen = new Set(setIds);
  const taken = sets.some(
    (set) => chosen.has(set.id) && set.supersetId !== null && set.supersetId !== ownSupersetId,
  );
  if (taken) {
    return 'set_in_superset';
  }
  const order = sets.map((set) => set.id);
  return isAdjacentRun(order, setIds) ? null : 'sets_not_adjacent';
}

export function createSupersetService(db: Database): SupersetService {
  return {
    create: (activityId, setIds) =>
      db.transaction(async (tx) => {
        if (!(await findActivity(tx, activityId))) {
          return fail('activity_not_found');
        }
        const broken = await rulesBroken(tx, activityId, setIds, null);
        if (broken) {
          return fail(broken);
        }
        const id = await insertSuperset(tx, activityId);
        await replaceSupersetSets(tx, id, setIds);
        return { ok: true, superset: { id, setIds } };
      }),
    replace: (activityId, supersetId, setIds) =>
      db.transaction(async (tx) => {
        if (!(await findSuperset(tx, activityId, supersetId))) {
          return fail('superset_not_found');
        }
        const broken = await rulesBroken(tx, activityId, setIds, supersetId);
        if (broken) {
          return fail(broken);
        }
        await replaceSupersetSets(tx, supersetId, setIds);
        return { ok: true, superset: { id: supersetId, setIds } };
      }),
    ungroup: (activityId, supersetId) => deleteSuperset(db, activityId, supersetId),
  };
}
