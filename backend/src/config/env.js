import 'dotenv/config';
import path from 'node:path';
import Joi from 'joi';

// Every setting the app uses is declared here. Invalid or missing values stop the app at startup.
const schema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(5000),
  CLIENT_URL: Joi.string().uri().default('http://localhost:3000'),
  LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'http', 'debug').default('info'),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(3306),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_POOL_LIMIT: Joi.number().integer().min(1).max(100).default(10),

  BCRYPT_ROUNDS: Joi.number().integer().min(10).max(15).default(12),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES: Joi.string().default('15m'),
  REFRESH_TOKEN_DAYS: Joi.number().integer().min(1).max(90).default(7),

  SMTP_HOST: Joi.string().allow('').default(''),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_SECURE: Joi.boolean().default(false),
  SMTP_USER: Joi.string().allow('').default(''),
  SMTP_PASS: Joi.string().allow('').default(''),
  MAIL_FROM: Joi.string().default('Expense Tracker <no-reply@expensetracker.test>'),

  BASE_CURRENCY: Joi.string().length(3).uppercase().default('USD'),
  SUPPORTED_CURRENCIES: Joi.string().default('USD,EUR,GBP'),
  EXCHANGE_API_URL: Joi.string().uri().default('https://api.frankfurter.dev/v1'),
  RATE_SYNC_CRON: Joi.string().default('0 6 * * *'),

  SCHEDULER_ENABLED: Joi.boolean().default(true),
  SCHEDULE_CRON: Joi.string().default('5 0 * * *'),
  SCHEDULER_TZ: Joi.string().default('UTC'),

  RECOVERY_DAYS: Joi.number().integer().min(1).max(365).default(30),
  UPLOAD_DIR: Joi.string().default('uploads'),
  RECEIPT_MAX_MB: Joi.number().integer().min(1).max(20).default(5),
}).unknown(true);

const { error, value: env } = schema.validate(process.env, { abortEarly: false });

if (error) {
  console.error('Invalid environment configuration:');
  error.details.forEach((d) => console.error(` - ${d.message}`));
  process.exit(1);
}

if (env.NODE_ENV === 'production' && !env.SMTP_HOST) {
  console.error('Invalid environment configuration:\n - SMTP_HOST is required in production');
  process.exit(1);
}

const currencies = env.SUPPORTED_CURRENCIES.split(',')
  .map((c) => c.trim().toUpperCase())
  .filter(Boolean);
if (!currencies.includes(env.BASE_CURRENCY)) currencies.push(env.BASE_CURRENCY);

const config = {
  env: env.NODE_ENV,
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  clientUrl: env.CLIENT_URL,
  logLevel: env.LOG_LEVEL,
  bcryptRounds: env.BCRYPT_ROUNDS,

  baseCurrency: env.BASE_CURRENCY,
  currencies,

  db: {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    name: env.DB_NAME,
    poolLimit: env.DB_POOL_LIMIT,
  },

  jwt: {
    accessSecret: env.JWT_ACCESS_SECRET,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES,
  },

  auth: {
    refreshTokenDays: env.REFRESH_TOKEN_DAYS,
    maxFailedLogins: 5,
    lockMinutes: 15,
    verifyTokenHours: 24,
    resetTokenMinutes: 60,
  },

  smtp: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM,
  },

  rates: {
    apiUrl: env.EXCHANGE_API_URL.replace(/\/$/, ''),
    cron: env.RATE_SYNC_CRON,
  },

  scheduler: {
    enabled: env.SCHEDULER_ENABLED,
    cron: env.SCHEDULE_CRON,
    timezone: env.SCHEDULER_TZ,
  },

  recovery: {
    days: env.RECOVERY_DAYS,
  },

  uploads: {
    dir: path.resolve(process.cwd(), env.UPLOAD_DIR),
    maxBytes: env.RECEIPT_MAX_MB * 1024 * 1024,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  },

  budget: {
    warnPercent: 80,
  },

  ocr: {
    // Tesseract language packs. Downloaded on first use, which needs internet once.
    languages: 'eng+fra',
  },
};

export default config;
