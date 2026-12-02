import { query } from '../config/db.js';

const COLUMNS = `id, user_id, category_id, amount, currency, payment_method, description, frequency,
  start_date, end_date, next_occurrence, is_active, created_at, updated_at`;

export const listByUser = (userId) =>
  query(`SELECT ${COLUMNS} FROM expense_schedules WHERE user_id = ? ORDER BY id DESC`, [userId]);

export const findById = async (userId, id) => {
  const rows = await query(`SELECT ${COLUMNS} FROM expense_schedules WHERE id = ? AND user_id = ?`, [
    id,
    userId,
  ]);
  return rows[0] || null;
};

export const insert = async (fields) => {
  const result = await query('INSERT INTO expense_schedules SET ?', [fields]);
  return result.insertId;
};

export const update = (userId, id, fields) => {
  const entries = Object.entries(fields);
  return query(
    `UPDATE expense_schedules SET ${entries.map(([c]) => `${c} = ?`).join(', ')} WHERE id = ? AND user_id = ?`,
    [...entries.map(([, v]) => v), id, userId],
  );
};

export const setActive = (userId, id, active) =>
  query('UPDATE expense_schedules SET is_active = ? WHERE id = ? AND user_id = ?', [
    active ? 1 : 0,
    id,
    userId,
  ]);

export const remove = (userId, id) =>
  query('DELETE FROM expense_schedules WHERE id = ? AND user_id = ?', [id, userId]);

/** Active schedules whose next occurrence is due, with the category's deleted flag. */
export const findDue = (today, limit = 200) =>
  query(
    `SELECT s.*, c.deleted_at AS category_deleted_at, c.archived AS category_archived
     FROM expense_schedules s
     JOIN categories c ON c.id = s.category_id
     WHERE s.is_active = 1 AND s.next_occurrence <= ?
       AND (s.end_date IS NULL OR s.end_date >= s.next_occurrence)
     ORDER BY s.next_occurrence ASC
     LIMIT ?`,
    [today, limit],
  );

export const advance = (id, nextOccurrence, isActive) =>
  query('UPDATE expense_schedules SET next_occurrence = ?, is_active = ? WHERE id = ?', [
    nextOccurrence,
    isActive ? 1 : 0,
    id,
  ]);
