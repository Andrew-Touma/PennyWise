import config from '../config/env.js';

export const REFRESH_COOKIE = 'refreshToken';

const baseOptions = {
  httpOnly: true, // JavaScript in the browser cannot read it, so XSS can't steal it
  secure: config.isProd, // HTTPS only in production
  sameSite: 'strict', // never sent on requests that start from another site (CSRF protection)
  path: '/api/v1/auth', // only sent to the auth endpoints, not every request
};

export const setRefreshCookie = (res, token) => {
  res.cookie(REFRESH_COOKIE, token, {
    ...baseOptions,
    maxAge: config.auth.refreshTokenDays * 24 * 60 * 60 * 1000,
  });
};

export const clearRefreshCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE, baseOptions);
};