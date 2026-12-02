import { query } from '../config/db.js';

const COLUMNS = `s.id, s.client_id, s.admin_id, s.expense_id, s.status, s.granted_at, s.expires_at, s.created_at`;

export const findById = async (id) => {
  const rows = await query(`SELECT ${COLUMNS} FROM support_requests s WHERE s.id = ?`, [id]);
  return rows[0] || null;
};

export const listForClient = (clientId) =>
  query(
    `SELECT ${COLUMNS} FROM support_requests s WHERE s.client_id = ? ORDER BY s.created_at DESC`,
    [clientId],
  );

export const insert = async ({ clientId, adminId, expenseId }) => {
  const result = await query(
    "INSERT INTO support_requests (client_id, admin_id, expense_id, status) VALUES (?, ?, ?, 'PENDING')",
    [clientId, adminId, expenseId],
  );
  return result.insertId;
};

/** Moves PENDING to APPROVED only if still pending and owned by this client. Returns affectedRows. */
export const approve = async (id, clientId, hours) => {
  const result = await query(
    `UPDATE support_requests
     SET status = 'APPROVED', granted_at = NOW(), expires_at = DATE_ADD(NOW(), INTERVAL ? HOUR)
     WHERE id = ? AND client_id = ? AND status = 'PENDING'`,
    [hours, id, clientId],
  );
  return result.affectedRows;
};

export const deny = async (id, clientId) => {
  const result = await query(
    "UPDATE support_requests SET status = 'DENIED' WHERE id = ? AND client_id = ? AND status = 'PENDING'",
    [id, clientId],
  );
  return result.affectedRows;
};

export const markExpired = (id) =>
  query("UPDATE support_requests SET status = 'EXPIRED' WHERE id = ? AND status = 'APPROVED'", [id]);
