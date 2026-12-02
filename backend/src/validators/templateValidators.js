import Joi from 'joi';

const item = Joi.object({
  name: Joi.string().trim().min(1).max(100).required(),
  color: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).allow(null, ''),
  icon: Joi.string().trim().max(50).allow(null, ''),
});

export const templateBody = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(255).allow('', null),
  items: Joi.array()
    .items(item)
    .min(1)
    .max(100)
    .unique((a, b) => a.name.toLowerCase() === b.name.toLowerCase())
    .required(),
  reason: Joi.string().trim().min(5).max(500).required(),
});

// On update, every field is optional, but a reason is still required
export const templateUpdateBody = templateBody.fork(['name', 'items'], (schema) => schema.optional());

export const templateDeleteBody = Joi.object({
  reason: Joi.string().trim().min(5).max(500).required(),
});