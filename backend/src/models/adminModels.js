import { query } from '../config/db.js';

export const listUsers = async ({ search, status, limit, offset }) => {
  const where = ['deleted_at IS NULL'];
  const params = [];
  if (status) { where.push('status = ?'); params.push(status); }
  if (search) {
    where.push('email LIKE ?');
    params.push(`%${search.replace(/[%_]/g, '\\$&')}%`);
  }
  const clause = where.join(' AND ');
  const [count] = await query(`SELECT COUNT(*) AS total FROM users WHERE ${clause}`, params);
  const rows = await query(
    `SELECT id, email, status, is_verified, default_currency, created_at, last_login_at
     FROM users WHERE ${clause} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return { rows, total: count.total };
};

/** Role and right names for a set of users, in one query. */
export const rolesForUsers = async (userIds) => {
  if (!userIds.length) return new Map();
  const rows = await query(
    `SELECT ur.user_id, r.name AS role_name FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id WHERE ur.user_id IN (?)`,
    [userIds],
  );
  const map = new Map();
  rows.forEach((r) => {
    if (!map.has(r.user_id)) map.set(r.user_id, []);
    map.get(r.user_id).push(r.role_name);
  });
  return map;
};

export const findUserBasic = async (id) => {
  const rows = await query(
    'SELECT id, email, status, is_verified, default_currency, created_at, last_login_at FROM users WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return rows[0] || null;
};

export const setStatus = (id, status) =>
  query('UPDATE users SET status = ? WHERE id = ? AND deleted_at IS NULL', [status, id]);

export const findRoleByName = async (name) => {
  const rows = await query('SELECT id, name FROM roles WHERE name = ?', [name]);
  return rows[0] || null;
};

export const countUsersWithRole = async (roleId) => {
  const rows = await query(
    `SELECT COUNT(*) AS n FROM user_roles ur JOIN users u ON u.id = ur.user_id
     WHERE ur.role_id = ? AND u.deleted_at IS NULL AND u.status = 'ACTIVE'`,
    [roleId],
  );
  return rows[0].n;
};

export const userHasRole = async (userId, roleId) => {
  const rows = await query('SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = ?', [userId, roleId]);
  return rows.length > 0;
};

export const grantRole = (userId, roleId) =>
  query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [userId, roleId]);

export const revokeRole = (userId, roleId) =>
  query('DELETE FROM user_roles WHERE user_id = ? AND role_id = ?', [userId, roleId]);

export const listConfig = () =>
  query('SELECT config_key, config_value, version, updated_by, updated_at FROM system_config ORDER BY config_key');

export const findConfig = async (key) => {
  const rows = await query(
    'SELECT config_key, config_value, version, updated_by, updated_at FROM system_config WHERE config_key = ?',
    [key],
  );
  return rows[0] || null;
};

export const updateConfigIfVersion = async (key, version, value, actorId) => {
  const result = await query(
    'UPDATE system_config SET config_value = ?, version = version + 1, updated_by = ? WHERE config_key = ? AND version = ?',
    [value, actorId, key, version],
  );
  return result.affectedRows;
};

/** Anonymized platform numbers. No emails, no user ids, no category names. */
export const platformMetrics = async () => {
  const [byStatus, [recent]] = await Promise.all([
    query('SELECT status, COUNT(*) AS n FROM users WHERE deleted_at IS NULL GROUP BY status'),
    query(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE deleted_at IS NULL AND created_at >= NOW() - INTERVAL 30 DAY) AS new_users_30d,
         (SELECT COUNT(*) FROM expenses WHERE deleted_at IS NULL AND created_at >= NOW() - INTERVAL 30 DAY) AS expenses_30d,
         (SELECT COALESCE(SUM(converted_amount), 0) FROM expenses WHERE deleted_at IS NULL AND expense_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)) AS volume_30d,
         (SELECT COUNT(*) FROM budgets WHERE period_end >= CURDATE()) AS active_budgets,
         (SELECT COUNT(*) FROM expense_schedules WHERE is_active = 1) AS active_schedules`,
    ),
  ]);
  return {
    usersByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.n])),
    newUsersLast30Days: recent.new_users_30d,
    expensesLast30Days: recent.expenses_30d,
    volumeLast30DaysBaseMinor: Number(recent.volume_30d),
    activeBudgets: recent.active_budgets,
    activeSchedules: recent.active_schedules,
  };
};
