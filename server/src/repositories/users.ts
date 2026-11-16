import type { UserRole, UserStatus } from '@caterconnect/shared';
import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

import { pool } from '../db/pool.js';

export interface UserRow extends RowDataPacket {
  id: number;
  role: UserRole;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string | null;
  status: UserStatus;
  created_at: Date;
}

type Executor = Pool | PoolConnection;

export interface CreateUserData {
  role: UserRole;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string | null;
}

export async function findUserByEmail(
  email: string,
  executor: Executor = pool
): Promise<UserRow | null> {
  const rows = await executor.query<UserRow[]>(
    'SELECT id, role, email, password_hash, full_name, phone, status, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0][0] ?? null;
}

export async function findUserById(id: number, executor: Executor = pool): Promise<UserRow | null> {
  const rows = await executor.query<UserRow[]>(
    'SELECT id, role, email, password_hash, full_name, phone, status, created_at FROM users WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0][0] ?? null;
}

export interface InsertUserResult {
  id: number;
}

/** Inserts a user plus their role-specific profile row inside the given transaction. */
export async function createUserWithProfile(
  data: CreateUserData,
  profile: { kind: 'CUSTOMER'; city: string | null } | { kind: 'CATERER'; businessName: string; baseCity: string },
  connection: PoolConnection
): Promise<InsertUserResult> {
  const [userResult] = await connection.query<import('mysql2/promise').ResultSetHeader>(
    'INSERT INTO users (role, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)',
    [data.role, data.email, data.passwordHash, data.fullName, data.phone]
  );
  const userId = userResult.insertId;

  if (profile.kind === 'CUSTOMER') {
    await connection.query('INSERT INTO customer_profiles (user_id, city) VALUES (?, ?)', [
      userId,
      profile.city,
    ]);
  } else {
    await connection.query(
      `INSERT INTO caterer_profiles (user_id, business_name, base_city, capacity_min, capacity_max)
       VALUES (?, ?, ?, NULL, NULL)`,
      [userId, profile.businessName, profile.baseCity]
    );
  }

  return { id: userId };
}

export async function setUserStatus(
  userId: number,
  status: UserStatus,
  executor: Executor = pool
): Promise<void> {
  await executor.query('UPDATE users SET status = ? WHERE id = ?', [status, userId]);
}
