import Joi from 'joi';
import { currencyCode, dateString, minorAmount, positiveId } from './commonValidators.js';

export const createScheduleSchema = Joi.object({
  categoryId: positiveId.required(),
  amount: minorAmount.required(),
  currency: currencyCode.required(),
  frequency: Joi.string().valid('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY').required(),
  startDate: dateString.required(),
  endDate: dateString.allow(null),
  paymentMethod: Joi.string().max(50).empty('').allow(null),
  description: Joi.string().max(500).empty('').allow(null),
});

// Frequency, currency and start date are fixed once created, so the schedule history stays consistent
export const updateScheduleSchema = Joi.object({
  categoryId: positiveId,
  amount: minorAmount,
  endDate: dateString.allow(null),
  paymentMethod: Joi.string().max(50).empty('').allow(null),
  description: Joi.string().max(500).empty('').allow(null),
}).min(1);
