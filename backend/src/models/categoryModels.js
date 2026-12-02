import { query } from '../config/db.js';

const COLUMNS =
  'id, user_id, parent_id, name, color, icon, archived, version, created_at, updated_at, deleted_at';

export const listActive = (userId, includeArchived) =>
  query(
    `SELECT ${COLUMNS} FROM categories
     WHERE user_id = ? AND deleted_at IS NULL ${includeArchived ? '' : 'AND archived = 0'}
     ORDER BY name ASC`,
    [userId],
  );

export const findById = async (userId, id, { includeDeleted = false } = {}) => {
  const rows = await query(
    `SELECT ${COLUMNS} FROM categories WHERE id = ? AND user_id = ?
     ${includeDeleted ? '' : 'AND deleted_at IS NULL'}`,
    [id, userId],
  );
  return rows[0] || null;
};

/** Every category of the user, including deleted ones, for hierarchy checks. */
export const allForUser = (userId) =>
  query(`SELECT ${COLUMNS} FROM categories WHERE user_id = ?`, [userId]);

export const listDeletedSince = (userId, since) =>
  query(
    `SELECT ${COLUMNS} FROM categories
     WHERE user_id = ? AND deleted_at IS NOT NULL AND deleted_at >= ?
     ORDER BY deleted_at DESC`,
    [userId, since],
  );

export const insert = async ({ userId, name, color, icon, parentId }) => {
  const result = await query(
    'INSERT INTO categories (user_id, name, color, icon, parent_id) VALUES (?, ?, ?, ?, ?)',
    [userId, name, color ?? null, icon ?? null, parentId ?? null],
  );
  return result.insertId;
};

/** Updates only if the version still matches. Returns affectedRows: 0 means a conflict. */
export const updateIfVersion = async (userId, id, version, fields) => {
  const entries = Object.entries(fields);
  const sets = entries.map(([column]) => `${column} = ?`);
  const params = entries.map(([, value]) => value);
  const result = await query(
    `UPDATE categories SET ${sets.join(', ')}, version = version + 1
     WHERE id = ? AND user_id = ? AND version = ? AND deleted_at IS NULL`,
    [...params, id, userId, version],
  );
  return result.affectedRows;
};

export const setDeleted = (userId, ids, deletedAt) =>
  query(
    'UPDATE categories SET deleted_at = ?, version = version + 1 WHERE user_id = ? AND id IN (?) AND deleted_at IS NULL',
    [deletedAt, userId, ids],
  );

export const setRestored = (userId, ids, deletedAt) =>
  query(
    'UPDATE categories SET deleted_at = NULL, version = version + 1 WHERE user_id = ? AND id IN (?) AND deleted_at = ?',
    [userId, ids, deletedAt],
  );
