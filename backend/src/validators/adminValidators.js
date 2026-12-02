import Joi from 'joi';

export const userListQuery = Joi.object({
  search: Joi.string().max(255),
  status: Joi.string().valid('ACTIVE', 'SUSPENDED', 'DEACTIVATED'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

export const userStatusBody = Joi.object({
  status: Joi.string().valid('ACTIVE', 'SUSPENDED', 'DEACTIVATED').required(),
  reason: Joi.string().trim().min(5).max(500).required(),
});

export const roleBody = Joi.object({
  roleName: Joi.string().trim().uppercase().max(50).required(),
  reason: Joi.string().trim().min(5).max(500).required(),
});

export const configKeyParam = Joi.object({
  key: Joi.string().pattern(/^[A-Z][A-Z0-9_]{1,99}$/).required(),
});

// version is required so two admins cannot overwrite each other's change
export const configUpdateBody = Joi.object({
  value: Joi.string().max(1000).allow('').required(),
  version: Joi.number().integer().min(1).required(),
  reason: Joi.string().trim().max(500),
});

export const auditQuery = Joi.object({
  actorId: Joi.number().integer().positive(),
  action: Joi.string().max(100),
  from: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
  to: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});
