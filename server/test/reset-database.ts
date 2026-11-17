import { sql } from 'drizzle-orm';
import type { Database } from '../src/db/client.ts';

// Every integration test that writes starts from empty tables, so tests never depend on each other.
export async function resetDatabase(db: Database): Promise<void> {
  await db.execute(
    sql`truncate table activity, activity_set, activity_superset, exercise, sync_run, app_user`,
  );
}
