import Joi from 'joi';
import { dateString, minorAmount, positiveId } from './commonValidators.js';

// categoryId null means an overall budget across every category
export const createBudgetSchema = Joi.object({
  categoryId: positiveId.allow(null).default(null),
  amount: minorAmount.required(),
  periodStart: dateString.required(),
  periodEnd: dateString.required(),
});

export const updateBudgetSchema = Joi.object({
  amount: minorAmount,
  periodStart: dateString,
  periodEnd: dateString,
}).min(1);

export const summaryQuery = Joi.object({
  month: Joi.string().pattern(/^\d{4}-(0[1-9]|1[0-2])$/).required().messages({
    'string.pattern.base': 'month must be in YYYY-MM format',
  }),
});
