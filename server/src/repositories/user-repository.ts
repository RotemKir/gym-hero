import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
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

export async function findUserByName(db: Database, name: string): Promise<AppUserRow | null> {
  const [row] = await db
    .select()
    .from(appUser)
    .where(eq(sql`lower(${appUser.name})`, name.toLowerCase()));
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

export async function updateUser(
  db: Database,
  id: string,
  changes: { name?: string; garminKey?: string },
): Promise<AppUserRow | null> {
  const [row] = await db.update(appUser).set(changes).where(eq(appUser.id, id)).returning();
  return row ?? null;
}

export async function deleteUser(db: Database, id: string): Promise<boolean> {
  const removed = await db.delete(appUser).where(eq(appUser.id, id)).returning({ id: appUser.id });
  return removed.length > 0;
}
