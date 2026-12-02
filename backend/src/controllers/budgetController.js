import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as budgetService from '../services/budgetService.js';
import { monthRange } from '../utils/dates.js';

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await budgetService.createBudget(req.user.id, req.body), 201);
});

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await budgetService.listBudgets(req.user.id));
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await budgetService.getBudget(req.user.id, req.validated.params.id));
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, await budgetService.updateBudget(req.user.id, req.validated.params.id, req.body));
});

export const remove = asyncHandler(async (req, res) => {
  sendSuccess(res, await budgetService.deleteBudget(req.user.id, req.validated.params.id));
});

export const summary = asyncHandler(async (req, res) => {
  const month = req.validated.query.month;
  sendSuccess(res, await budgetService.monthlySummary(req.user.id, month), 200, monthRange(month));
});
