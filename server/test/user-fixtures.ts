import type { Database } from '../src/db/client.ts';
import { appUser } from '../src/db/schema.ts';

// A saved user and its id. The key is fake and only needs to be non-empty.
export async function insertUser(
  db: Database,
  name = 'Alex',
  garminKey = 'key-alex',
): Promise<string> {
  const [row] = await db.insert(appUser).values({ name, garminKey }).returning({ id: appUser.id });
  if (!row) {
    throw new Error('Inserting a user returned no row');
  }
  return row.id;
}
