import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { isViolationOf, UNIQUE_VIOLATION } from '../db/postgres-error.ts';
import { appUser, type AppUserRow } from '../db/schema.ts';

export async function listUsers(db: Database): Promise<AppUserRow[]> {
  return db
    .select()
    .from(appUser)
    .orderBy(asc(sql`lower(${appUser.name})`), asc(appUser.id));
}

export async function findUser(db: Database, id: string): Promise<AppUserRow | null> {
  const [row] = await db.select().from(appUser).where(eq(appUser.id, id));
  return row ?? null;
}

// Routes check this on every request, so it reads one id and nothing else.
export async function userExists(db: Database, id: string): Promise<boolean> {
  const rows = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.id, id));
  return rows.length > 0;
}

// The case is folded in SQL on both sides, like the unique index on lower(name).
// JS toLowerCase() folds some names differently, such as a Greek final sigma.
export async function findUserByName(db: Database, name: string): Promise<AppUserRow | null> {
  const [row] = await db
    .select()
    .from(appUser)
    .where(eq(sql`lower(${appUser.name})`, sql`lower(${name})`));
  return row ?? null;
}

// Inserting a name that exists does nothing and returns null, so two requests with the same name
// never fail with a database error.
export async function createUser(
  db: Database,
  name: string,
  garminKey: string,
): Promise<AppUserRow | null> {
  const [inserted] = await db
    .insert(appUser)
    .values({ name, garminKey })
    .onConflictDoNothing()
    .returning();
  return inserted ?? null;
}

// Null for an unknown id. The service checks the name first, but another request can take it before
// this update runs. The unique index then decides, and the answer is name_taken, not an error.
export async function updateUser(
  db: Database,
  id: string,
  changes: { name?: string; garminKey?: string },
): Promise<AppUserRow | 'name_taken' | null> {
  try {
    const [row] = await db.update(appUser).set(changes).where(eq(appUser.id, id)).returning();
    return row ?? null;
  } catch (error) {
    if (isViolationOf(error, UNIQUE_VIOLATION, 'app_user_name_lower_unique')) {
      return 'name_taken';
    }
    throw error;
  }
}

export async function deleteUser(db: Database, id: string): Promise<boolean> {
  const removed = await db.delete(appUser).where(eq(appUser.id, id)).returning({ id: appUser.id });
  return removed.length > 0;
}
