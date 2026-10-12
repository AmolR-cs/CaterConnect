import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import mysql from 'mysql2/promise';

import { env } from '../config/env.js';

const MIGRATIONS_DIR = join(process.cwd(), 'migrations');

/**
 * Applies all pending .sql migrations from server/migrations to the given database,
 * in filename order, tracking applied files in schema_migrations.
 * Returns the names of migrations applied during this run.
 */
export async function runMigrations(databaseName: string): Promise<string[]> {
  if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error(`Unsafe database name: ${databaseName}`);
  }

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE \`${databaseName}\``);
    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) ENGINE = InnoDB`
    );

    const [rows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT name FROM schema_migrations'
    );
    const applied = new Set(rows.map((row) => row.name as string));

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    const executed: string[] = [];
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
      await connection.beginTransaction();
      try {
        await connection.query(sql);
        await connection.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
        await connection.commit();
        executed.push(file);
      } catch (error) {
        await connection.rollback();
        throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
      }
    }

    return executed;
  } finally {
    await connection.end();
  }
}
