import type { NextFunction, Request, RequestHandler, Response } from 'express';

import { env } from '../config/env.js';

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const validationError = (details: unknown) =>
  new AppError(400, 'VALIDATION_ERROR', 'The submitted data is invalid.', details);
export const authError = () =>
  new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
export const invalidCredentialsError = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
export const forbiddenError = (message = 'You do not have permission to do that.') =>
  new AppError(403, 'FORBIDDEN', message);
export const notFoundError = (message = 'The requested resource was not found.') =>
  new AppError(404, 'NOT_FOUND', message);
export const conflictError = (message: string) => new AppError(409, 'CONFLICT', message);

/** Wraps async route handlers so rejections reach the central error handler. */
export const asyncHandler =
  (handler: RequestHandler): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found.' } });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },
    });
    return;
  }

  // Unexpected errors: log server-side, return a sanitized response.
  console.error('[unhandled]', err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProduction
        ? 'Something went wrong. Please try again.'
        : `Internal error: ${err instanceof Error ? err.message : String(err)}`,
    },
  });
}
