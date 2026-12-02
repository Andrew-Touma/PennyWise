import config from '../config/env.js';
import AppError from '../utils/AppError.js';
import { invalidateUser } from '../utils/cache.js';
import * as incomeModels from '../models/incomeModels.js';
import * as rateService from './rateService.js';

const toIncome = (row) => ({
  id: row.id,
  source: row.source,
  amount: row.amount,
  currency: row.currency,
  convertedAmount: row.converted_amount,
  baseCurrency: config.baseCurrency,
  incomeDate: row.income_date,
  note: row.note,
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const listIncome = async (userId, { from, to }) => {
  const rows = await incomeModels.listInRange(userId, from, to);
  return rows.map(toIncome);
};

export const getIncome = async (userId, id) => {
  const row = await incomeModels.findById(userId, id);
  if (!row) throw new AppError('Income not found', 404, 'NOT_FOUND');
  return toIncome(row);
};

export const createIncome = async (userId, body) => {
  const { convertedAmount } = await rateService.convertToBase(body.amount, body.currency, body.incomeDate);
  const id = await incomeModels.insert({
    userId,
    source: body.source,
    amount: body.amount,
    currency: body.currency,
    convertedAmount,
    incomeDate: body.incomeDate,
    note: body.note,
  });
  invalidateUser(userId);
  return getIncome(userId, id);
};

export const updateIncome = async (userId, id, body) => {
  const current = await getIncome(userId, id); // 404 if missing

  const amount = body.amount ?? current.amount;
  const currency = body.currency ?? current.currency;
  const incomeDate = body.incomeDate ?? current.incomeDate;
  const { convertedAmount } = await rateService.convertToBase(amount, currency, incomeDate);

  const affected = await incomeModels.updateIfVersion(userId, id, body.version, {
    source: body.source ?? current.source,
    amount,
    currency,
    converted_amount: convertedAmount,
    income_date: incomeDate,
    note: body.note !== undefined ? body.note : current.note,
  });
  if (!affected) {
    throw new AppError('This income changed since you loaded it. Reload and try again.', 409, 'VERSION_CONFLICT');
  }
  invalidateUser(userId);
  return getIncome(userId, id);
};

export const deleteIncome = async (userId, id) => {
  const affected = await incomeModels.softDelete(userId, id);
  if (!affected) throw new AppError('Income not found', 404, 'NOT_FOUND');
  invalidateUser(userId);
  return { id, deleted: true };
};

/** Totals for a date range, plus one row per month for the charts. */
export const incomeSummary = async (userId, { from, to }) => {
  const [total, rows] = await Promise.all([
    incomeModels.totalInRange(userId, from, to),
    incomeModels.totalsByMonth(userId, from, to),
  ]);
  return {
    total,
    baseCurrency: config.baseCurrency,
    rows: rows.map((row) => ({ month: row.month, total: Number(row.total) })),
  };
};
