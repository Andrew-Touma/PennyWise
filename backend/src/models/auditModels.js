import { query } from '../config/db.js';

export const insert = ({ actorId = null, action, resourceId = null, reason = null, outcome = 'SUCCESS', ip = null }) =>
  query(
    `INSERT INTO audit_logs (actor_id, action, resource_id, reason, outcome, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [actorId, action, resourceId === null ? null : String(resourceId), reason, outcome, ip],
  );

/** Filtered, paged audit log for administrators. Conditions are built from fixed fragments only. */
export const list = async ({ actorId, action, from, to, limit, offset }) => {
  const where = [];
  const params = [];
  if (actorId) { where.push('actor_id = ?'); params.push(actorId); }
  if (action) { where.push('action = ?'); params.push(action); }
  if (from) { where.push('created_at >= ?'); params.push(`${from} 00:00:00`); }
  if (to) { where.push('created_at <= ?'); params.push(`${to} 23:59:59`); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const [count] = await query(`SELECT COUNT(*) AS total FROM audit_logs ${clause}`, params);
  const rows = await query(
    `SELECT id, actor_id, action, resource_id, reason, outcome, ip_address, created_at
     FROM audit_logs ${clause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return { rows, total: count.total };
};
