import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase, type NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import type { PgDatabase } from 'drizzle-orm/pg-core';
import pg from 'pg';

export type Database = NodePgDatabase;

// Fits both the pool database and a transaction handle. A transaction is a PgDatabase but not a NodePgDatabase.
export type Queryable = PgDatabase<NodePgQueryResultHKT>;

export interface DatabaseConnection {
  db: Database;
  close: () => Promise<void>;
}

export function createDatabase(databaseUrl: string): DatabaseConnection {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  // An idle connection dropped by Postgres emits `error`; unhandled, it would crash the process.
  pool.on('error', (error) => console.error('Postgres pool error:', error.message));
  return { db: drizzle(pool), close: () => pool.end() };
}

const PING_TIMEOUT_MS = 2000;

// Bounded so a hung Postgres makes the health check fail instead of hanging it.
export async function pingDatabase(db: Database, timeoutMs = PING_TIMEOUT_MS): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Database ping timed out after ${timeoutMs} ms`)),
      timeoutMs,
    );
  });
  try {
    await Promise.race([db.execute(sql`select 1`), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
