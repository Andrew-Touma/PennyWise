import { query } from '../config/db.js';

const COLUMNS = `id, user_id, category_id, schedule_id, amount, currency, rate_id, converted_amount,
  expense_date, payment_method, description, receipt_id, version, created_at, updated_at, deleted_at`;

export const findById = async (userId, id, { includeDeleted = false } = {}) => {
  const rows = await query(
    `SELECT ${COLUMNS} FROM expenses WHERE id = ? AND user_id = ?
     ${includeDeleted ? '' : 'AND deleted_at IS NULL'}`,
    [id, userId],
  );
  return rows[0] || null;
};

export const findByIdempotencyKey = async (userId, key) => {
  const rows = await query(
    `SELECT ${COLUMNS} FROM expenses WHERE user_id = ? AND idempotency_key = ?`,
    [userId, key],
  );
  return rows[0] || null;
};

export const insert = async (fields) => {
  const result = await query('INSERT INTO expenses SET ?', [fields]);
  return result.insertId;
};

/**
 * Paged list with optional filters. Only fixed SQL fragments are added to the query text;
 * every user value travels as a ? parameter.
 */
export const list = async (userId, filters, { orderBy, limit, offset }) => {
  const where = ['user_id = ?', 'deleted_at IS NULL'];
  const params = [userId];

  if (filters.from) { where.push('expense_date >= ?'); params.push(filters.from); }
  if (filters.to) { where.push('expense_date <= ?'); params.push(filters.to); }
  if (filters.categoryId) { where.push('category_id = ?'); params.push(filters.categoryId); }
  if (filters.currency) { where.push('currency = ?'); params.push(filters.currency); }
  if (filters.minAmount !== undefined) { where.push('amount >= ?'); params.push(filters.minAmount); }
  if (filters.maxAmount !== undefined) { where.push('amount <= ?'); params.push(filters.maxAmount); }
  if (filters.search) {
    where.push('(description LIKE ? OR payment_method LIKE ?)');
    const term = `%${filters.search.replace(/[%_]/g, '\\$&')}%`;
    params.push(term, term);
  }

  const clause = where.join(' AND ');
  const [count] = await query(`SELECT COUNT(*) AS total FROM expenses WHERE ${clause}`, params);
  const rows = await query(
    `SELECT ${COLUMNS} FROM expenses WHERE ${clause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return { rows, total: count.total };
};

export const listDeletedSince = (userId, since) =>
  query(
    `SELECT ${COLUMNS} FROM expenses
     WHERE user_id = ? AND deleted_at IS NOT NULL AND deleted_at >= ?
     ORDER BY deleted_at DESC`,
    [userId, since],
  );

/** Updates only if the version still matches. Returns affectedRows: 0 means a conflict. */
export const updateIfVersion = async (userId, id, version, fields) => {
  const entries = Object.entries(fields);
  const sets = entries.map(([column]) => `${column} = ?`);
  const params = entries.map(([, value]) => value);
  const result = await query(
    `UPDATE expenses SET ${sets.join(', ')}, version = version + 1
     WHERE id = ? AND user_id = ? AND version = ? AND deleted_at IS NULL`,
    [...params, id, userId, version],
  );
  return result.affectedRows;
};

export const softDelete = async (userId, id, deletedAt) => {
  const result = await query(
    `UPDATE expenses SET deleted_at = ?, version = version + 1
     WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [deletedAt, id, userId],
  );
  return result.affectedRows;
};

export const restore = async (userId, id, deletedAt) => {
  const result = await query(
    `UPDATE expenses SET deleted_at = NULL, version = version + 1
     WHERE id = ? AND user_id = ? AND deleted_at = ?`,
    [id, userId, deletedAt],
  );
  return result.affectedRows;
};
