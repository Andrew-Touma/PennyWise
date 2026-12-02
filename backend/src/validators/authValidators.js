import Joi from 'joi';

const email = Joi.string().trim().lowercase().email().max(255).required();

// bcrypt only uses the first 72 bytes, so longer passwords add nothing
const newPassword = Joi.string()
  .min(10)
  .max(72)
  .pattern(/[A-Za-z]/)
  .pattern(/\d/)
  .required()
  .messages({
    'string.min': 'Password must be at least 10 characters',
    'string.max': 'Password must be at most 72 characters',
    'string.pattern.base': 'Password must contain at least one letter and one number',
  });

const token = Joi.string().hex().length(64).required();

export const registerSchema = Joi.object({
  email,
  password: newPassword,
  defaultCurrency: Joi.string()
    .uppercase()
    .pattern(/^[A-Z]{3}$/)
    .default('USD'),
});

export const emailOnlySchema = Joi.object({ email });

export const verifyEmailSchema = Joi.object({ token });

export const loginSchema = Joi.object({
  email,
  password: Joi.string().max(72).required(),
});

export const resetPasswordSchema = Joi.object({ token, password: newPassword });

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().max(72).required(),
  newPassword: newPassword
    .invalid(Joi.ref('currentPassword'))
    .messages({ 'any.invalid': 'New password must be different from the current one' }),
});
