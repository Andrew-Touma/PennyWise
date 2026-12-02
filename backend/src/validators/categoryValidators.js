import Joi from 'joi';
import { positiveId } from './commonValidators.js';

const hexColor = Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).messages({
  'string.pattern.base': 'color must be a hex value such as #1A2B3C',
});

export const createCategorySchema = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  color: hexColor.empty('').allow(null),
  icon: Joi.string().max(50).empty('').allow(null),
  parentId: positiveId.allow(null),
});

// version is required so two edits cannot silently overwrite each other (optimistic locking)
export const updateCategorySchema = Joi.object({
  version: Joi.number().integer().min(0).required(),
  name: Joi.string().trim().min(1).max(100),
  color: hexColor.empty('').allow(null),
  icon: Joi.string().max(50).empty('').allow(null),
  parentId: positiveId.allow(null),
  archived: Joi.boolean(),
}).min(2);

export const listCategoriesQuery = Joi.object({
  tree: Joi.boolean().default(false),
  includeArchived: Joi.boolean().default(false),
});
