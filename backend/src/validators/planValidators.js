import Joi from 'joi';
import { positiveId, minorAmount } from './commonValidators.js';

const month = Joi.string()
  .pattern(/^\d{4}-(0[1-9]|1[0-2])$/)
  .required()
  .messages({ 'string.pattern.base': 'month must be in YYYY-MM format' });

export const questionsBody = Joi.object({
  month,
  strategy: Joi.string().valid('PRIORITY', 'RULE_50_30_20', 'CUSTOM').default('PRIORITY'),
  priority: Joi.string().valid('SAVINGS', 'BALANCED', 'LIFESTYLE').default('BALANCED'),
  customSavingsPercent: Joi.number().integer().min(0).max(60).default(20),
  customDebtPercent: Joi.number().integer().min(0).max(40).default(10),
  hasDebt: Joi.boolean().default(false),
  hasEmergencyFund: Joi.boolean().default(false),
  incomeType: Joi.string().valid('FIXED', 'VARIABLE').default('FIXED'),
  fixedBills: minorAmount.allow(0).default(0),
  savingsGoal: Joi.object({
    amount: minorAmount.required(),
    months: Joi.number().integer().min(1).max(120).required(),
  })
    .allow(null)
    .default(null),
  categoryTypes: Joi.object().pattern(/^\d+$/, Joi.string().valid('NEED', 'WANT')).default({}),
});

export const applyBody = Joi.object({
  month,
  allocations: Joi.array()
    .items(Joi.object({ categoryId: positiveId.required(), amount: minorAmount.required() }))
    .min(1)
    .max(100)
    .required(),
});