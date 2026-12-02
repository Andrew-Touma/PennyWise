import AppError from '../utils/AppError.js';

/**
 * Validates req.body (default), req.query or req.params against a Joi schema.
 * stripUnknown removes fields the schema does not list, so a client cannot inject "role" or "userId".
 * Cleaned values: body replaces req.body, other sources go to req.validated[source].
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const input = req[source] ?? {};
  const { error, value } = schema.validate(input, { abortEarly: false, stripUnknown: true });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/"/g, ''),
    }));
    return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
  }

  if (source === 'body') req.body = value;
  else req.validated = { ...req.validated, [source]: value };
  next();
};

export default validate;
