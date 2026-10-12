import rateLimit from 'express-rate-limit';

/**
 * Login-specific limiter (ARCHITECTURE.md §7): simple in-memory counter per IP.
 * Deliberately stricter than the global API limiter; store resets per process.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      },
    });
  },
});
