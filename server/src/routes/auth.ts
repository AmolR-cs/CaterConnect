import { Router } from 'express';

import { loginSchema, registerSchema } from '@caterconnect/shared';

import {
  SESSION_COOKIE,
  clearedSessionCookieOptions,
  createSessionToken,
  sessionCookieOptions,
} from '../auth/tokens.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { loginRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import * as authService from '../services/authService.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    res.cookie(SESSION_COOKIE, createSessionToken({ userId: result.user.id, role: result.user.role }), sessionCookieOptions());
    res.status(201).json({ data: { user: result.user } });
  })
);

authRouter.post(
  '/login',
  loginRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.cookie(SESSION_COOKIE, createSessionToken({ userId: result.user.id, role: result.user.role }), sessionCookieOptions());
    res.json({ data: { user: result.user } });
  })
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE, clearedSessionCookieOptions());
  res.json({ data: { ok: true } });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ data: { user: req.user } });
});
