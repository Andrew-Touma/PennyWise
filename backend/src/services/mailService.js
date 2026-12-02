import nodemailer from 'nodemailer';
import config from '../config/env.js';
import logger from '../config/logger.js';

let transporterPromise = null;

const createTransporter = async () => {
  if (config.smtp.host) {
    return nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      requireTLS: !config.smtp.secure, // never fall back to plain text, because the password travels here
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
  }

  // Development fallback: a free throw-away inbox from ethereal.email
  const account = await nodemailer.createTestAccount();
  logger.info(`No SMTP configured: using a temporary Ethereal inbox (${account.user})`);
  return nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  });
};

const getTransporter = () => {
  if (!transporterPromise) {
    transporterPromise = createTransporter().catch((err) => {
      transporterPromise = null; // allow a retry on the next email
      throw err;
    });
  }
  return transporterPromise;
};

const sendMail = async ({ to, subject, text, html }) => {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({ from: config.smtp.from, to, subject, text, html });
  const previewUrl = nodemailer.getTestMessageUrl(info); // only exists for Ethereal
  if (previewUrl) logger.info(`Email preview (Ethereal): ${previewUrl}`);
  return info;
};

const buildLink = (path, token) => `${config.clientUrl}${path}?token=${token}`;

export const sendVerificationEmail = async (to, token) => {
  const url = buildLink('/verify-email', token);
  if (!config.isProd) logger.info(`[DEV ONLY] Verification link for ${to}: ${url}`);

  await sendMail({
    to,
    subject: 'Verify your Expense Tracker account',
    text: `Welcome to Expense Tracker!\n\nVerify your email (valid for ${config.auth.verifyTokenHours} hours):\n${url}\n\nIf you did not create an account, ignore this email.`,
    html: `<p>Welcome to Expense Tracker!</p><p><a href="${url}">Verify my email</a></p><p>This link is valid for ${config.auth.verifyTokenHours} hours. If you did not create an account, ignore this email.</p>`,
  });
};

export const sendPasswordResetEmail = async (to, token) => {
  const url = buildLink('/reset-password', token);
  if (!config.isProd) logger.info(`[DEV ONLY] Password reset link for ${to}: ${url}`);

  await sendMail({
    to,
    subject: 'Reset your Expense Tracker password',
    text: `We received a request to reset your password. Open this link (valid for ${config.auth.resetTokenMinutes} minutes):\n${url}\n\nIf you did not ask for this, ignore this email. Your password stays unchanged.`,
    html: `<p>We received a request to reset your password.</p><p><a href="${url}">Choose a new password</a></p><p>This link is valid for ${config.auth.resetTokenMinutes} minutes. If you did not ask for this, ignore this email.</p>`,
  });
};
