import AppError from '../utils/AppError.js';
import { getOrSet } from '../utils/cache.js';
import { parsePagination, pageMeta } from '../utils/pagination.js';
import * as adminModels from '../models/adminModels.js';
import * as auditModels from '../models/auditModels.js';
import * as sessionModels from '../models/sessionModels.js';

const PROTECTED_ROLE = 'ADMIN';

/** Every admin action writes a row to audit_logs with the actor, the target and the stated reason. */
const audit = (actorId, ip, action, resourceId, reason, outcome = 'SUCCESS') =>
  auditModels.insert({ actorId, action, resourceId, reason, outcome, ip });

const toUser = (row, roles = []) => ({
  id: row.id,
  email: row.email,
  status: row.status,
  isVerified: Boolean(row.is_verified),
  defaultCurrency: row.default_currency,
  roles,
  createdAt: row.created_at,
  lastLoginAt: row.last_login_at,
});

export const listUsers = async (filters) => {
  const pagination = parsePagination(
    { page: filters.page, limit: filters.limit },
    { created: 'id' },
    'created',
    'desc',
  );
  const { rows, total } = await adminModels.listUsers({ ...filters, ...pagination });
  const roles = await adminModels.rolesForUsers(rows.map((r) => r.id));
  return { items: rows.map((r) => toUser(r, roles.get(r.id) || [])), meta: pageMeta(pagination, total) };
};

export const getUser = async (id) => {
  const row = await adminModels.findUserBasic(id);
  if (!row) throw new AppError('User not found', 404, 'NOT_FOUND');
  const roles = await adminModels.rolesForUsers([id]);
  return toUser(row, roles.get(id) || []);
};

export const changeStatus = async (actor, targetId, { status, reason }, ip) => {
  if (actor.id === targetId) {
    throw new AppError('You cannot change your own account status', 400, 'SELF_ACTION_FORBIDDEN');
  }
  await getUser(targetId); // 404 if missing

  await adminModels.setStatus(targetId, status);
  if (status !== 'ACTIVE') await sessionModels.revokeAllForUser(targetId);
  await audit(actor.id, ip, 'USER_STATUS_CHANGED', targetId, `${status}: ${reason}`);
  return getUser(targetId);
};

export const grantRole = async (actor, targetId, { roleName, reason }, ip) => {
  await getUser(targetId);
  const role = await adminModels.findRoleByName(roleName);
  if (!role) throw new AppError(`Role "${roleName}" does not exist`, 400, 'UNKNOWN_ROLE');

  await adminModels.grantRole(targetId, role.id);
  await audit(actor.id, ip, 'ROLE_GRANTED', targetId, `${roleName}: ${reason}`);
  return getUser(targetId);
};

export const revokeRole = async (actor, targetId, { roleName, reason }, ip) => {
  await getUser(targetId);
  const role = await adminModels.findRoleByName(roleName);
  if (!role) throw new AppError(`Role "${roleName}" does not exist`, 400, 'UNKNOWN_ROLE');

  if (roleName === PROTECTED_ROLE && (await adminModels.userHasRole(targetId, role.id))) {
    const admins = await adminModels.countUsersWithRole(role.id);
    if (admins <= 1) {
      throw new AppError('The last active administrator cannot be removed', 409, 'LAST_ADMIN');
    }
  }

  await adminModels.revokeRole(targetId, role.id);
  await audit(actor.id, ip, 'ROLE_REVOKED', targetId, `${roleName}: ${reason}`);
  return getUser(targetId);
};

export const listAudit = async (query) => {
  const pagination = parsePagination({ page: query.page, limit: query.limit }, { created: 'created_at' }, 'created', 'desc');
  const { rows, total } = await auditModels.list({ ...query, ...pagination });
  return { items: rows, meta: pageMeta(pagination, total) };
};

export const listConfig = async () => adminModels.listConfig();

export const updateConfig = async (actor, key, { value, version, reason }, ip) => {
  const current = await adminModels.findConfig(key);
  if (!current) throw new AppError('Setting not found', 404, 'NOT_FOUND');

  const affected = await adminModels.updateConfigIfVersion(key, version, value, actor.id);
  if (affected === 0) {
    throw new AppError('This setting was changed by someone else. Reload and try again.', 409, 'VERSION_CONFLICT', [
      { field: 'version', message: `current version is ${current.version}` },
    ]);
  }
  await audit(actor.id, ip, 'CONFIG_UPDATED', key, reason ?? null);
  return adminModels.findConfig(key);
};

/** Cached for 5 minutes; contains counts only. */
export const metrics = () => getOrSet('admin:metrics', 300, () => adminModels.platformMetrics());
