import express from 'express';
import * as controller from '../controllers/adminController.js';
import authenticate from '../middleware/authenticate.js';
import { requireRight } from '../middleware/authorize.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/adminValidators.js';

const router = express.Router();
router.use(authenticate); // every admin route needs a signed-in user with the right listed below

/**
 * @openapi
 * /admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: List users (needs users.manage)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [ACTIVE, SUSPENDED, DEACTIVATED] } }
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *     responses:
 *       200: { description: Users with pagination meta }
 *       403: { description: Missing right }
 */
router.get(
  '/users',
  requireRight('users.manage'),
  validate(schemas.userListQuery, 'query'),
  controller.listUsers,
);

/**
 * @openapi
 * /admin/users/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: One user's account details and roles (needs users.manage)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: User }
 */
router.get(
  '/users/:id',
  requireRight('users.manage'),
  validate(idParam, 'params'),
  controller.getUser,
);

/**
 * @openapi
 * /admin/users/{id}/status:
 *   patch:
 *     tags: [Admin]
 *     summary: Activate, suspend or deactivate an account. A reason is required and audited
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status, reason]
 *             properties:
 *               status: { type: string, enum: [ACTIVE, SUSPENDED, DEACTIVATED] }
 *               reason: { type: string, example: Reported for spam }
 *     responses:
 *       200: { description: Updated }
 */
router.patch(
  '/users/:id/status',
  requireRight('users.manage'),
  validate(idParam, 'params'),
  validate(schemas.userStatusBody),
  controller.changeStatus,
);

/**
 * @openapi
 * /admin/users/{id}/roles:
 *   post:
 *     tags: [Admin]
 *     summary: Grant a role to a user (needs users.manage)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleName, reason]
 *             properties:
 *               roleName: { type: string, example: ADMIN }
 *               reason: { type: string, example: New support staff }
 *     responses:
 *       200: { description: Role granted }
 */
router.post(
  '/users/:id/roles',
  requireRight('users.manage'),
  validate(idParam, 'params'),
  validate(schemas.roleBody),
  controller.grantRole,
);

/**
 * @openapi
 * /admin/users/{id}/roles/remove:
 *   post:
 *     tags: [Admin]
 *     summary: Remove a role from a user (needs users.manage). The last ADMIN cannot be removed
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleName, reason]
 *             properties:
 *               roleName: { type: string }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Role removed }
 *       409: { description: Last administrator }
 */
router.post(
  '/users/:id/roles/remove',
  requireRight('users.manage'),
  validate(idParam, 'params'),
  validate(schemas.roleBody),
  controller.revokeRole,
);

/**
 * @openapi
 * /admin/audit-logs:
 *   get:
 *     tags: [Admin]
 *     summary: Search the audit log (needs audit.view)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: actorId, schema: { type: integer } }
 *       - { in: query, name: action, schema: { type: string } }
 *       - { in: query, name: from, schema: { type: string } }
 *       - { in: query, name: to, schema: { type: string } }
 *     responses:
 *       200: { description: Audit entries }
 */
router.get(
  '/audit-logs',
  requireRight('audit.view'),
  validate(schemas.auditQuery, 'query'),
  controller.listAudit,
);

/**
 * @openapi
 * /admin/config:
 *   get:
 *     tags: [Admin]
 *     summary: System settings (needs config.manage)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Settings }
 */
router.get('/config', requireRight('config.manage'), controller.listConfig);

/**
 * @openapi
 * /admin/config/{key}:
 *   put:
 *     tags: [Admin]
 *     summary: Change one setting. Send the current version (needs config.manage)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: key, required: true, schema: { type: string, example: MAX_RECEIPT_SIZE_MB } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [value, version]
 *             properties:
 *               value: { type: string, example: '5' }
 *               version: { type: integer, example: 1 }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Updated }
 *       409: { description: Version conflict }
 */
router.put(
  '/config/:key',
  requireRight('config.manage'),
  validate(schemas.configKeyParam, 'params'),
  validate(schemas.configUpdateBody),
  controller.updateConfig,
);

/**
 * @openapi
 * /admin/metrics:
 *   get:
 *     tags: [Admin]
 *     summary: Anonymized platform counts, cached 5 minutes (needs metrics.view)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Metrics }
 */
router.get('/metrics', requireRight('metrics.view'), controller.metrics);

export default router;
