import rateLimit from 'express-rate-limit';

import config from '../config';

const limitMessage = { success: false, message: 'Too many requests. Please try again in a moment.' };

/** Login / register / OTP endpoints: AUTH_RATE_LIMIT_PER_MIN (default 10) requests per IP per minute. */
export const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.rateLimit.authPerMinute,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: limitMessage,
});

/** Broad safety net for the whole API: 300 requests per IP per minute. */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: limitMessage,
});
