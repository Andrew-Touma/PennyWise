import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';
import { addInterval, todayUtc } from '../utils/dates.js';
import * as scheduleModels from '../models/scheduleModels.js';
import * as categoryModels from '../models/categoryModels.js';
import * as expenseService from './expenseService.js';

const MAX_CATCH_UP = 12; // at most this many missed occurrences are created in one run

const toSchedule = (row) => ({
  id: row.id,
  categoryId: row.category_id,
  amount: row.amount,
  currency: row.currency,
  paymentMethod: row.payment_method,
  description: row.description,
  frequency: row.frequency,
  startDate: row.start_date,
  endDate: row.end_date,
  nextOccurrence: row.next_occurrence,
  isActive: Boolean(row.is_active),
  createdAt: row.created_at,
});

const assertUsableCategory = async (userId, categoryId) => {
  const category = await categoryModels.findById(userId, categoryId);
  if (!category || category.archived) {
    throw new AppError('Category not found or not available', 400, 'INVALID_CATEGORY');
  }
};

export const createSchedule = async (userId, body) => {
  if (body.endDate && body.endDate < body.startDate) {
    throw new AppError('endDate must be on or after startDate', 400, 'INVALID_PERIOD');
  }
  await assertUsableCategory(userId, body.categoryId);

  const id = await scheduleModels.insert({
    user_id: userId,
    category_id: body.categoryId,
    amount: body.amount,
    currency: body.currency,
    payment_method: body.paymentMethod ?? null,
    description: body.description ?? null,
    frequency: body.frequency,
    start_date: body.startDate,
    end_date: body.endDate ?? null,
    next_occurrence: body.startDate,
    is_active: 1,
  });
  return getSchedule(userId, id);
};

export const getSchedule = async (userId, id) => {
  const row = await scheduleModels.findById(userId, id);
  if (!row) throw new AppError('Schedule not found', 404, 'NOT_FOUND');
  return toSchedule(row);
};

export const listSchedules = async (userId) =>
  (await scheduleModels.listByUser(userId)).map(toSchedule);

export const updateSchedule = async (userId, id, body) => {
  const current = await scheduleModels.findById(userId, id);
  if (!current) throw new AppError('Schedule not found', 404, 'NOT_FOUND');

  const endDate = body.endDate !== undefined ? body.endDate : current.end_date;
  if (endDate && endDate < current.start_date) {
    throw new AppError('endDate must be on or after startDate', 400, 'INVALID_PERIOD');
  }
  if (body.categoryId !== undefined) await assertUsableCategory(userId, body.categoryId);

  const fields = {};
  if (body.categoryId !== undefined) fields.category_id = body.categoryId;
  if (body.amount !== undefined) fields.amount = body.amount;
  if (body.endDate !== undefined) fields.end_date = body.endDate;
  if (body.paymentMethod !== undefined) fields.payment_method = body.paymentMethod;
  if (body.description !== undefined) fields.description = body.description;

  await scheduleModels.update(userId, id, fields);
  return getSchedule(userId, id);
};

export const setPaused = async (userId, id, active) => {
  const result = await scheduleModels.setActive(userId, id, active);
  if (result.affectedRows === 0) throw new AppError('Schedule not found', 404, 'NOT_FOUND');
  return getSchedule(userId, id);
};

export const deleteSchedule = async (userId, id) => {
  const result = await scheduleModels.remove(userId, id);
  if (result.affectedRows === 0) throw new AppError('Schedule not found', 404, 'NOT_FOUND');
  return { deleted: true }; // expenses already generated keep their history (schedule_id becomes NULL)
};

/**
 * Daily job: creates the expenses for every due occurrence and moves each schedule forward.
 * Each expense has the idempotency key "schedule-<id>-<date>", so a run that crashes halfway
 * can be repeated without creating duplicates.
 */
export const generateDueExpenses = async () => {
  const today = todayUtc();
  const due = await scheduleModels.findDue(today);
  const summary = { checked: due.length, created: 0, failed: 0 };

  for (const schedule of due) {
    try {
      if (schedule.category_deleted_at || schedule.category_archived) {
        throw new Error('category is deleted or archived');
      }

      let next = schedule.next_occurrence;
      let created = 0;
      while (next <= today && created < MAX_CATCH_UP && (!schedule.end_date || next <= schedule.end_date)) {
        await expenseService.createExpense(
          schedule.user_id,
          {
            amount: schedule.amount,
            currency: schedule.currency,
            categoryId: schedule.category_id,
            expenseDate: next,
            paymentMethod: schedule.payment_method,
            description: schedule.description,
          },
          { idempotencyKey: `schedule-${schedule.id}-${next}`, scheduleId: schedule.id },
        );
        next = addInterval(next, schedule.frequency);
        created += 1;
      }

      const finished = Boolean(schedule.end_date && next > schedule.end_date);
      await scheduleModels.advance(schedule.id, next, !finished);
      summary.created += created;
    } catch (err) {
      summary.failed += 1;
      logger.error('Schedule run failed', { scheduleId: schedule.id, message: err.message });
    }
  }
  return summary;
};
