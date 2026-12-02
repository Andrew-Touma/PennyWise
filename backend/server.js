import app from './src/app.js';
import config from './src/config/env.js';
import logger from './src/config/logger.js';
import { pool, testConnection } from './src/config/db.js';
import { startScheduler, stopScheduler } from './src/services/scheduler.js';

const start = async () => {
  try {
    await testConnection();
    logger.info(`MySQL connected (${config.db.name})`);

    const server = app.listen(config.port, () => {
      logger.info(`Server running on port ${config.port} [${config.env}]`);
      if (!config.isProd) logger.info(`Swagger docs: http://localhost:${config.port}/api-docs`);
    });

    startScheduler();

    const shutdown = (signal) => {
      logger.info(`${signal} received, shutting down`);
      stopScheduler();
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    logger.error(`Failed to start: ${err.message}`);
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: String(reason) });
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { message: err.message, stack: err.stack });
  process.exit(1);
});

start();
