import express from 'express';
import * as controller from '../controllers/templateController.js';
import authenticate from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/templateValidators.js';

const router = express.Router();
router.use(authenticate, requireRole('ADMIN'));

/**
 * @openapi
 * /admin/templates:
 *   get:
 *     tags: [Admin]
 *     summary: List category templates (admin)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Templates }
 */
router.get('/', controller.list);

/**
 * @openapi
 * /admin/templates:
 *   post:
 *     tags: [Admin]
 *     summary: Create a category template (admin)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, items, reason]
 *             properties:
 *               name: { type: string, example: Freelancer }
 *               description: { type: string, example: Starter set for freelancers }
 *               items:
 *                 type: array
 *                 items: { type: object, required: [name], properties: { name: { type: string }, color: { type: string, example: '#3b82f6' }, icon: { type: string } } }
 *               reason: { type: string, example: Added for the onboarding list }
 *     responses:
 *       201: { description: Created }
 *       409: { description: Name already used }
 */
router.post('/', validate(schemas.templateBody), controller.create);

/**
 * @openapi
 * /admin/templates/{id}:
 *   get:
 *     tags: [Admin]
 *     summary: One template with its categories (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Template }
 *       404: { description: Not found }
 */
router.get('/:id', validate(idParam, 'params'), controller.getOne);

/**
 * @openapi
 * /admin/templates/{id}:
 *   patch:
 *     tags: [Admin]
 *     summary: Edit a template. Sending items replaces the whole list (admin)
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
 *               name: { type: string }
 *               description: { type: string }
 *               items: { type: array, items: { type: object, required: [name] } }
 *               reason: { type: string }
 *     responses:
 *       200: { description: Updated }
 */
router.patch(
  '/:id',
  validate(idParam, 'params'),
  validate(schemas.templateUpdateBody),
  controller.update,
);

/**
 * @openapi
 * /admin/templates/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Delete a template (soft delete, admin)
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
 *               reason: { type: string, example: No longer needed }
 *     responses:
 *       200: { description: Deleted }
 */
router.delete(
  '/:id',
  validate(idParam, 'params'),
  validate(schemas.templateDeleteBody),
  controller.remove,
);

export default router;