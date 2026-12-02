import cron from 'node-cron';
import config from '../config/env.js';
import logger from '../config/logger.js';
import * as authService from './authService.js';
import * as rateService from './rateService.js';
import * as scheduleService from './scheduleService.js';

const tasks = [];

/** Runs a job and logs its outcome. A failing job never stops the others. */
const runJob = async (name, job) => {
  try {
    const result = await job();
    logger.info(`Job finished: ${name}`, { result });
  } catch (err) {
    logger.error(`Job failed: ${name}`, { message: err.message });
  }
};

export const startScheduler = () => {
  if (!config.scheduler.enabled) {
    logger.info('Scheduler disabled (SCHEDULER_ENABLED=false)');
    return;
  }
  const options = { timezone: config.scheduler.timezone };

  tasks.push(
    cron.schedule(config.rates.cron, () => runJob('exchange rate sync', rateService.syncRates), options),
    cron.schedule(
      config.scheduler.cron,
      () => runJob('recurring expenses', scheduleService.generateDueExpenses),
      options,
    ),
    cron.schedule('30 3 * * *', () => runJob('token cleanup', authService.purgeExpiredTokens), options),
  );
  logger.info(`Scheduler started (${tasks.length} jobs, timezone ${config.scheduler.timezone})`);
};

export const stopScheduler = () => {
  tasks.splice(0).forEach((task) => task.stop());
};
