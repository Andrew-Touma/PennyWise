import rateLimit from 'express-rate-limit';
import AppError from '../utils/AppError.js';

// Builds a limiter whose rejection goes through the normal error handler (same JSON shape)
export const createLimiter = ({
  windowMs,
  limit,
  message = 'Too many requests, please try again later',
  ...options
}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(message, 429, 'RATE_LIMITED')),
    ...options,
  });

// 300 requests per 15 minutes per IP across the whole API
export const globalLimiter = createLimiter({ windowMs: 15 * 60 * 1000, limit: 300 });

// 5 new accounts per hour per IP
export const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Too many accounts created from this IP, please try again in an hour',
});

// 10 failed sign-ins per 15 minutes per IP (successful sign-ins are not counted)
export const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many failed attempts, please try again in 15 minutes',
  skipSuccessfulRequests: true,
});

// 5 emails per hour per IP (resend verification, forgot password)
export const emailLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: 'Too many email requests, please try again in an hour',
});
