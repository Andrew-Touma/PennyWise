import { query } from '../config/db.js';

const COLUMNS =
  'id, source, amount, currency, converted_amount, income_date, note, version, created_at, updated_at, deleted_at';

export const listInRange = (userId, from, to) =>
  query(
    `SELECT ${COLUMNS} FROM incomes
     WHERE user_id = ? AND deleted_at IS NULL AND income_date BETWEEN ? AND ?
     ORDER BY income_date DESC, id DESC
     LIMIT 500`,
    [userId, from, to],
  );

export const findById = async (userId, id) => {
  const rows = await query(
    `SELECT ${COLUMNS} FROM incomes WHERE id = ? AND user_id = ? AND deleted_at IS NULL`,
    [id, userId],
  );
  return rows[0] || null;
};

export const insert = async ({ userId, source, amount, currency, convertedAmount, incomeDate, note }) => {
  const result = await query(
    `INSERT INTO incomes (user_id, source, amount, currency, converted_amount, income_date, note)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, source, amount, currency, convertedAmount, incomeDate, note ?? null],
  );
  return result.insertId;
};

/** Updates only if the version still matches. Returns affectedRows: 0 means a conflict. */
export const updateIfVersion = async (userId, id, version, fields) => {
  const entries = Object.entries(fields);
  const sets = entries.map(([column]) => `${column} = ?`);
  const params = entries.map(([, value]) => value);
  const result = await query(
    `UPDATE incomes SET ${sets.join(', ')}, version = version + 1
     WHERE id = ? AND user_id = ? AND version = ? AND deleted_at IS NULL`,
    [...params, id, userId, version],
  );
  return result.affectedRows;
};

export const softDelete = async (userId, id) => {
  const result = await query(
    'UPDATE incomes SET deleted_at = NOW(), version = version + 1 WHERE id = ? AND user_id = ? AND deleted_at IS NULL',
    [id, userId],
  );
  return result.affectedRows;
};

/** Total income in the base currency for a date range. */
export const totalInRange = async (userId, from, to) => {
  const rows = await query(
    `SELECT COALESCE(SUM(converted_amount), 0) AS total FROM incomes
     WHERE user_id = ? AND deleted_at IS NULL AND income_date BETWEEN ? AND ?`,
    [userId, from, to],
  );
  return Number(rows[0].total);
};

/** Income per month in the base currency, for the charts. */
export const totalsByMonth = (userId, from, to) =>
  query(
    `SELECT DATE_FORMAT(income_date, '%Y-%m') AS month, COALESCE(SUM(converted_amount), 0) AS total
     FROM incomes
     WHERE user_id = ? AND deleted_at IS NULL AND income_date BETWEEN ? AND ?
     GROUP BY month
     ORDER BY month ASC`,
    [userId, from, to],
  );