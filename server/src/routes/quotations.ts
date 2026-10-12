import { quotationActionPayloadSchema, quotationPayloadSchema } from '@caterconnect/shared';
import type { QuotationActionPayload, QuotationPayload } from '@caterconnect/shared';
import { Router } from 'express';
import type { RequestHandler } from 'express';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, validationError } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';
import * as enquiryService from '../services/enquiryService.js';

function parseIdParam(): RequestHandler {
  return (req, _res, next) => {
    const raw = req.params.id;
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1) {
      next(validationError({ id: ['Quotation id must be a positive integer.'] }));
      return;
    }
    req.params.id = String(id);
    next();
  };
}

export const quotationsRouter = Router();

quotationsRouter.use(requireAuth);

quotationsRouter.post(
  '/:id/revise',
  parseIdParam(),
  requireRole('CATERER'),
  validateBody(quotationPayloadSchema),
  asyncHandler(async (req, res) => {
    const quotation = await enquiryService.reviseQuotation(
      req.user!.id,
      Number(req.params.id),
      req.body as QuotationPayload
    );
    res.status(201).json({ data: quotation });
  })
);

quotationsRouter.post(
  '/:id/accept',
  parseIdParam(),
  requireRole('CUSTOMER'),
  validateBody(quotationActionPayloadSchema),
  asyncHandler(async (req, res) => {
    const payload = req.body as QuotationActionPayload;
    if (payload?.action && payload.action !== 'accept') {
      throw validationError({ action: ['Action must be "accept" on the accept endpoint.'] });
    }
    const result = await enquiryService.actOnQuotation(
      req.user!.id,
      Number(req.params.id),
      { action: 'accept' }
    );
    res.status(200).json({ data: result });
  })
);

quotationsRouter.post(
  '/:id/decline',
  parseIdParam(),
  requireRole('CUSTOMER'),
  validateBody(quotationActionPayloadSchema),
  asyncHandler(async (req, res) => {
    const payload = req.body as QuotationActionPayload;
    if (payload?.action && payload.action !== 'decline') {
      throw validationError({ action: ['Action must be "decline" on the decline endpoint.'] });
    }
    await enquiryService.actOnQuotation(
      req.user!.id,
      Number(req.params.id),
      { action: 'decline' }
    );
    res.status(200).json({ data: { declined: true } });
  })
);

// Convenience route under enquiries for caterers to create the first quotation.
quotationsRouter.post(
  '/',
  requireRole('CATERER'),
  validateBody(quotationPayloadSchema),
  asyncHandler(async (req, res) => {
    // This is a placeholder; actual creation is at POST /api/enquiries/:id/quotations.
    // Keeping this file focused on quotation-scoped actions only.
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Use POST /api/enquiries/:id/quotations to create a quotation.' } });
  })
);
