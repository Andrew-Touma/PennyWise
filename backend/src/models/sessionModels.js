import { query } from '../config/db.js';

export const create = async ({ userId, tokenHash, days, userAgent, ip }) => {
  await query(
    `INSERT INTO sessions (user_id, refresh_token_hash, expires_at, user_agent, ip_address, last_used_at)
     VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY), ?, ?, NOW())`,
    [userId, tokenHash, days, userAgent, ip],
  );
};

export const findByTokenHash = async (tokenHash) => {
  const rows = await query(
    `SELECT id, user_id, revoked, (expires_at <= NOW()) AS expired
     FROM sessions WHERE refresh_token_hash = ?`,
    [tokenHash],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    user_id: rows[0].user_id,
    revoked: Boolean(rows[0].revoked),
    expired: Boolean(rows[0].expired),
  };
};

/** True only for the one request that revoked the session. Makes rotation safe under concurrency. */
export const revokeIfActive = async (id) => {
  const result = await query(
    'UPDATE sessions SET revoked = 1, last_used_at = NOW() WHERE id = ? AND revoked = 0',
    [id],
  );
  return result.affectedRows === 1;
};

export const revokeByTokenHash = async (tokenHash) => {
  await query('UPDATE sessions SET revoked = 1 WHERE refresh_token_hash = ? AND revoked = 0', [
    tokenHash,
  ]);
};

export const revokeAllForUser = async (userId) => {
  await query('UPDATE sessions SET revoked = 1 WHERE user_id = ? AND revoked = 0', [userId]);
};

/** Deletes sessions that expired a day ago, and revoked sessions older than 30 days. */
export const purgeExpired = async () => {
  const result = await query(
    `DELETE FROM sessions
     WHERE expires_at < DATE_SUB(NOW(), INTERVAL 1 DAY)
        OR (revoked = 1 AND created_at < DATE_SUB(NOW(), INTERVAL 30 DAY))`,
  );
  return result.affectedRows;
};
