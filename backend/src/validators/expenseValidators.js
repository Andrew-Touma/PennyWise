import Joi from 'joi';
import { currencyCode, dateString, minorAmount, positiveId } from './commonValidators.js';

// Amounts are sent in minor units: 1250 means 12.50 in the expense's own currency
export const createExpenseSchema = Joi.object({
  amount: minorAmount.required(),
  currency: currencyCode.required(),
  categoryId: positiveId.required(),
  expenseDate: dateString.required(),
  paymentMethod: Joi.string().max(50).empty('').allow(null),
  description: Joi.string().max(500).empty('').allow(null),
  receiptId: positiveId.allow(null),
});

// version is required (optimistic locking). Changing amount, currency or date recalculates the base amount.
export const updateExpenseSchema = Joi.object({
  version: Joi.number().integer().min(0).required(),
  amount: minorAmount,
  currency: currencyCode,
  categoryId: positiveId,
  expenseDate: dateString,
  paymentMethod: Joi.string().max(50).empty('').allow(null),
  description: Joi.string().max(500).empty('').allow(null),
  receiptId: positiveId.allow(null),
}).min(2);

export const listExpensesQuery = Joi.object({
  from: dateString,
  to: dateString,
  categoryId: positiveId,
  currency: currencyCode,
  minAmount: Joi.number().integer().min(0),
  maxAmount: Joi.number().integer().min(0),
  search: Joi.string().max(100),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  sort: Joi.string().valid('date', 'amount', 'created').default('date'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
});
