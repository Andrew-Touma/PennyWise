import express from 'express';
import * as controller from '../controllers/budgetController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/budgetValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /budgets:
 *   get:
 *     tags: [Budgets]
 *     summary: List your budgets with spent amount, remaining and status
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Budgets with calculated status }
 *   post:
 *     tags: [Budgets]
 *     summary: Create a category budget (categoryId) or an overall budget (categoryId null)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, periodStart, periodEnd]
 *             properties:
 *               categoryId: { type: integer, nullable: true }
 *               amount: { type: integer, example: 50000 }
 *               periodStart: { type: string, example: '2026-11-01' }
 *               periodEnd: { type: string, example: '2026-11-30' }
 *     responses:
 *       201: { description: Budget created }
 *       409: { description: Overlapping budget for the same scope }
 */
router.get('/', controller.list);
router.post('/', validate(schemas.createBudgetSchema), controller.create);

/**
 * @openapi
 * /budgets/summary:
 *   get:
 *     tags: [Budgets]
 *     summary: Monthly totals and budget statuses (cached 60 seconds)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: month, required: true, schema: { type: string, example: '2026-11' } }
 *     responses:
 *       200: { description: Monthly summary }
 */
router.get('/summary', validate(schemas.summaryQuery, 'query'), controller.summary);

/**
 * @openapi
 * /budgets/{id}:
 *   get:
 *     tags: [Budgets]
 *     summary: One budget with its spent amount and status
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Budget }
 *   patch:
 *     tags: [Budgets]
 *     summary: Change amount or period
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Updated }
 *   delete:
 *     tags: [Budgets]
 *     summary: Delete a budget
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Deleted }
 */
router.get('/:id', validate(idParam, 'params'), controller.getOne);
router.patch(
  '/:id',
  validate(idParam, 'params'),
  validate(schemas.updateBudgetSchema),
  controller.update,
);
router.delete('/:id', validate(idParam, 'params'), controller.remove);

export default router;
