import { query } from '../config/db.js';

/** Creates a token and retires any earlier unused token of the same type for that user. */
export const create = async ({ userId, type, tokenHash, minutes }) => {
  await query(
    'UPDATE email_tokens SET used_at = NOW() WHERE user_id = ? AND type = ? AND used_at IS NULL',
    [userId, type],
  );
  await query(
    `INSERT INTO email_tokens (user_id, type, token_hash, expires_at)
     VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
    [userId, type, tokenHash, minutes],
  );
};

/** Uses a token once. Returns the user id, or null if unknown, expired, used or of another type. */
export const consume = async (tokenHash, type) => {
  const result = await query(
    `UPDATE email_tokens SET used_at = NOW()
     WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()`,
    [tokenHash, type],
  );
  if (result.affectedRows === 0) return null;

  const rows = await query('SELECT user_id FROM email_tokens WHERE token_hash = ?', [tokenHash]);
  return rows[0].user_id;
};

export const purgeExpired = async () => {
  const result = await query(
    'DELETE FROM email_tokens WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)',
  );
  return result.affectedRows;
};
