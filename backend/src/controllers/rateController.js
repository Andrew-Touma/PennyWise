import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as rateService from '../services/rateService.js';
import * as auditModels from '../models/auditModels.js';

export const getRate = asyncHandler(async (req, res) => {
  const { currency, date } = req.validated.query;
  sendSuccess(res, await rateService.getRate(currency, date));
});

export const supported = asyncHandler(async (req, res) => {
  sendSuccess(res, rateService.supportedCurrencies());
});

export const sync = asyncHandler(async (req, res) => {
  const result = await rateService.syncRates();
  await auditModels.insert({
    actorId: req.user.id,
    action: 'RATES_SYNCED',
    resourceId: result.date ?? null,
    reason: 'Manual sync',
    outcome: 'SUCCESS',
    ip: req.ip,
  });
  sendSuccess(res, result);
});
