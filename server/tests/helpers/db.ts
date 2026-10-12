import { pool } from '../../src/db/pool.js';
import { runMigrations } from '../../src/db/migrator.js';
import { truncateAllTables } from '../../src/db/tables.js';
import { env } from '../../src/config/env.js';

/** Applies migrations to the test database (vitest env sets DB_NAME=caterconnect_test). */
export async function prepareTestDatabase(): Promise<void> {
  await runMigrations(env.db.database);
}

/** Clears all data between tests. Must not be called inside a transaction. */
export async function resetTables(): Promise<void> {
  await truncateAllTables(pool);
}

export async function closeTestDatabase(): Promise<void> {
  await pool.end();
}
