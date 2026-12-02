import Joi from 'joi';
import { positiveId } from './commonValidators.js';

export const createSupportRequestSchema = Joi.object({
  clientId: positiveId.required(),
  expenseId: positiveId.required(),
  reason: Joi.string().trim().min(5).max(500).required(),
});

// The client chooses how long the administrator may view the expense (1 hour to 7 days)
export const approveSchema = Joi.object({
  hours: Joi.number().integer().min(1).max(168).default(24),
});

export const accessSchema = Joi.object({
  reason: Joi.string().trim().min(5).max(500).required(),
});
