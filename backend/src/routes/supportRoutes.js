import express from 'express';
import * as controller from '../controllers/supportController.js';
import authenticate from '../middleware/authenticate.js';
import { requireRight } from '../middleware/authorize.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/supportValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /support/requests:
 *   post:
 *     tags: [Support]
 *     summary: Administrator asks a client for access to one expense (needs support.manage)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clientId, expenseId, reason]
 *             properties:
 *               clientId: { type: integer }
 *               expenseId: { type: integer }
 *               reason: { type: string, example: Client reported a wrong amount }
 *     responses:
 *       201: { description: Request created (PENDING) }
 *   get:
 *     tags: [Support]
 *     summary: Your own support requests as a client (lists requests where you are the client)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Requests }
 */
router.post(
  '/requests',
  requireRight('support.manage'),
  validate(schemas.createSupportRequestSchema),
  controller.create,
);
router.get('/requests', controller.listMine);

/**
 * @openapi
 * /support/requests/{id}/approve:
 *   post:
 *     tags: [Support]
 *     summary: Client approves access for a number of hours (1 to 168)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               hours: { type: integer, default: 24 }
 *     responses:
 *       200: { description: Approved }
 *       409: { description: Not waiting for an answer }
 */
router.post(
  '/requests/:id/approve',
  validate(idParam, 'params'),
  validate(schemas.approveSchema),
  controller.approve,
);

/**
 * @openapi
 * /support/requests/{id}/deny:
 *   post:
 *     tags: [Support]
 *     summary: Client refuses access
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Denied }
 */
router.post('/requests/:id/deny', validate(idParam, 'params'), controller.deny);

/**
 * @openapi
 * /support/requests/{id}/access:
 *   post:
 *     tags: [Support]
 *     summary: Administrator reads the approved expense (needs support.manage). Reason is audited
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string, example: Checking the reported amount }
 *     responses:
 *       200: { description: Expense details }
 *       403: { description: Not approved or expired }
 */
router.post(
  '/requests/:id/access',
  requireRight('support.manage'),
  validate(idParam, 'params'),
  validate(schemas.accessSchema),
  controller.access,
);

export default router;
