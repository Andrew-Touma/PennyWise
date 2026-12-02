import { query } from '../config/db.js';

export const totalsByCategory = (userId, from, to) =>
  query(
    `SELECT c.id AS category_id, c.name AS category_name,
            COUNT(e.id) AS expense_count, COALESCE(SUM(e.converted_amount), 0) AS total
     FROM expenses e
     JOIN categories c ON c.id = e.category_id
     WHERE e.user_id = ? AND e.deleted_at IS NULL AND e.expense_date BETWEEN ? AND ?
     GROUP BY c.id, c.name
     ORDER BY total DESC`,
    [userId, from, to],
  );

export const totalsByMonth = (userId, from, to) =>
  query(
    `SELECT DATE_FORMAT(e.expense_date, '%Y-%m') AS month,
            COUNT(e.id) AS expense_count, COALESCE(SUM(e.converted_amount), 0) AS total
     FROM expenses e
     WHERE e.user_id = ? AND e.deleted_at IS NULL AND e.expense_date BETWEEN ? AND ?
     GROUP BY month
     ORDER BY month ASC`,
    [userId, from, to],
  );

/** Every matching expense, for CSV and PDF export. Capped to protect the server. */
export const expensesForExport = (userId, from, to, limit) =>
  query(
    `SELECT e.expense_date, c.name AS category_name, e.amount, e.currency,
            e.converted_amount, e.payment_method, e.description
     FROM expenses e
     JOIN categories c ON c.id = e.category_id
     WHERE e.user_id = ? AND e.deleted_at IS NULL AND e.expense_date BETWEEN ? AND ?
     ORDER BY e.expense_date ASC, e.id ASC
     LIMIT ?`,
    [userId, from, to, limit],
  );
