import type { UserRole } from '@caterconnect/shared';
import type { RequestHandler } from 'express';

import { SESSION_COOKIE, verifySessionToken } from '../auth/tokens.js';
import { findUserById } from '../repositories/users.js';
import { asyncHandler, authError, forbiddenError } from './errors.js';

/** Resolves the session cookie to req.user; 401 when absent, invalid, or deactivated. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  const payload = typeof token === 'string' ? verifySessionToken(token) : null;
  if (!payload) {
    throw authError();
  }

  const user = await findUserById(payload.userId);
  if (!user || user.status === 'DEACTIVATED') {
    throw authError();
  }

  req.user = { id: user.id, role: user.role, email: user.email, fullName: user.full_name };
  next();
});

/** Restricts a route to the given roles; must run after requireAuth. */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(authError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbiddenError());
      return;
    }
    next();
  };
}
