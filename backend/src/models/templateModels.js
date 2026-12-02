import { query, withTransaction } from '../config/db.js';

const insertItems = async (conn, templateId, items) => {
  if (!items.length) return;
  await conn.query(
    'INSERT INTO category_template_items (template_id, name, color, icon, sort_order) VALUES ?',
    [items.map((item, index) => [templateId, item.name, item.color || null, item.icon || null, index + 1])],
  );
};

export const listActive = () =>
  query(
    `SELECT t.id, t.name, t.description, t.created_at, t.updated_at,
            (SELECT COUNT(*) FROM category_template_items i WHERE i.template_id = t.id) AS item_count
     FROM category_templates t
     WHERE t.deleted_at IS NULL
     ORDER BY t.name ASC`,
  );

export const findActive = async (id) => {
  const rows = await query(
    'SELECT id, name, description, created_at, updated_at FROM category_templates WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return rows[0] || null;
};

export const itemsFor = (templateId) =>
  query(
    'SELECT name, color, icon FROM category_template_items WHERE template_id = ? ORDER BY sort_order',
    [templateId],
  );

export const insertWithItems = ({ actorId, name, description, items }) =>
  withTransaction(async (conn) => {
    const [head] = await conn.query(
      'INSERT INTO category_templates (name, description, created_by) VALUES (?, ?, ?)',
      [name, description || null, actorId],
    );
    await insertItems(conn, head.insertId, items);
    return head.insertId;
  });

export const updateWithItems = (id, { name, description, items }) =>
  withTransaction(async (conn) => {
    const sets = [];
    const params = [];
    if (name !== undefined) {
      sets.push('name = ?');
      params.push(name);
    }
    if (description !== undefined) {
      sets.push('description = ?');
      params.push(description || null);
    }
    if (sets.length) {
      await conn.query(
        `UPDATE category_templates SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
        [...params, id],
      );
    }
    if (items !== undefined) {
      await conn.query('DELETE FROM category_template_items WHERE template_id = ?', [id]);
      await insertItems(conn, id, items);
    }
  });

export const softDelete = (id) =>
  query('UPDATE category_templates SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL', [id]);

/**
 * Adds the template's categories the user does not already have (name match ignores case).
 * Runs in one transaction, so it either adds everything or nothing.
 */
export const applyToUser = (userId, templateId) =>
  withTransaction(async (conn) => {
    const [items] = await conn.query(
      'SELECT name, color, icon FROM category_template_items WHERE template_id = ? ORDER BY sort_order',
      [templateId],
    );
    const [existing] = await conn.query(
      'SELECT LOWER(name) AS name FROM categories WHERE user_id = ? AND deleted_at IS NULL',
      [userId],
    );
    const taken = new Set(existing.map((row) => row.name));
    const toAdd = items.filter((item) => !taken.has(item.name.toLowerCase()));

    if (toAdd.length) {
      await conn.query(
        'INSERT INTO categories (user_id, name, color, icon) VALUES ?',
        [toAdd.map((item) => [userId, item.name, item.color, item.icon])],
      );
    }
    return { added: toAdd.length, skipped: items.length - toAdd.length };
  });