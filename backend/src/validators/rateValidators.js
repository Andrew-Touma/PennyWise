import Joi from 'joi';
import { currencyCode, dateString } from './commonValidators.js';

export const rateQuery = Joi.object({
  currency: currencyCode.required(),
  date: dateString.required(),
});
