import { env } from '../config/env.js';
import { runMigrations } from '../db/migrator.js';

const databaseArg = process.argv.find((arg) => arg.startsWith('--database='));
const database = databaseArg?.split('=')[1] ?? env.db.database;

runMigrations(database)
  .then((applied) => {
    if (applied.length === 0) {
      console.log(`Database "${database}" is already up to date.`);
    } else {
      console.log(`Applied ${applied.length} migration(s) to "${database}":`);
      for (const name of applied) console.log(`  - ${name}`);
    }
    process.exit(0);
  })
  .catch((error: unknown) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
