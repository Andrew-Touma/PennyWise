import { query } from '../config/db.js';

const COLUMNS = 'id, user_id, category_id, amount, period_start, period_end, created_at, updated_at';

export const listByUser = (userId) =>
  query(`SELECT ${COLUMNS} FROM budgets WHERE user_id = ? ORDER BY period_start DESC, id DESC`, [userId]);

export const findById = async (userId, id) => {
  const rows = await query(`SELECT ${COLUMNS} FROM budgets WHERE id = ? AND user_id = ?`, [id, userId]);
  return rows[0] || null;
};

/** Budgets for the same scope (same category, or both overall) whose periods overlap the given range. */
export const findOverlapping = async (userId, categoryId, start, end, excludeId = 0) => {
  const rows = await query(
    `SELECT ${COLUMNS} FROM budgets
     WHERE user_id = ? AND category_id <=> ? AND period_start <= ? AND period_end >= ? AND id <> ?`,
    [userId, categoryId, end, start, excludeId],
  );
  return rows;
};

/** Budgets covering a single date, for one category and for the overall scope. */
export const findCoveringDate = (userId, categoryId, date) =>
  query(
    `SELECT ${COLUMNS} FROM budgets
     WHERE user_id = ? AND period_start <= ? AND period_end >= ?
       AND (category_id IS NULL OR category_id = ?)`,
    [userId, date, date, categoryId],
  );

export const insert = async ({ userId, categoryId, amount, periodStart, periodEnd }) => {
  const result = await query(
    'INSERT INTO budgets (user_id, category_id, amount, period_start, period_end) VALUES (?, ?, ?, ?, ?)',
    [userId, categoryId, amount, periodStart, periodEnd],
  );
  return result.insertId;
};

export const update = (userId, id, fields) => {
  const entries = Object.entries(fields);
  return query(
    `UPDATE budgets SET ${entries.map(([c]) => `${c} = ?`).join(', ')} WHERE id = ? AND user_id = ?`,
    [...entries.map(([, v]) => v), id, userId],
  );
};

export const remove = (userId, id) =>
  query('DELETE FROM budgets WHERE id = ? AND user_id = ?', [id, userId]);

/** Total spent in the base currency between two dates, optionally for one category. */
export const sumSpent = async (userId, categoryId, start, end) => {
  const rows = await query(
    `SELECT COALESCE(SUM(converted_amount), 0) AS spent FROM expenses
     WHERE user_id = ? AND deleted_at IS NULL AND expense_date BETWEEN ? AND ?
       AND (? IS NULL OR category_id = ?)`,
    [userId, start, end, categoryId, categoryId],
  );
  return Number(rows[0].spent);
};
