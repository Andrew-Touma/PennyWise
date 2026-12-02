import bcrypt from 'bcrypt';
import config from '../config/env.js';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';
import { generateToken, hashToken, signAccessToken } from '../utils/tokens.js';
import * as userModels from '../models/userModels.js';
import * as sessionModels from '../models/sessionModels.js';
import * as emailTokenModels from '../models/emailTokenModels.js';
import * as mailService from './mailService.js';

// A real bcrypt hash used when the email is unknown, so both cases take the same time (no email probing)
const DUMMY_HASH = await bcrypt.hash('timing-equaliser', config.bcryptRounds);

const invalidCredentials = () =>
  new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');

/** Sends an email without making the request wait, and without failing the request if sending fails. */
const sendInBackground = (promise, label) => {
  promise.catch((err) => logger.error(`${label} failed`, { message: err.message }));
};

const sendVerification = async (userId, email) => {
  const token = generateToken();
  await emailTokenModels.create({
    userId,
    type: 'VERIFY_EMAIL',
    tokenHash: hashToken(token),
    minutes: config.auth.verifyTokenHours * 60,
  });
  sendInBackground(mailService.sendVerificationEmail(email, token), 'Verification email');
};

/** Creates a session row and returns a new access token plus the raw refresh token. */
const issueSession = async (userId, { userAgent, ip }) => {
  const refreshToken = generateToken();
  await sessionModels.create({
    userId,
    tokenHash: hashToken(refreshToken),
    days: config.auth.refreshTokenDays,
    userAgent,
    ip,
  });
  return { accessToken: signAccessToken(userId), refreshToken };
};

const handleTokenReuse = async (userId, ip) => {
  await sessionModels.revokeAllForUser(userId);
  logger.warn('Refresh token reuse detected: all sessions revoked', { userId, ip });
  return new AppError(
    'Session is no longer valid, please sign in again',
    401,
    'REFRESH_TOKEN_REUSED',
  );
};

export const register = async ({ email, password, defaultCurrency }) => {
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  let userId;
  try {
    userId = await userModels.createWithRole({
      email,
      passwordHash,
      defaultCurrency,
      roleName: 'CLIENT',
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new AppError('This email is already registered', 409, 'EMAIL_TAKEN');
    }
    throw err;
  }

  await sendVerification(userId, email);
  return { id: userId, email, isVerified: false };
};

export const verifyEmail = async (token) => {
  const userId = await emailTokenModels.consume(hashToken(token), 'VERIFY_EMAIL');
  if (!userId) {
    throw new AppError('This verification link is invalid or has expired', 400, 'INVALID_TOKEN');
  }
  await userModels.markVerified(userId);
};

/** Always succeeds from the caller's view, so it cannot be used to discover registered emails. */
export const resendVerification = async (email) => {
  const user = await userModels.findByEmail(email);
  if (user && !user.is_verified && user.status === 'ACTIVE') {
    await sendVerification(user.id, user.email);
  }
};

export const login = async ({ email, password }, clientInfo) => {
  const user = await userModels.findByEmail(email);

  if (!user) {
    await bcrypt.compare(password, DUMMY_HASH);
    throw invalidCredentials();
  }

  if (user.is_locked) {
    throw new AppError(
      'Account temporarily locked after too many failed attempts. Try again later.',
      423,
      'ACCOUNT_LOCKED',
    );
  }
  if (user.locked_until) await userModels.resetLoginAttempts(user.id); // an old lock has expired

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    await userModels.registerFailedLogin(
      user.id,
      config.auth.maxFailedLogins,
      config.auth.lockMinutes,
    );
    logger.warn('Failed login attempt', { userId: user.id, ip: clientInfo.ip });
    throw invalidCredentials();
  }

  // Checked only after the password is correct, so only the real owner learns these details
  if (user.status !== 'ACTIVE') {
    throw new AppError('This account is suspended or deactivated', 403, 'ACCOUNT_INACTIVE');
  }
  if (!user.is_verified) {
    throw new AppError('Please verify your email before signing in', 403, 'EMAIL_NOT_VERIFIED');
  }

  await userModels.recordSuccessfulLogin(user.id);
  const tokens = await issueSession(user.id, clientInfo);
  const profile = await userModels.findAuthContext(user.id);
  return { ...tokens, user: profile };
};

export const refresh = async (rawToken, clientInfo) => {
  if (!rawToken) throw new AppError('Refresh token is missing', 401, 'REFRESH_TOKEN_MISSING');

  const session = await sessionModels.findByTokenHash(hashToken(rawToken));
  if (!session) throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');

  // A revoked token presented again was copied: shut down every session of that user
  if (session.revoked) throw await handleTokenReuse(session.user_id, clientInfo.ip);

  if (session.expired) {
    throw new AppError('Session expired, please sign in again', 401, 'REFRESH_TOKEN_EXPIRED');
  }

  // Rotation: the old token is used up. If another request claimed it first, that is reuse.
  const claimed = await sessionModels.revokeIfActive(session.id);
  if (!claimed) throw await handleTokenReuse(session.user_id, clientInfo.ip);

  const user = await userModels.findById(session.user_id);
  if (!user || user.status !== 'ACTIVE') {
    await sessionModels.revokeAllForUser(session.user_id);
    throw new AppError('This account is not active', 401, 'INVALID_REFRESH_TOKEN');
  }

  return issueSession(user.id, clientInfo);
};

export const logout = async (rawToken) => {
  if (rawToken) await sessionModels.revokeByTokenHash(hashToken(rawToken));
};

export const logoutAll = async (userId) => {
  await sessionModels.revokeAllForUser(userId);
};

export const changePassword = async (userId, { currentPassword, newPassword }) => {
  const currentHash = await userModels.findPasswordHash(userId);
  const matches = currentHash && (await bcrypt.compare(currentPassword, currentHash));
  if (!matches) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  await userModels.updatePassword(userId, await bcrypt.hash(newPassword, config.bcryptRounds));
  await sessionModels.revokeAllForUser(userId); // every device must sign in again
};

/** Always succeeds from the caller's view, so it cannot be used to discover registered emails. */
export const forgotPassword = async (email) => {
  const user = await userModels.findByEmail(email);
  if (!user || user.status !== 'ACTIVE') return;

  const token = generateToken();
  await emailTokenModels.create({
    userId: user.id,
    type: 'RESET_PASSWORD',
    tokenHash: hashToken(token),
    minutes: config.auth.resetTokenMinutes,
  });
  sendInBackground(mailService.sendPasswordResetEmail(user.email, token), 'Password reset email');
};

/** Scheduled cleanup: removes old sessions and email tokens. */
export const purgeExpiredTokens = async () => ({
  sessions: await sessionModels.purgeExpired(),
  emailTokens: await emailTokenModels.purgeExpired(),
});

export const resetPassword = async ({ token, password }) => {
  // Hash first, so a hashing failure cannot use up the one-time link
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);

  const userId = await emailTokenModels.consume(hashToken(token), 'RESET_PASSWORD');
  if (!userId) {
    throw new AppError('This reset link is invalid or has expired', 400, 'INVALID_TOKEN');
  }

  await userModels.updatePassword(userId, passwordHash);
  await sessionModels.revokeAllForUser(userId);
};
