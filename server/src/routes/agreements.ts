import { agreementCancelPayloadSchema } from '@caterconnect/shared';
import type { AgreementCancelPayload } from '@caterconnect/shared';
import { Router } from 'express';
import type { RequestHandler } from 'express';

import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, validationError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import * as agreementService from '../services/agreementService.js';

function parseIdParam(): RequestHandler {
  return (req, _res, next) => {
    const raw = req.params.id;
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1) {
      next(validationError({ id: ['Agreement id must be a positive integer.'] }));
      return;
    }
    req.params.id = String(id);
    next();
  };
}

export const agreementsRouter = Router();

agreementsRouter.use(requireAuth);

agreementsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const agreements = await agreementService.listAgreements(req.user!);
    res.json({ data: agreements });
  })
);

agreementsRouter.get(
  '/:id',
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const agreement = await agreementService.getAgreement(req.user!, Number(req.params.id));
    res.json({ data: agreement });
  })
);

agreementsRouter.post(
  '/:id/cancel',
  parseIdParam(),
  validateBody(agreementCancelPayloadSchema),
  asyncHandler(async (req, res) => {
    const agreement = await agreementService.cancelAcceptedAgreement(
      req.user!,
      Number(req.params.id),
      req.body as AgreementCancelPayload
    );
    res.json({ data: agreement });
  })
);
