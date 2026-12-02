import config from '../config/env.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as systemModel from '../models/systemModels.js';

export const getHealth = asyncHandler(async (req, res) => {
  try {
    await systemModel.pingDatabase();
  } catch {
    throw new AppError('Database is unavailable', 503, 'DATABASE_UNAVAILABLE');
  }

  sendSuccess(res, {
    status: 'ok',
    environment: config.env,
    database: 'up',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});