import express from 'express';
import * as authController from '../controllers/authController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { registerLimiter, loginLimiter, emailLimiter } from '../middleware/rateLimiter.js';
import * as schemas from '../validators/authValidators.js';

const router = express.Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Create a client account and email a verification link
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email, example: student@example.com }
 *               password: { type: string, example: Passw0rd12345 }
 *               defaultCurrency: { type: string, example: USD }
 *     responses:
 *       201: { description: Account created }
 *       400: { description: Validation failed }
 *       409: { description: Email already registered }
 *       429: { description: Too many requests }
 */
router.post('/register', registerLimiter, validate(schemas.registerSchema), authController.register);

/**
 * @openapi
 * /auth/verify-email:
 *   post:
 *     tags: [Auth]
 *     summary: Verify an email address with the token from the emailed link
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string, description: 64 hex characters from the email }
 *     responses:
 *       200: { description: Email verified }
 *       400: { description: Invalid or expired token }
 */
router.post('/verify-email', validate(schemas.verifyEmailSchema), authController.verifyEmail);

/**
 * @openapi
 * /auth/resend-verification:
 *   post:
 *     tags: [Auth]
 *     summary: Send a new verification link (always answers 200)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: Request accepted }
 *       429: { description: Too many requests }
 */
router.post(
  '/resend-verification',
  emailLimiter,
  validate(schemas.emailOnlySchema),
  authController.resendVerification,
);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Sign in. Returns an access token and sets the refresh token cookie
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string }
 *     responses:
 *       200: { description: Signed in }
 *       401: { description: Invalid email or password }
 *       403: { description: Email not verified or account inactive }
 *       423: { description: Account temporarily locked }
 *       429: { description: Too many failed attempts }
 */
router.post('/login', loginLimiter, validate(schemas.loginSchema), authController.login);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate the refresh cookie and get a new access token
 *     responses:
 *       200: { description: New access token issued }
 *       401: { description: Missing, invalid, expired or reused refresh token }
 */
router.post('/refresh', authController.refresh);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Sign out of this device
 *     responses:
 *       200: { description: Signed out }
 */
router.post('/logout', authController.logout);

/**
 * @openapi
 * /auth/logout-all:
 *   post:
 *     tags: [Auth]
 *     summary: Sign out of every device
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: All sessions revoked }
 *       401: { description: Not authenticated }
 */
router.post('/logout-all', authenticate, authController.logoutAll);

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Current user with roles and rights
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: The current user }
 *       401: { description: Not authenticated }
 *       403: { description: Account inactive }
 */
router.get('/me', authenticate, authController.me);

/**
 * @openapi
 * /auth/change-password:
 *   post:
 *     tags: [Auth]
 *     summary: Change your password (revokes every session)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword: { type: string }
 *               newPassword: { type: string }
 *     responses:
 *       200: { description: Password changed }
 *       400: { description: Validation failed or wrong current password }
 *       401: { description: Not authenticated }
 */
router.post(
  '/change-password',
  authenticate,
  loginLimiter,
  validate(schemas.changePasswordSchema),
  authController.changePassword,
);

/**
 * @openapi
 * /auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Email a password reset link (always answers 200)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: Request accepted }
 *       429: { description: Too many requests }
 */
router.post(
  '/forgot-password',
  emailLimiter,
  validate(schemas.emailOnlySchema),
  authController.forgotPassword,
);

/**
 * @openapi
 * /auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Set a new password with the token from the reset email
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, password]
 *             properties:
 *               token: { type: string }
 *               password: { type: string }
 *     responses:
 *       200: { description: Password updated }
 *       400: { description: Invalid or expired token }
 */
router.post(
  '/reset-password',
  emailLimiter,
  validate(schemas.resetPasswordSchema),
  authController.resetPassword,
);

export default router;
