import Joi from 'joi';

export const idParam = Joi.object({
  id: Joi.number().integer().positive().required(),
});

// 'YYYY-MM-DD' calendar date, checked for real calendar validity
export const dateString = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .custom((value, helpers) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      return helpers.error('any.invalid');
    }
    return value;
  })
  .messages({ 'string.pattern.base': 'must be a date in YYYY-MM-DD format' });

export const currencyCode = Joi.string().length(3).uppercase();

export const positiveId = Joi.number().integer().positive();

// Money in minor units (cents): 1250 means 12.50. Capped at 100 million units.
export const minorAmount = Joi.number().integer().positive().max(10_000_000_000);
