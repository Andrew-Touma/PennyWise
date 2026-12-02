import config from '../config/env.js';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';
import { getOrSet, invalidateUser } from '../utils/cache.js';
import { monthRange } from '../utils/dates.js';
import * as budgetModels from '../models/budgetModels.js';
import * as categoryModels from '../models/categoryModels.js';

/**
 * Calculation engine. Everything is integer minor units; the only division is the percentage.
 * States: OK below the warning threshold, WARNING at or above it (80% by default), EXCEEDED above 100%.
 */
export const calculateStatus = (amount, spent) => {
  const percentUsed = amount > 0 ? Math.round((spent / amount) * 10000) / 100 : 0;
  let status = 'OK';
  if (spent > amount) status = 'EXCEEDED';
  else if (percentUsed >= config.budget.warnPercent) status = 'WARNING';
  return { remaining: amount - spent, percentUsed, status };
};

const withStatus = async (userId, row) => {
  const spent = await budgetModels.sumSpent(
    userId,
    row.category_id,
    row.period_start,
    row.period_end,
  );
  return {
    id: row.id,
    categoryId: row.category_id,
    amount: row.amount,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    spent,
    ...calculateStatus(row.amount, spent),
  };
};

const assertValidPeriod = (start, end) => {
  if (end < start) throw new AppError('periodEnd must be on or after periodStart', 400, 'INVALID_PERIOD');
};

const assertNoOverlap = async (userId, categoryId, start, end, excludeId = 0) => {
  const overlapping = await budgetModels.findOverlapping(userId, categoryId ?? null, start, end, excludeId);
  if (overlapping.length) {
    throw new AppError(
      'Another budget for this scope already covers part of this period',
      409,
      'BUDGET_OVERLAP',
    );
  }
};

const assertOwnedCategory = async (userId, categoryId) => {
  if (categoryId === null || categoryId === undefined) return;
  const category = await categoryModels.findById(userId, categoryId);
  if (!category) throw new AppError('Category not found', 400, 'INVALID_CATEGORY');
};

export const createBudget = async (userId, body) => {
  assertValidPeriod(body.periodStart, body.periodEnd);
  await assertOwnedCategory(userId, body.categoryId);
  await assertNoOverlap(userId, body.categoryId, body.periodStart, body.periodEnd);

  const id = await budgetModels.insert({ userId, ...body });
  invalidateUser(userId);
  return getBudget(userId, id);
};

export const getBudget = async (userId, id) => {
  const row = await budgetModels.findById(userId, id);
  if (!row) throw new AppError('Budget not found', 404, 'NOT_FOUND');
  return withStatus(userId, row);
};

export const listBudgets = async (userId) => {
  const rows = await budgetModels.listByUser(userId);
  return Promise.all(rows.map((row) => withStatus(userId, row)));
};

export const updateBudget = async (userId, id, body) => {
  const current = await budgetModels.findById(userId, id);
  if (!current) throw new AppError('Budget not found', 404, 'NOT_FOUND');

  const start = body.periodStart ?? current.period_start;
  const end = body.periodEnd ?? current.period_end;
  assertValidPeriod(start, end);
  await assertNoOverlap(userId, current.category_id, start, end, id);

  const fields = {};
  if (body.amount !== undefined) fields.amount = body.amount;
  if (body.periodStart !== undefined) fields.period_start = body.periodStart;
  if (body.periodEnd !== undefined) fields.period_end = body.periodEnd;

  await budgetModels.update(userId, id, fields);
  invalidateUser(userId);
  return getBudget(userId, id);
};

export const deleteBudget = async (userId, id) => {
  const result = await budgetModels.remove(userId, id);
  if (result.affectedRows === 0) throw new AppError('Budget not found', 404, 'NOT_FOUND');
  invalidateUser(userId);
  return { deleted: true };
};

/** Totals for one month (cached for 60 seconds per user). */
export const monthlySummary = (userId, yearMonth) =>
  getOrSet(`u:${userId}:summary:${yearMonth}`, 60, async () => {
    const { start, end } = monthRange(yearMonth);
    const budgets = (await budgetModels.listByUser(userId)).filter(
      (b) => b.period_start <= end && b.period_end >= start,
    );
    const budgetViews = await Promise.all(budgets.map((b) => withStatus(userId, b)));
    const totalSpent = await budgetModels.sumSpent(userId, null, start, end);
    return { month: yearMonth, totalSpent, budgets: budgetViews };
  });

/**
 * Called after each expense is saved. Returns the budgets that reached the warning or exceeded state,
 * and writes a log line for each one.
 */
export const checkAlerts = async (userId, categoryId, date) => {
  const budgets = await budgetModels.findCoveringDate(userId, categoryId, date);
  const alerts = [];

  for (const row of budgets) {
    const view = await withStatus(userId, row);
    if (view.status === 'OK') continue;
    alerts.push({
      budgetId: view.id,
      categoryId: view.categoryId,
      status: view.status,
      percentUsed: view.percentUsed,
      remaining: view.remaining,
    });
    logger.warn('Budget threshold reached', { userId, budgetId: view.id, status: view.status, percentUsed: view.percentUsed });
  }
  return alerts;
};
