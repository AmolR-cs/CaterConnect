import {
  enquiryPayloadSchema,
  enquiryStatusPayloadSchema,
  negotiationNotePayloadSchema,
  quotationPayloadSchema,
} from '@caterconnect/shared';
import type { EnquiryPayload, EnquiryStatusPayload, NegotiationNotePayload, QuotationPayload } from '@caterconnect/shared';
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
      next(validationError({ id: ['Enquiry id must be a positive integer.'] }));
      return;
    }
    req.params.id = String(id);
    next();
  };
}

export const enquiriesRouter = Router();

enquiriesRouter.use(requireAuth);

enquiriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const enquiries = await enquiryService.listEnquiries(req.user!);
    res.json({ data: enquiries });
  })
);

enquiriesRouter.post(
  '/',
  validateBody(enquiryPayloadSchema),
  asyncHandler(async (req, res) => {
    const enquiry = await enquiryService.createEnquiry(req.user!.id, req.body as EnquiryPayload);
    res.status(201).json({ data: enquiry });
  })
);

enquiriesRouter.get(
  '/:id',
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const enquiry = await enquiryService.getEnquiry(req.user!, Number(req.params.id));
    res.json({ data: enquiry });
  })
);

enquiriesRouter.post(
  '/:id/status',
  parseIdParam(),
  validateBody(enquiryStatusPayloadSchema),
  asyncHandler(async (req, res) => {
    const enquiry = await enquiryService.changeEnquiryStatus(
      req.user!,
      Number(req.params.id),
      req.body as EnquiryStatusPayload
    );
    res.json({ data: enquiry });
  })
);

enquiriesRouter.post(
  '/:id/notes',
  parseIdParam(),
  validateBody(negotiationNotePayloadSchema),
  asyncHandler(async (req, res) => {
    const note = await enquiryService.addNote(
      req.user!,
      Number(req.params.id),
      req.body as NegotiationNotePayload
    );
    res.status(201).json({ data: note });
  })
);

enquiriesRouter.get(
  '/:id/quotations',
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const quotations = await enquiryService.listQuotationsForEnquiry(req.user!, Number(req.params.id));
    res.json({ data: quotations });
  })
);

enquiriesRouter.post(
  '/:id/quotations',
  parseIdParam(),
  requireRole('CATERER'),
  validateBody(quotationPayloadSchema),
  asyncHandler(async (req, res) => {
    const quotation = await enquiryService.createQuotation(
      req.user!.id,
      Number(req.params.id),
      req.body as QuotationPayload
    );
    res.status(201).json({ data: quotation });
  })
);
