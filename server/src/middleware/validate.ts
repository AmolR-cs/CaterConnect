import type { ZodTypeAny } from 'zod';
import type { RequestHandler } from 'express';

import { validationError } from './errors.js';

/** Validates req.body against a zod schema; replaces it with the parsed value on success. */
export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(validationError(result.error.flatten()));
      return;
    }
    req.body = result.data;
    next();
  };
}

/**
 * Validates the query string against a zod schema. Express 5 exposes req.query
 * as a getter-only property, so the parsed value is stored on req.validatedQuery.
 */
export function validateQuery(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(validationError(result.error.flatten()));
      return;
    }
    req.validatedQuery = result.data;
    next();
  };
}
