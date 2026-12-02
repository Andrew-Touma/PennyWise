import PDFDocument from 'pdfkit';
import { stringify } from 'csv-stringify';
import config from '../config/env.js';
import AppError from '../utils/AppError.js';
import { formatMinor } from '../utils/money.js';
import * as reportModels from '../models/reportModels.js';

const MAX_EXPORT_ROWS = 10000;

/** Spreadsheet programs run cells starting with = + - @ as formulas. Prefixing with ' makes them plain text. */
const safeCell = (value) => {
  if (typeof value !== 'string') return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
};

export const summary = async (userId, { from, to, groupBy }) => {
  if (to < from) throw new AppError('to must be on or after from', 400, 'INVALID_PERIOD');

  if (groupBy === 'month') {
    const rows = await reportModels.totalsByMonth(userId, from, to);
    return {
      from,
      to,
      groupBy,
      baseCurrency: config.baseCurrency,
      rows: rows.map((r) => ({ month: r.month, count: r.expense_count, total: Number(r.total) })),
      grandTotal: rows.reduce((sum, r) => sum + Number(r.total), 0),
    };
  }

  const rows = await reportModels.totalsByCategory(userId, from, to);
  return {
    from,
    to,
    groupBy,
    baseCurrency: config.baseCurrency,
    rows: rows.map((r) => ({
      categoryId: r.category_id,
      category: r.category_name,
      count: r.expense_count,
      total: Number(r.total),
    })),
    grandTotal: rows.reduce((sum, r) => sum + Number(r.total), 0),
  };
};

const loadExportRows = async (userId, from, to) => {
  if (to < from) throw new AppError('to must be on or after from', 400, 'INVALID_PERIOD');
  const rows = await reportModels.expensesForExport(userId, from, to, MAX_EXPORT_ROWS + 1);
  if (rows.length > MAX_EXPORT_ROWS) {
    throw new AppError(`Export is limited to ${MAX_EXPORT_ROWS} rows. Narrow the date range.`, 413, 'EXPORT_TOO_LARGE');
  }
  return rows.map((r) => ({
    date: r.expense_date,
    category: safeCell(r.category_name),
    amount: formatMinor(r.amount),
    currency: r.currency,
    [`amount_${config.baseCurrency}`]: formatMinor(r.converted_amount),
    paymentMethod: safeCell(r.payment_method ?? ''),
    description: safeCell(r.description ?? ''),
  }));
};

/** Streams a CSV file straight into the HTTP response. */
export const streamCsv = async (userId, { from, to }, res) => {
  const data = await loadExportRows(userId, from, to);
  const columns = [
    'date',
    'category',
    'amount',
    'currency',
    `amount_${config.baseCurrency}`,
    'paymentMethod',
    'description',
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="expenses-${from}-${to}.csv"`);
  stringify(data, { header: true, columns }).pipe(res);
};

/** Builds a simple PDF table and streams it into the HTTP response. */
export const streamPdf = async (userId, { from, to }, res) => {
  const data = await loadExportRows(userId, from, to);
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="expenses-${from}-${to}.pdf"`);
  doc.pipe(res);

  doc.fontSize(16).text('Expense report', { underline: false });
  doc.fontSize(10).text(`Period: ${from} to ${to}  |  Base currency: ${config.baseCurrency}`);
  doc.moveDown();

  const header = `Date        Category            Amount        Base ${config.baseCurrency}     Description`;
  doc.font('Courier-Bold').fontSize(9).text(header);
  doc.font('Courier').fontSize(9);

  let total = 0;
  data.forEach((row) => {
    total += Number(row[`amount_${config.baseCurrency}`]) * 100;
    const line = [
      row.date.padEnd(12),
      String(row.category).slice(0, 18).padEnd(19),
      `${row.amount} ${row.currency}`.padStart(14),
      row[`amount_${config.baseCurrency}`].padStart(14),
      `  ${String(row.description).slice(0, 40)}`,
    ].join('');
    doc.text(line);
  });

  doc.moveDown();
  doc.font('Courier-Bold').text(`Total (${config.baseCurrency}): ${(total / 100).toFixed(2)}`);
  doc.end();
};
