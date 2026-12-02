import AppError from '../utils/AppError.js';
import { invalidateUser } from '../utils/cache.js';
import * as templateModels from '../models/templateModels.js';
import * as auditModels from '../models/auditModels.js';

const toSummary = (row) => ({
  id: row.id,
  name: row.name,
  description: row.description,
  itemCount: Number(row.item_count ?? 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const listTemplates = async () => (await templateModels.listActive()).map(toSummary);

export const getTemplate = async (id) => {
  const row = await templateModels.findActive(id);
  if (!row) throw new AppError('Template not found', 404, 'NOT_FOUND');
  const items = await templateModels.itemsFor(id);
  return {
    ...toSummary(row),
    itemCount: items.length,
    items: items.map((item) => ({ name: item.name, color: item.color, icon: item.icon })),
  };
};

export const createTemplate = async (actor, body, ip) => {
  const id = await templateModels.insertWithItems({
    actorId: actor.id,
    name: body.name,
    description: body.description,
    items: body.items,
  });
  await auditModels.insert({
    actorId: actor.id,
    action: 'TEMPLATE_CREATED',
    resourceId: id,
    reason: body.reason,
    ip,
  });
  return getTemplate(id);
};

export const updateTemplate = async (actor, id, body, ip) => {
  await getTemplate(id); // 404 if missing
  await templateModels.updateWithItems(id, {
    name: body.name,
    description: body.description,
    items: body.items,
  });
  await auditModels.insert({
    actorId: actor.id,
    action: 'TEMPLATE_UPDATED',
    resourceId: id,
    reason: body.reason,
    ip,
  });
  return getTemplate(id);
};

export const deleteTemplate = async (actor, id, reason, ip) => {
  await getTemplate(id); // 404 if missing
  await templateModels.softDelete(id);
  await auditModels.insert({
    actorId: actor.id,
    action: 'TEMPLATE_DELETED',
    resourceId: id,
    reason,
    ip,
  });
  return { id, deleted: true };
};

/** Client onboarding: copies the template's categories into the user's own list. */
export const applyTemplate = async (userId, id) => {
  const exists = await templateModels.findActive(id);
  if (!exists) throw new AppError('Template not found', 404, 'NOT_FOUND');
  const result = await templateModels.applyToUser(userId, id);
  invalidateUser(userId);
  return result;
};