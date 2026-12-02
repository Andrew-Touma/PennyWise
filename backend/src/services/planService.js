import AppError from '../utils/AppError.js';
import { monthRange } from '../utils/dates.js';
import { invalidateUser } from '../utils/cache.js';
import * as incomeModels from '../models/incomeModels.js';
import * as reportModels from '../models/reportModels.js';
import * as budgetService from './budgetService.js';

const PRIORITY_SAVINGS = { SAVINGS: 30, BALANCED: 20, LIFESTYLE: 10 };
const RULE_SAVINGS = 20;
const RULE_NEEDS = 50;
const DEFAULT_DEBT = 10;
const EMERGENCY_TOP_UP = 5;
const VARIABLE_INCOME_BUFFER = 5;
const MAX_SAVINGS_SHARE = 50;

/** "2026-03" shifted by delta months -> "2026-01" etc. */
const shiftMonth = (yearMonth, delta) => {
  const [year, month] = yearMonth.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + delta, 1)).toISOString().slice(0, 7);
};

/** Splits a pool across categories in proportion to their past spending. */
const splitByHistory = (pool, rows) => {
  const total = rows.reduce((sum, row) => sum + Number(row.total), 0);
  if (pool <= 0 || total <= 0 || !rows.length) return [];
  const parts = rows.map((row) => {
    const share = Number(row.total) / total;
    return {
      categoryId: row.category_id,
      name: row.category_name,
      amount: Math.floor(pool * share),
      sharePercent: Math.round(share * 1000) / 10,
    };
  });
  parts[0].amount += pool - parts.reduce((sum, part) => sum + part.amount, 0);
  return parts;
};

export const suggestBudgets = async (userId, answers) => {
  const { month, strategy, priority, customSavingsPercent, customDebtPercent } = answers;
  const { hasDebt, hasEmergencyFund, incomeType, fixedBills, savingsGoal, categoryTypes } = answers;

  const { start, end } = monthRange(month);
  const income = await incomeModels.totalInRange(userId, start, end);
  if (!income) throw new AppError('Add your income for this month first', 422, 'NO_INCOME');

  const isRule = strategy === 'RULE_50_30_20';
  let savingsPercent = isRule
    ? RULE_SAVINGS
    : strategy === 'CUSTOM'
      ? customSavingsPercent
      : PRIORITY_SAVINGS[priority];
  if (!isRule) {
    if (!hasEmergencyFund) savingsPercent += EMERGENCY_TOP_UP;
    if (incomeType === 'VARIABLE') savingsPercent += VARIABLE_INCOME_BUFFER;
  }
  const goalMonthly = savingsGoal ? Math.ceil(savingsGoal.amount / savingsGoal.months) : 0;
  const savingsUncapped = Math.round((income * savingsPercent) / 100) + goalMonthly;
  const savings = Math.min(savingsUncapped, Math.floor((income * MAX_SAVINGS_SHARE) / 100));
  const savingsCapped = savings < savingsUncapped;

  const debtPercent = hasDebt ? (strategy === 'CUSTOM' ? customDebtPercent : DEFAULT_DEBT) : 0;
  const debt = Math.round((income * debtPercent) / 100);
  const bills = fixedBills || 0;

  const spendable = income - savings - debt - bills;
  if (spendable < 0) {
    throw new AppError(
      'Your fixed bills, debt and savings add up to more than your income. Lower one of them.',
      422,
      'PLAN_EXCEEDS_INCOME',
    );
  }

  const history = await reportModels.totalsByCategory(
    userId,
    monthRange(shiftMonth(month, -3)).start,
    monthRange(shiftMonth(month, -1)).end,
  );

  const notes = [];
  if (savingsCapped) notes.push('Savings were capped at half of your income.');
  if (goalMonthly && !savingsCapped) notes.push(`Your savings goal needs ${goalMonthly / 100} per month.`);
  if (!history.length) {
    notes.push('No spending history yet, so no category suggestions. Create budgets by hand.');
  }

  let suggestions;
  if (isRule) {
    const needsPool = Math.min(spendable, Math.max(0, Math.round((income * RULE_NEEDS) / 100) - bills));
    const wantsPool = spendable - needsPool;
    const typeOf = (row) => categoryTypes[row.category_id] || 'WANT';
    const needRows = history.filter((row) => typeOf(row) === 'NEED');
    const wantRows = history.filter((row) => typeOf(row) === 'WANT');

    if (needsPool > 0 && history.length && !needRows.length) {
      notes.push('No category is marked Need, so the needs part is not assigned. Mark your needs categories.');
    }
    suggestions = [
      ...splitByHistory(needsPool, needRows).map((s) => ({ ...s, group: 'NEED' })),
      ...splitByHistory(wantsPool, wantRows).map((s) => ({ ...s, group: 'WANT' })),
    ];
  } else {
    suggestions = splitByHistory(spendable, history).map((s) => ({ ...s, group: 'ALL' }));
  }

  return {
    month,
    strategy,
    income,
    buckets: { bills, debt, savings, spendable },
    goalMonthly,
    suggestions,
    notes,
  };
};

export const applyBudgets = async (userId, { month, allocations }) => {
  const { start, end } = monthRange(month);
  const created = [];
  const skipped = [];

  for (const item of allocations) {
    try {
      const budget = await budgetService.createBudget(userId, {
        categoryId: item.categoryId,
        amount: item.amount,
        periodStart: start,
        periodEnd: end,
      });
      created.push(budget);
    } catch (err) {
      if (err.code === 'BUDGET_OVERLAP' || err.code === 'INVALID_CATEGORY') {
        skipped.push({ categoryId: item.categoryId, reason: err.code });
      } else {
        throw err;
      }
    }
  }
  invalidateUser(userId);
  return { created, skipped };
};