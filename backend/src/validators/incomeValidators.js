import Joi from 'joi';
import { currencyCode, dateString, minorAmount } from './commonValidators.js';

export const createIncomeSchema = Joi.object({
  source: Joi.string().trim().min(1).max(100).required(),
  amount: minorAmount.required(),
  currency: currencyCode.required(),
  incomeDate: dateString.required(),
  note: Joi.string().trim().max(500).empty('').allow(null),
});

// version is required so two edits cannot overwrite each other
export const updateIncomeSchema = Joi.object({
  version: Joi.number().integer().min(0).required(),
  source: Joi.string().trim().min(1).max(100),
  amount: minorAmount,
  currency: currencyCode,
  incomeDate: dateString,
  note: Joi.string().trim().max(500).empty('').allow(null),
}).min(2);

// Date range for the list and the monthly summary
export const incomeRangeQuery = Joi.object({
  from: dateString.required(),
  to: dateString.required(),
});