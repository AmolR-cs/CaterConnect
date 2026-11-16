import { catererProfileSchema, catererQuerySchema } from '@caterconnect/shared';
import type { CatererProfileInput, CatererQuery } from '@caterconnect/shared';
import { Router } from 'express';
import type { RequestHandler } from 'express';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, validationError } from '../middleware/errors.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import * as catererService from '../services/catererService.js';
import { uploadCatererImage, removeCatererImage } from '../services/imageUploadService.js';

function parseIdParam(): RequestHandler {
  return (req, _res, next) => {
    const raw = req.params.id;
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1) {
      next(validationError({ id: ['Caterer id must be a positive integer.'] }));
      return;
    }
    req.params.id = String(id);
    next();
  };
}

export const caterersRouter = Router();

/** Own profile: GET/PUT /api/caterers/profile — CATERER only. Registered before /:id so "profile" is never treated as an id. */
caterersRouter.get(
  '/profile',
  requireAuth,
  requireRole('CATERER'),
  asyncHandler(async (req, res) => {
    const profile = await catererService.getOwnProfile(req.user!.id);
    res.json({ data: profile });
  })
);

caterersRouter.put(
  '/profile',
  requireAuth,
  requireRole('CATERER'),
  validateBody(catererProfileSchema),
  asyncHandler(async (req, res) => {
    const profile = await catererService.updateOwnProfile(
      req.user!.id,
      req.body as CatererProfileInput
    );
    res.json({ data: profile });
  })
);

/** POST /api/caterers/profile/image — upload cover image */
caterersRouter.post(
  '/profile/image',
  requireAuth,
  requireRole('CATERER'),
  asyncHandler(async (req, res) => {
    const rawImage = req.body?.image;
    if (typeof rawImage !== 'string' || rawImage.trim() === '') {
      throw validationError({ image: ['Image payload is required.'] });
    }
    const imagePath = await uploadCatererImage(req.user!.id, rawImage);
    res.status(201).json({ data: { imagePath } });
  })
);

/** DELETE /api/caterers/profile/image — remove cover image */
caterersRouter.delete(
  '/profile/image',
  requireAuth,
  requireRole('CATERER'),
  asyncHandler(async (req, res) => {
    const profile = await catererService.getOwnProfile(req.user!.id);
    await removeCatererImage(req.user!.id, profile.imagePath);
    res.json({ data: { ok: true } });
  })
);

/** POST /api/caterers/profile/resubmit — resubmit for moderation review */
caterersRouter.post(
  '/profile/resubmit',
  requireAuth,
  requireRole('CATERER'),
  asyncHandler(async (req, res) => {
    const profile = await catererService.resubmitOwnProfile(req.user!.id);
    res.json({ data: profile });
  })
);

/** Public discovery: GET /api/caterers and GET /api/caterers/:id */
caterersRouter.get(
  '/',
  validateQuery(catererQuerySchema),
  asyncHandler(async (req, res) => {
    const result = await catererService.listCaterers(req.validatedQuery as CatererQuery);
    res.json({ data: result });
  })
);

caterersRouter.get(
  '/:id',
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const caterer = await catererService.getCaterer(Number(req.params.id));
    res.json({ data: caterer });
  })
);
