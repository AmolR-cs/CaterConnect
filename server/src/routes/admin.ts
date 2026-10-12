import {
  adminCatererQuerySchema,
  adminUserQuerySchema,
  adminUserStatusPayloadSchema,
  moderationActionPayloadSchema,
  type AdminCatererQuery,
  type AdminUserQuery,
  type AdminUserStatusPayload,
  type ModerationActionPayload,
} from '@caterconnect/shared';
import { Router } from 'express';
import type { RequestHandler } from 'express';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, validationError } from '../middleware/errors.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import * as adminService from '../services/adminService.js';

function parseIdParam(paramName = 'id'): RequestHandler {
  return (req, _res, next) => {
    const raw = req.params[paramName];
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1) {
      next(validationError({ [paramName]: ['Identifier must be a positive integer.'] }));
      return;
    }
    req.params[paramName] = String(id);
    next();
  };
}

export const adminRouter = Router();

// Strictly enforce Admin authorization across all /api/admin/* endpoints
adminRouter.use(requireAuth);
adminRouter.use(requireRole('ADMIN'));

/** GET /api/admin/stats — real counts of users, events, enquiries, quotes, agreements, and moderation */
adminRouter.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const stats = await adminService.fetchPlatformStats();
    res.json({ data: stats });
  })
);

/** GET /api/admin/caterers?status= — lists caterer profiles for review */
adminRouter.get(
  '/caterers',
  validateQuery(adminCatererQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as AdminCatererQuery | undefined;
    const caterers = await adminService.listCaterersForModeration(query?.status);
    res.json({ data: caterers });
  })
);

/** GET /api/admin/caterers/:id — full profile details and moderation audit history */
adminRouter.get(
  '/caterers/:id',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const caterer = await adminService.getCatererModerationDetail(Number(req.params.id));
    res.json({ data: caterer });
  })
);

/** POST /api/admin/caterers/:id/status — transition moderation status */
adminRouter.post(
  '/caterers/:id/status',
  parseIdParam('id'),
  validateBody(moderationActionPayloadSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as ModerationActionPayload;
    const updated = await adminService.transitionCatererModeration(
      Number(req.params.id),
      body.status,
      body.reason,
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** POST /api/admin/caterers/:id/approve */
adminRouter.post(
  '/caterers/:id/approve',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const updated = await adminService.transitionCatererModeration(
      Number(req.params.id),
      'APPROVED',
      reason,
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** POST /api/admin/caterers/:id/suspend */
adminRouter.post(
  '/caterers/:id/suspend',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const updated = await adminService.transitionCatererModeration(
      Number(req.params.id),
      'SUSPENDED',
      reason,
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** POST /api/admin/caterers/:id/reinstate */
adminRouter.post(
  '/caterers/:id/reinstate',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const updated = await adminService.transitionCatererModeration(
      Number(req.params.id),
      'APPROVED',
      reason,
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** GET /api/admin/users?role= — list users */
adminRouter.get(
  '/users',
  validateQuery(adminUserQuerySchema),
  asyncHandler(async (req, res) => {
    const query = req.validatedQuery as AdminUserQuery | undefined;
    const users = await adminService.listUsers(query?.role);
    res.json({ data: users });
  })
);

/** POST /api/admin/users/:id/status — activate / deactivate user */
adminRouter.post(
  '/users/:id/status',
  parseIdParam('id'),
  validateBody(adminUserStatusPayloadSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as AdminUserStatusPayload;
    const updated = await adminService.changeUserStatus(
      Number(req.params.id),
      body.status,
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** POST /api/admin/users/:id/deactivate */
adminRouter.post(
  '/users/:id/deactivate',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const updated = await adminService.changeUserStatus(
      Number(req.params.id),
      'DEACTIVATED',
      req.user!.id
    );
    res.json({ data: updated });
  })
);

/** POST /api/admin/users/:id/activate */
adminRouter.post(
  '/users/:id/activate',
  parseIdParam('id'),
  asyncHandler(async (req, res) => {
    const updated = await adminService.changeUserStatus(
      Number(req.params.id),
      'ACTIVE',
      req.user!.id
    );
    res.json({ data: updated });
  })
);
