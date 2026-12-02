import AppError from '../utils/AppError.js';
import * as supportModels from '../models/supportModels.js';
import * as expenseModels from '../models/expenseModels.js';
import * as userModels from '../models/userModels.js';
import * as auditModels from '../models/auditModels.js';

/** An administrator asks for access to one expense of one client. The client must approve it. */
export const createRequest = async (admin, { clientId, expenseId, reason }, ip) => {
  const client = await userModels.findById(clientId);
  if (!client) throw new AppError('Client not found', 404, 'NOT_FOUND');

  const expense = await expenseModels.findById(clientId, expenseId);
  if (!expense) throw new AppError('Expense not found for this client', 404, 'NOT_FOUND');

  const id = await supportModels.insert({ clientId, adminId: admin.id, expenseId });
  await auditModels.insert({
    actorId: admin.id,
    action: 'SUPPORT_REQUEST_CREATED',
    resourceId: id,
    reason,
    outcome: 'SUCCESS',
    ip,
  });
  return supportModels.findById(id);
};

export const listForClient = (clientId) => supportModels.listForClient(clientId);

export const approve = async (clientId, id, hours) => {
  const affected = await supportModels.approve(id, clientId, hours);
  if (affected === 0) {
    throw new AppError('This request is not waiting for your answer', 409, 'NOT_PENDING');
  }
  return supportModels.findById(id);
};

export const deny = async (clientId, id) => {
  const affected = await supportModels.deny(id, clientId);
  if (affected === 0) {
    throw new AppError('This request is not waiting for your answer', 409, 'NOT_PENDING');
  }
  return supportModels.findById(id);
};

/**
 * The admin reads the expense only while the approval is valid. Every read is audited with its reason.
 */
export const accessExpense = async (admin, id, { reason }, ip) => {
  const request = await supportModels.findById(id);
  if (!request || request.admin_id !== admin.id) {
    throw new AppError('No access request found', 404, 'NOT_FOUND');
  }
  if (request.status !== 'APPROVED') {
    throw new AppError(`Access is ${request.status.toLowerCase()}`, 403, 'ACCESS_NOT_GRANTED');
  }

  if (new Date(request.expires_at).getTime() <= Date.now()) {
    await supportModels.markExpired(id);
    throw new AppError('The client’s approval has expired', 403, 'ACCESS_EXPIRED');
  }

  const expense = await expenseModels.findById(request.client_id, request.expense_id);
  if (!expense) throw new AppError('Expense no longer available', 404, 'NOT_FOUND');

  await auditModels.insert({
    actorId: admin.id,
    action: 'SUPPORT_ACCESS',
    resourceId: request.expense_id,
    reason,
    outcome: 'SUCCESS',
    ip,
  });

  return {
    id: expense.id,
    amount: expense.amount,
    currency: expense.currency,
    convertedAmount: expense.converted_amount,
    expenseDate: expense.expense_date,
    description: expense.description,
    paymentMethod: expense.payment_method,
    accessExpiresAt: request.expires_at,
  };
};
