import Joi from 'joi';
import { currencyCode, positiveId } from './commonValidators.js';

export const scanBody = Joi.object({
  categoryId: positiveId,
  currency: currencyCode,
  paymentMethod: Joi.string().max(50).empty('').allow(null),
  description: Joi.string().max(500).empty('').allow(null),
});