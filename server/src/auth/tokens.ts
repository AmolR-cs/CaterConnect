import type { SignOptions } from 'jsonwebtoken';
import jwt from 'jsonwebtoken';

import { env } from '../config/env.js';
import type { UserRole } from '@caterconnect/shared';

export const SESSION_COOKIE = 'cc_session';

export interface SessionPayload {
  userId: number;
  role: UserRole;
}

const signOptions: SignOptions = {
  expiresIn: `${env.jwt.expiresInDays}d`,
};

export function createSessionToken(payload: SessionPayload): string {
  return jwt.sign(payload, env.jwt.secret, signOptions);
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (typeof decoded === 'object' && decoded !== null && 'userId' in decoded && 'role' in decoded) {
      const { userId, role } = decoded as { userId: unknown; role: unknown };
      if (typeof userId === 'number' && typeof role === 'string') {
        return { userId, role: role as UserRole };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.isProduction,
    path: '/',
    maxAge: env.jwt.expiresInDays * 24 * 60 * 60 * 1000,
  };
}

/** Options for clearing the session cookie (no maxAge — clearCookie handles expiry). */
export function clearedSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.isProduction,
    path: '/',
  };
}
