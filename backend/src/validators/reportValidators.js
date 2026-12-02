import Joi from 'joi';
import { dateString } from './commonValidators.js';

export const reportQuery = Joi.object({
  from: dateString.required(),
  to: dateString.required(),
  groupBy: Joi.string().valid('category', 'month').default('category'),
});

export const exportQuery = Joi.object({
  from: dateString.required(),
  to: dateString.required(),
});
