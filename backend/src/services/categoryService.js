import config from '../config/env.js';
import AppError from '../utils/AppError.js';
import { nowSecond } from '../utils/dates.js';
import { invalidateUser } from '../utils/cache.js';
import * as categoryModels from '../models/categoryModels.js';

const MAX_DEPTH = 5;

const toCategory = (row) => ({
  id: row.id,
  parentId: row.parent_id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  archived: Boolean(row.archived),
  version: row.version,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at,
});

/** Builds helper maps from every category of a user, deleted ones included. */
const buildTree = (rows) => {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const children = new Map();
  rows.forEach((r) => {
    const key = r.parent_id ?? 0;
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(r);
  });
  const descendantsOf = (id) => {
    const out = [];
    const walk = (node) => (children.get(node) || []).forEach((c) => {
      out.push(c);
      walk(c.id);
    });
    walk(id);
    return out;
  };
  const height = (id) => 1 + Math.max(0, ...(children.get(id) || []).map((c) => height(c.id)));
  return { byId, children, descendantsOf, height };
};

/**
 * Rejects a parent that would create a loop, or a tree deeper than MAX_DEPTH levels.
 * `movingId` is the category being edited (null when creating a new one).
 */
const assertValidParent = async (userId, parentId, movingId) => {
  if (parentId === null || parentId === undefined) return;
  const rows = await categoryModels.allForUser(userId);
  const tree = buildTree(rows);

  const parent = tree.byId.get(parentId);
  if (!parent || parent.deleted_at) {
    throw new AppError('Parent category not found', 400, 'INVALID_PARENT');
  }
  if (movingId !== null && parentId === movingId) {
    throw new AppError('A category cannot be its own parent', 400, 'CATEGORY_CYCLE');
  }

  // Walk up from the new parent: if we meet the category being moved, the move makes a loop
  let depth = 1;
  let cursor = parent;
  while (cursor) {
    if (movingId !== null && cursor.id === movingId) {
      throw new AppError('A category cannot be moved under its own child', 400, 'CATEGORY_CYCLE');
    }
    cursor = cursor.parent_id ? tree.byId.get(cursor.parent_id) : null;
    if (cursor) depth += 1;
  }

  const subtreeHeight = movingId !== null ? tree.height(movingId) : 1;
  if (depth + subtreeHeight > MAX_DEPTH) {
    throw new AppError(`Categories can be nested at most ${MAX_DEPTH} levels deep`, 400, 'CATEGORY_TOO_DEEP');
  }
};

const loadOwned = async (userId, id) => {
  const category = await categoryModels.findById(userId, id);
  if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');
  return category;
};

export const createCategory = async (userId, body) => {
  await assertValidParent(userId, body.parentId ?? null, null);
  const id = await categoryModels.insert({ userId, ...body });
  invalidateUser(userId);
  return getCategory(userId, id);
};

export const getCategory = async (userId, id) => toCategory(await loadOwned(userId, id));

/** Flat list, or a nested tree when tree=true. */
export const listCategories = async (userId, { tree, includeArchived }) => {
  const rows = await categoryModels.listActive(userId, includeArchived);
  if (!tree) return rows.map(toCategory);

  const nodes = new Map(rows.map((r) => [r.id, { ...toCategory(r), children: [] }]));
  const roots = [];
  nodes.forEach((node) => {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.children.push(node);
    else roots.push(node);
  });
  return roots;
};

export const updateCategory = async (userId, id, body) => {
  const current = await loadOwned(userId, id);
  const { version, ...changes } = body;

  if (Object.prototype.hasOwnProperty.call(changes, 'parentId')) {
    await assertValidParent(userId, changes.parentId, id);
  }

  const fields = {};
  if (changes.name !== undefined) fields.name = changes.name;
  if (changes.color !== undefined) fields.color = changes.color;
  if (changes.icon !== undefined) fields.icon = changes.icon;
  if (changes.parentId !== undefined) fields.parent_id = changes.parentId;
  if (changes.archived !== undefined) fields.archived = changes.archived ? 1 : 0;

  const affected = await categoryModels.updateIfVersion(userId, id, version, fields);
  if (affected === 0) {
    throw new AppError(
      'This category was changed by someone else. Reload it and try again.',
      409,
      'VERSION_CONFLICT',
      [{ field: 'version', message: `current version is ${current.version}` }],
    );
  }

  invalidateUser(userId);
  return getCategory(userId, id);
};

/** Soft delete: the category and all its sub-categories are hidden and can be restored for RECOVERY_DAYS. */
export const deleteCategory = async (userId, id) => {
  await loadOwned(userId, id);
  const rows = await categoryModels.allForUser(userId);
  const tree = buildTree(rows);
  const ids = [id, ...tree.descendantsOf(id).map((c) => c.id)];

  await categoryModels.setDeleted(userId, ids, nowSecond());
  invalidateUser(userId);
  return { deletedCount: ids.length };
};

export const listDeleted = async (userId) => {
  const since = new Date(nowSecond().getTime() - config.recovery.days * 24 * 60 * 60 * 1000);
  const rows = await categoryModels.listDeletedSince(userId, since);
  return rows.map(toCategory);
};

export const restoreCategory = async (userId, id) => {
  const target = await categoryModels.findById(userId, id, { includeDeleted: true });
  if (!target || !target.deleted_at) throw new AppError('Category not found', 404, 'NOT_FOUND');

  const windowStart = nowSecond().getTime() - config.recovery.days * 24 * 60 * 60 * 1000;
  if (new Date(target.deleted_at).getTime() < windowStart) {
    throw new AppError('The recovery period for this category has ended', 410, 'RECOVERY_EXPIRED');
  }

  const rows = await categoryModels.allForUser(userId);
  const tree = buildTree(rows);
  if (target.parent_id) {
    const parent = tree.byId.get(target.parent_id);
    if (parent && parent.deleted_at) {
      throw new AppError('Restore the parent category first', 409, 'PARENT_DELETED');
    }
  }

  // Restore the category and the sub-categories that were deleted together with it
  const deletedAt = target.deleted_at;
  const ids = [
    id,
    ...tree
      .descendantsOf(id)
      .filter((c) => c.deleted_at && new Date(c.deleted_at).getTime() === new Date(deletedAt).getTime())
      .map((c) => c.id),
  ];

  await categoryModels.setRestored(userId, ids, deletedAt);
  invalidateUser(userId);
  return getCategory(userId, id);
};
