import { query, withTransaction } from '../config/db.js';

/** For login: includes the password hash and whether the account is currently locked. */
export const findByEmail = async (email) => {
  const rows = await query(
    `SELECT id, email, password_hash, status, is_verified, locked_until,
            (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
     FROM users WHERE email = ? AND deleted_at IS NULL`,
    [email],
  );
  return rows[0] || null;
};

export const findById = async (id) => {
  const rows = await query(
    'SELECT id, email, status, is_verified FROM users WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return rows[0] || null;
};

export const findPasswordHash = async (id) => {
  const rows = await query(
    'SELECT password_hash FROM users WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return rows[0] ? rows[0].password_hash : null;
};

/** The user plus their roles and rights. This object becomes req.user. */
export const findAuthContext = async (id) => {
  const [users, grants] = await Promise.all([
    query(
      `SELECT id, email, status, is_verified, default_currency
       FROM users WHERE id = ? AND deleted_at IS NULL`,
      [id],
    ),
    query(
      `SELECT 'role' AS kind, r.name AS value
       FROM user_roles ur JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ?
       UNION
       SELECT 'right' AS kind, rt.code AS value
       FROM user_roles ur
       JOIN role_rights rr ON rr.role_id = ur.role_id
       JOIN rights rt ON rt.id = rr.right_id
       WHERE ur.user_id = ?`,
      [id, id],
    ),
  ]);

  const user = users[0];
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    status: user.status,
    isVerified: Boolean(user.is_verified),
    defaultCurrency: user.default_currency,
    roles: grants.filter((g) => g.kind === 'role').map((g) => g.value),
    rights: grants.filter((g) => g.kind === 'right').map((g) => g.value),
  };
};

/** Creates the user and assigns the role in one transaction. Both succeed or neither does. */
export const createWithRole = ({ email, passwordHash, defaultCurrency, roleName }) =>
  withTransaction(async (conn) => {
    const [result] = await conn.query(
      'INSERT INTO users (email, password_hash, default_currency) VALUES (?, ?, ?)',
      [email, passwordHash, defaultCurrency],
    );
    const [roles] = await conn.query('SELECT id FROM roles WHERE name = ?', [roleName]);
    if (!roles.length) {
      throw new Error(`Role "${roleName}" does not exist. Run database/schema.sql.`);
    }
    await conn.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [
      result.insertId,
      roles[0].id,
    ]);
    return result.insertId;
  });

export const markVerified = async (id) => {
  await query('UPDATE users SET is_verified = 1 WHERE id = ?', [id]);
};

/** Also clears any lockout, because the owner just proved control of the account. */
export const updatePassword = async (id, passwordHash) => {
  await query(
    'UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL WHERE id = ?',
    [passwordHash, id],
  );
};

export const registerFailedLogin = async (id, maxAttempts, lockMinutes) => {
  await query('UPDATE users SET failed_login_attempts = failed_login_attempts + 1 WHERE id = ?', [
    id,
  ]);
  await query(
    `UPDATE users SET locked_until = DATE_ADD(NOW(), INTERVAL ? MINUTE)
     WHERE id = ? AND failed_login_attempts >= ?`,
    [lockMinutes, id, maxAttempts],
  );
};

export const resetLoginAttempts = async (id) => {
  await query('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = ?', [id]);
};

export const recordSuccessfulLogin = async (id) => {
  await query(
    `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
     WHERE id = ?`,
    [id],
  );
};
