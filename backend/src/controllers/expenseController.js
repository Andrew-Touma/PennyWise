import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as expenseService from '../services/expenseService.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await expenseService.listExpenses(req.user.id, req.validated.query);
  sendSuccess(res, items, 200, meta);
});

/** Send an Idempotency-Key header to make retries safe. A replayed request answers 200 instead of 201. */
export const create = asyncHandler(async (req, res) => {
  const idempotencyKey = req.get('idempotency-key') || null;
  if (idempotencyKey && idempotencyKey.length > 64) {
    throw new AppError('Idempotency-Key must be at most 64 characters', 400, 'INVALID_IDEMPOTENCY_KEY');
  }

  const { expense, alerts, replayed } = await expenseService.createExpense(req.user.id, req.body, {
    idempotencyKey,
  });
  sendSuccess(res, { expense, budgetAlerts: alerts, replayed }, replayed ? 200 : 201);
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await expenseService.getExpense(req.user.id, req.validated.params.id));
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await expenseService.updateExpense(req.user.id, req.validated.params.id, req.body),
  );
});

export const remove = asyncHandler(async (req, res) => {
  sendSuccess(res, await expenseService.deleteExpense(req.user.id, req.validated.params.id));
});

export const listDeleted = asyncHandler(async (req, res) => {
  sendSuccess(res, await expenseService.listDeleted(req.user.id));
});

export const restore = asyncHandler(async (req, res) => {
  sendSuccess(res, await expenseService.restoreExpense(req.user.id, req.validated.params.id));
});
