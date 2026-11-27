import type { AppUserRow } from '../db/schema.ts';

// What the user service needs from storage. The repositories bind it in `user-db-store.ts`.
export interface UserStore {
  list(): Promise<AppUserRow[]>;
  find(id: string): Promise<AppUserRow | null>;
  exists(id: string): Promise<boolean>;
  findByName(name: string): Promise<AppUserRow | null>;
  // Null when the name is taken, so two requests with one name never fail with a database error.
  create(name: string, garminKey: string): Promise<AppUserRow | null>;
  // Null for an unknown id. name_taken when another request took the name after the service checked.
  update(
    id: string,
    changes: { name?: string; garminKey?: string },
  ): Promise<AppUserRow | 'name_taken' | null>;
  remove(id: string): Promise<boolean>;
  // Whether the latest sync run of each user succeeded, or of one user when an id is given.
  latestRunResults(userId?: string): Promise<Map<string, boolean>>;
}
