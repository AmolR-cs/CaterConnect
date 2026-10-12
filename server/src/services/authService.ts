import type { LoginInput, RegisterInput } from '@caterconnect/shared';
import type { PoolConnection } from 'mysql2/promise';

import { hashPassword, verifyPassword } from '../auth/password.js';
import { withTransaction } from '../db/pool.js';
import { AppError, conflictError, invalidCredentialsError } from '../middleware/errors.js';
import { createUserWithProfile, findUserByEmail, type UserRow } from '../repositories/users.js';
import type { SessionUser } from '../types/express.js';

export interface AuthResult {
  user: SessionUser;
}

function toSessionUser(row: UserRow): SessionUser {
  return { id: row.id, role: row.role, email: row.email, fullName: row.full_name };
}

const isDuplicateEmailError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'ER_DUP_ENTRY';

export async function register(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await withTransaction(async (connection: PoolConnection) => {
      const { id } = await createUserWithProfile(
        {
          role: input.role,
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          phone: input.phone ? input.phone : null,
        },
        input.role === 'CATERER'
          ? {
              kind: 'CATERER',
              businessName: input.businessName as string,
              baseCity: input.baseCity as string,
            }
          : { kind: 'CUSTOMER', city: null },
        connection
      );
      return { id, role: input.role, email: input.email, fullName: input.fullName };
    });
    return { user };
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      throw conflictError('An account with this email already exists.');
    }
    throw error;
  }
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await findUserByEmail(input.email);
  if (!user) {
    // Burn a comparable bcrypt cost so unknown emails are not distinguishable by response timing.
    await hashPassword('timing-equalizer-not-a-real-password');
    throw invalidCredentialsError();
  }

  const passwordOk = await verifyPassword(input.password, user.password_hash);
  if (!passwordOk) {
    throw invalidCredentialsError();
  }

  if (user.status === 'DEACTIVATED') {
    throw new AppError(
      403,
      'ACCOUNT_DEACTIVATED',
      'This account has been deactivated. Contact support for help.'
    );
  }

  return { user: toSessionUser(user) };
}
