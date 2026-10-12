import mysql from 'mysql2/promise';
import type { PoolConnection } from 'mysql2/promise';

import { env } from '../config/env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  connectionLimit: env.db.connectionLimit,
  charset: 'utf8mb4',
  namedPlaceholders: false,
});

/** Parameterized query helper. Never interpolate user input into the SQL string. */
export function query<T extends mysql.RowDataPacket>(
  sql: string,
  params: ReadonlyArray<string | number | boolean | null> = []
): Promise<T[]> {
  return pool.query<T[]>(sql, [...params]).then(([rows]) => rows);
}

/** Runs work inside a transaction; rolls back and rethrows on failure. */
export async function withTransaction<T>(
  work: (connection: PoolConnection) => Promise<T>
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
