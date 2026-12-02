import axios from 'axios';
import config from '../config/env.js';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';
import { convertMinor } from '../utils/money.js';
import * as rateModels from '../models/rateModels.js';

const SOURCE = 'frankfurter';

/**
 * Downloads today's rates from the external API for every supported currency and stores them.
 * Each rate means: units of that currency per 1 unit of BASE_CURRENCY.
 */
export const syncRates = async () => {
  const targets = config.currencies.filter((c) => c !== config.baseCurrency);
  if (!targets.length) return { stored: 0 };

  const { data } = await axios.get(`${config.rates.apiUrl}/latest`, {
    params: { from: config.baseCurrency, to: targets.join(',') },
    timeout: 10000,
  });

  const rows = Object.entries(data.rates).map(([currency, rate]) => [
    currency,
    rate,
    data.date,
    SOURCE,
  ]);
  if (rows.length) await rateModels.upsertMany(rows);
  logger.info('Exchange rates synced', { base: config.baseCurrency, date: data.date, count: rows.length });
  return { stored: rows.length, date: data.date };
};

/**
 * Converts an amount (minor units) in any supported currency into the base currency,
 * using the latest rate on or before the expense date. Returns { convertedAmount, rateId }.
 */
export const convertToBase = async (amountMinor, currency, date) => {
  if (currency === config.baseCurrency) {
    return { convertedAmount: amountMinor, rateId: null };
  }

  const rate = await rateModels.findOnOrBefore(currency, date);
  if (!rate) {
    throw new AppError(
      `No ${currency} exchange rate on or before ${date}. Ask an administrator to run a rate sync.`,
      422,
      'RATE_UNAVAILABLE',
    );
  }
  return { convertedAmount: convertMinor(amountMinor, rate.rate), rateId: rate.id };
};

export const getRate = async (currency, date) => {
  if (currency === config.baseCurrency) {
    return { currency, rate: 1, date, base: config.baseCurrency };
  }
  const rate = await rateModels.findOnOrBefore(currency, date);
  if (!rate) throw new AppError(`No ${currency} rate on or before ${date}`, 404, 'NOT_FOUND');
  return { currency, rate: rate.rate, date: rate.date, base: config.baseCurrency };
};

export const supportedCurrencies = () => ({
  base: config.baseCurrency,
  currencies: config.currencies,
});
