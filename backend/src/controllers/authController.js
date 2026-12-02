import config from '../config/env.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { REFRESH_COOKIE, setRefreshCookie, clearRefreshCookie } from '../utils/cookies.js';
import * as authService from '../services/authService.js';

const clientInfo = (req) => ({
  userAgent: (req.get('user-agent') || '').slice(0, 255) || null,
  ip: req.ip,
});

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  sendSuccess(res, { user, message: 'Account created. Please check your email to verify it.' }, 201);
});

export const verifyEmail = asyncHandler(async (req, res) => {
  await authService.verifyEmail(req.body.token);
  sendSuccess(res, { message: 'Email verified. You can now sign in.' });
});

export const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerification(req.body.email);
  sendSuccess(res, {
    message: 'If that account exists and is not verified, a new link has been sent.',
  });
});

export const login = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.login(req.body, clientInfo(req));
  setRefreshCookie(res, refreshToken);
  sendSuccess(res, {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: config.jwt.accessExpiresIn,
    user,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  try {
    const { accessToken, refreshToken } = await authService.refresh(
      req.cookies?.[REFRESH_COOKIE],
      clientInfo(req),
    );
    setRefreshCookie(res, refreshToken);
    sendSuccess(res, { accessToken, tokenType: 'Bearer', expiresIn: config.jwt.accessExpiresIn });
  } catch (err) {
    if (err.statusCode === 401) clearRefreshCookie(res); // stop sending a dead token
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Signed out' });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user.id);
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Signed out of all devices' });
});

export const me = asyncHandler(async (req, res) => {
  sendSuccess(res, { user: req.user });
});

export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Password changed. Please sign in again.' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  sendSuccess(res, { message: 'If that account exists, a password reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  clearRefreshCookie(res);
  sendSuccess(res, { message: 'Password updated. You can now sign in.' });
});
