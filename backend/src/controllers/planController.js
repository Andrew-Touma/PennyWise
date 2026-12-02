import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as planService from '../services/planService.js';

export const suggest = asyncHandler(async (req, res) => {
  sendSuccess(res, await planService.suggestBudgets(req.user.id, req.body));
});

export const apply = asyncHandler(async (req, res) => {
  sendSuccess(res, await planService.applyBudgets(req.user.id, req.body));
});
