import type { Database } from '../db/client.ts';
import type { UserStore } from '../services/user-store.ts';
import { findLatestRunResults } from './sync-run-repository.ts';
import {
  createUser,
  deleteUser,
  findUser,
  findUserByName,
  listUsers,
  updateUser,
  userExists,
} from './user-repository.ts';

// Binds the repositories to one database, so the user service never sees SQL or a connection.
export function createUserStore(db: Database): UserStore {
  return {
    list: () => listUsers(db),
    find: (id) => findUser(db, id),
    exists: (id) => userExists(db, id),
    findByName: (name) => findUserByName(db, name),
    create: (name, garminKey) => createUser(db, name, garminKey),
    update: (id, changes) => updateUser(db, id, changes),
    remove: (id) => deleteUser(db, id),
    latestRunResults: (userId) => findLatestRunResults(db, userId),
  };
}
