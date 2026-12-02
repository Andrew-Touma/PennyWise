import config from '../config/env.js';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';

const MYSQL_ERRORS = {
  ER_DUP_ENTRY: ['A record with the same unique value already exists', 409, 'DUPLICATE_ENTRY'],
  ER_NO_REFERENCED_ROW_2: ['A referenced record does not exist', 400, 'INVALID_REFERENCE'],
  ER_ROW_IS_REFERENCED_2: ['This record is still used by other data', 409, 'RECORD_IN_USE'],
};

/** Turns known library and database errors into AppErrors. Returns null for unknown errors. */
const normalizeError = (err) => {
  if (err instanceof AppError) return err;
  if (MYSQL_ERRORS[err.code]) return new AppError(...MYSQL_ERRORS[err.code]);
  if (err.type === 'entity.parse.failed') {
    return new AppError('Malformed JSON body', 400, 'INVALID_JSON');
  }
  if (err.type === 'entity.too.large') {
    return new AppError('Request body is too large', 413, 'PAYLOAD_TOO_LARGE');
  }
  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError('File is larger than the allowed size', 413, 'FILE_TOO_LARGE');
    }
    return new AppError(`Upload rejected: ${err.message}`, 400, 'UPLOAD_ERROR');
  }
  return null;
};

export const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const known = normalizeError(err);
  const statusCode = known ? known.statusCode : 500;
  const code = known ? known.code : 'INTERNAL_ERROR';

  let message;
  if (known) message = known.message;
  else if (config.isProd) message = 'Internal server error';
  else message = err.message;

  const logMeta = { method: req.method, url: req.originalUrl, statusCode, code };
  if (statusCode >= 500) {
    logger.error(err.message, { ...logMeta, stack: err.stack });
  } else {
    logger.warn(message, logMeta);
  }

  const body = { success: false, error: { code, message } };
  if (known && known.details) body.error.details = known.details;
  if (!known && !config.isProd) body.error.stack = err.stack;

  return res.status(statusCode).json(body);
};
