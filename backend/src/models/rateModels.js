import { query } from '../config/db.js';

/** Inserts or updates many rates at once. Each row: [currency, rate, rate_date, source]. */
export const upsertMany = (rows) =>
  query(
    `INSERT INTO currency_rates (currency, rate, rate_date, source) VALUES ?
     ON DUPLICATE KEY UPDATE rate = VALUES(rate), source = VALUES(source)`,
    [rows],
  );

/** The most recent rate on or before the given date. Never uses a future rate. */
export const findOnOrBefore = async (currency, date) => {
  const rows = await query(
    `SELECT id, currency, rate, rate_date FROM currency_rates
     WHERE currency = ? AND rate_date <= ?
     ORDER BY rate_date DESC LIMIT 1`,
    [currency, date],
  );
  if (!rows[0]) return null;
  return { id: rows[0].id, currency: rows[0].currency, rate: Number(rows[0].rate), date: rows[0].rate_date };
};
