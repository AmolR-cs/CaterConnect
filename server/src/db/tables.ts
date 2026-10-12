/** All tables in a foreign-key-safe order for truncating between test runs and seed runs. */
export const ALL_TABLES = [
  'agreements',
  'negotiation_notes',
  'quotations',
  'status_history',
  'enquiries',
  'saved_caterers',
  'events',
  'caterer_service_areas',
  'caterer_cuisines',
  'caterer_event_types',
  'caterer_meal_types',
  'caterer_profiles',
  'customer_profiles',
  'users',
] as const;

/** TRUNCATE is an implicit commit in MySQL, so this cannot run inside a transaction. */
export async function truncateAllTables(
  executor: { query: (sql: string) => Promise<unknown> }
): Promise<void> {
  await executor.query('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const table of ALL_TABLES) {
      await executor.query(`TRUNCATE TABLE ${table}`);
    }
  } finally {
    await executor.query('SET FOREIGN_KEY_CHECKS = 1');
  }
}
