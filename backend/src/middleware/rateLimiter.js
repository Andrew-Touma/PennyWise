import rateLimit from 'express-rate-limit';
import AppError from '../utils/AppError.js';

export const createLimiter = ({
  windowMs,
  limit,
  message = 'Too many requests, please try again later',
}) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(message, 429, 'RATE_LIMITED')),
  });

// 300 requests per 15 minutes per IP across the whole API
export const globalLimiter = createLimiter({ windowMs: 15 * 60 * 1000, limit: 300 });