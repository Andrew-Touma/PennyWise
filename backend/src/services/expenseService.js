import config from '../config/env.js';
import AppError from '../utils/AppError.js';
import { nowSecond } from '../utils/dates.js';
import { invalidateUser } from '../utils/cache.js';
import { parsePagination, pageMeta } from '../utils/pagination.js';
import * as expenseModels from '../models/expenseModels.js';
import * as categoryModels from '../models/categoryModels.js';
import * as mediaModels from '../models/mediaModels.js';
import * as rateService from './rateService.js';
import * as budgetService from './budgetService.js';

const SORT_COLUMNS = {
  date: 'expense_date',
  amount: 'converted_amount',
  created: 'created_at',
};

const toExpense = (row) => ({
  id: row.id,
  categoryId: row.category_id,
  scheduleId: row.schedule_id,
  amount: row.amount,
  currency: row.currency,
  convertedAmount: row.converted_amount,
  baseCurrency: config.baseCurrency,
  rateId: row.rate_id,
  expenseDate: row.expense_date,
  paymentMethod: row.payment_method,
  description: row.description,
  receiptId: row.receipt_id,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at,
});

/** The category must belong to the user and be usable (not archived, not deleted). */
const assertUsableCategory = async (userId, categoryId) => {
  const category = await categoryModels.findById(userId, categoryId);
  if (!category || category.archived) {
    throw new AppError('Category not found or not available', 400, 'INVALID_CATEGORY');
  }
};

const assertOwnedReceipt = async (userId, receiptId) => {
  if (!receiptId) return;
  const asset = await mediaModels.findOwned(userId, receiptId);
  if (!asset) throw new AppError('Receipt not found', 400, 'INVALID_RECEIPT');
};

/**
 * Creates an expense. With an idempotency key, a repeated request returns the first result
 * instead of creating a duplicate (safe retries from the browser or from the scheduler).
 */
export const createExpense = async (userId, body, { idempotencyKey = null, scheduleId = null } = {}) => {
  if (idempotencyKey) {
    const existing = await expenseModels.findByIdempotencyKey(userId, idempotencyKey);
    if (existing) return { expense: toExpense(existing), alerts: [], replayed: true };
  }

  await assertUsableCategory(userId, body.categoryId);
  await assertOwnedReceipt(userId, body.receiptId);
  const { convertedAmount, rateId } = await rateService.convertToBase(
    body.amount,
    body.currency,
    body.expenseDate,
  );

  let id;
  try {
    id = await expenseModels.insert({
      user_id: userId,
      category_id: body.categoryId,
      schedule_id: scheduleId,
      amount: body.amount,
      currency: body.currency,
      rate_id: rateId,
      converted_amount: convertedAmount,
      expense_date: body.expenseDate,
      payment_method: body.paymentMethod ?? null,
      description: body.description ?? null,
      receipt_id: body.receiptId ?? null,
      idempotency_key: idempotencyKey,
    });
  } catch (err) {
    // Two identical requests raced: the second one hits the unique key and returns the first result
    if (err.code === 'ER_DUP_ENTRY' && idempotencyKey) {
      const existing = await expenseModels.findByIdempotencyKey(userId, idempotencyKey);
      return { expense: toExpense(existing), alerts: [], replayed: true };
    }
    throw err;
  }

  invalidateUser(userId);
  const row = await expenseModels.findById(userId, id);
  const alerts = await budgetService.checkAlerts(userId, row.category_id, row.expense_date);
  return { expense: toExpense(row), alerts, replayed: false };
};

export const getExpense = async (userId, id) => {
  const row = await expenseModels.findById(userId, id);
  if (!row) throw new AppError('Expense not found', 404, 'NOT_FOUND');
  return toExpense(row);
};

export const listExpenses = async (userId, filters) => {
  const pagination = parsePagination(
    { page: filters.page, limit: filters.limit, sort: filters.sort, order: filters.order },
    SORT_COLUMNS,
    'date',
    'desc',
  );
  const { rows, total } = await expenseModels.list(userId, filters, pagination);
  return { items: rows.map(toExpense), meta: pageMeta(pagination, total) };
};

export const updateExpense = async (userId, id, body) => {
  const current = await expenseModels.findById(userId, id);
  if (!current) throw new AppError('Expense not found', 404, 'NOT_FOUND');
  const { version, ...changes } = body;

  if (changes.categoryId !== undefined) await assertUsableCategory(userId, changes.categoryId);
  if (changes.receiptId !== undefined) await assertOwnedReceipt(userId, changes.receiptId);

  const fields = {};
  if (changes.categoryId !== undefined) fields.category_id = changes.categoryId;
  if (changes.paymentMethod !== undefined) fields.payment_method = changes.paymentMethod;
  if (changes.description !== undefined) fields.description = changes.description;
  if (changes.receiptId !== undefined) fields.receipt_id = changes.receiptId;

  // Anything that changes the value in base currency means the conversion must be recalculated
  const amount = changes.amount ?? current.amount;
  const currency = changes.currency ?? current.currency;
  const expenseDate = changes.expenseDate ?? current.expense_date;
  if (changes.amount !== undefined || changes.currency !== undefined || changes.expenseDate !== undefined) {
    const { convertedAmount, rateId } = await rateService.convertToBase(amount, currency, expenseDate);
    Object.assign(fields, {
      amount,
      currency,
      expense_date: expenseDate,
      converted_amount: convertedAmount,
      rate_id: rateId,
    });
  }

  if (Object.keys(fields).length === 0) return toExpense(current);

  const affected = await expenseModels.updateIfVersion(userId, id, version, fields);
  if (affected === 0) {
    throw new AppError(
      'This expense was changed by someone else. Reload it and try again.',
      409,
      'VERSION_CONFLICT',
      [{ field: 'version', message: `current version is ${current.version}` }],
    );
  }

  invalidateUser(userId);
  return getExpense(userId, id);
};

export const deleteExpense = async (userId, id) => {
  const affected = await expenseModels.softDelete(userId, id, nowSecond());
  if (affected === 0) throw new AppError('Expense not found', 404, 'NOT_FOUND');
  invalidateUser(userId);
  return { deleted: true };
};

export const listDeleted = async (userId) => {
  const since = new Date(nowSecond().getTime() - config.recovery.days * 24 * 60 * 60 * 1000);
  const rows = await expenseModels.listDeletedSince(userId, since);
  return rows.map(toExpense);
};

export const restoreExpense = async (userId, id) => {
  const row = await expenseModels.findById(userId, id, { includeDeleted: true });
  if (!row || !row.deleted_at) throw new AppError('Expense not found', 404, 'NOT_FOUND');

  const windowStart = nowSecond().getTime() - config.recovery.days * 24 * 60 * 60 * 1000;
  if (new Date(row.deleted_at).getTime() < windowStart) {
    throw new AppError('The recovery period for this expense has ended', 410, 'RECOVERY_EXPIRED');
  }

  await assertUsableCategory(userId, row.category_id).catch(() => {
    throw new AppError('Restore or unarchive its category first', 409, 'CATEGORY_UNAVAILABLE');
  });

  const affected = await expenseModels.restore(userId, id, row.deleted_at);
  if (affected === 0) throw new AppError('Expense could not be restored', 409, 'CONFLICT');
  invalidateUser(userId);
  return getExpense(userId, id);
};
