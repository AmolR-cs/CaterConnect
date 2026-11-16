import { eventPayloadSchema, eventQuerySchema, recommendationQuerySchema } from '@caterconnect/shared';
import type { EventPayload, EventQuery, RecommendationQuery } from '@caterconnect/shared';
import { Router } from 'express';
import type { RequestHandler } from 'express';

import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler, validationError } from '../middleware/errors.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import * as eventService from '../services/eventService.js';

function parseIdParam(): RequestHandler {
  return (req, _res, next) => {
    const raw = req.params.id;
    const id = Number(raw);
    if (!Number.isInteger(id) || id < 1) {
      next(validationError({ id: ['Event id must be a positive integer.'] }));
      return;
    }
    req.params.id = String(id);
    next();
  };
}

/** Customer-owned event CRUD and recommendations. Every route requires a signed-in customer. */
export const eventsRouter = Router();

eventsRouter.use(requireAuth);

eventsRouter.get(
  '/',
  requireRole('CUSTOMER', 'CATERER'),
  validateQuery(eventQuerySchema),
  asyncHandler(async (req, res) => {
    const events = await eventService.listEvents(req.user!.id, req.validatedQuery as EventQuery);
    res.json({ data: events });
  })
);

eventsRouter.post(
  '/',
  requireRole('CUSTOMER', 'CATERER'),
  validateBody(eventPayloadSchema),
  asyncHandler(async (req, res) => {
    const event = await eventService.createEvent(req.user!.id, req.body as EventPayload);
    res.status(201).json({ data: event });
  })
);

eventsRouter.get(
  '/:id/recommendations',
  requireRole('CUSTOMER', 'CATERER'),
  parseIdParam(),
  validateQuery(recommendationQuerySchema),
  asyncHandler(async (req, res) => {
    const result = await eventService.getRecommendations(
      req.user!.id,
      Number(req.params.id),
      req.validatedQuery as RecommendationQuery
    );
    res.json({ data: result });
  })
);

eventsRouter.get(
  '/:id',
  requireRole('CUSTOMER', 'CATERER'),
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const event = await eventService.getEvent(req.user!.id, Number(req.params.id));
    res.json({ data: event });
  })
);

eventsRouter.put(
  '/:id',
  requireRole('CUSTOMER', 'CATERER'),
  parseIdParam(),
  validateBody(eventPayloadSchema),
  asyncHandler(async (req, res) => {
    const event = await eventService.updateEvent(
      req.user!.id,
      Number(req.params.id),
      req.body as EventPayload
    );
    res.json({ data: event });
  })
);

eventsRouter.delete(
  '/:id',
  requireRole('CUSTOMER', 'CATERER'),
  parseIdParam(),
  asyncHandler(async (req, res) => {
    const result = await eventService.deleteEvent(req.user!.id, Number(req.params.id));
    res.json({ data: result });
  })
);
