import express from 'express';
import * as controller from '../controllers/incomeController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/incomeValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /incomes:
 *   get:
 *     tags: [Income]
 *     summary: List your income between two dates
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, required: true, schema: { type: string, example: "2026-12-01" } }
 *       - { in: query, name: to, required: true, schema: { type: string, example: "2026-12-31" } }
 *     responses:
 *       200: { description: Income items }
 */
router.get('/', validate(schemas.incomeRangeQuery, 'query'), controller.list);

/**
 * @openapi
 * /incomes:
 *   post:
 *     tags: [Income]
 *     summary: Record an income
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [source, amount, currency, incomeDate]
 *             properties:
 *               source: { type: string, example: Salary }
 *               amount: { type: integer, example: 350000, description: Minor units (3500.00) }
 *               currency: { type: string, example: USD }
 *               incomeDate: { type: string, example: "2026-12-01" }
 *               note: { type: string }
 *     responses:
 *       201: { description: Created }
 */
router.post('/', validate(schemas.createIncomeSchema), controller.create);

/**
 * @openapi
 * /incomes/summary:
 *   get:
 *     tags: [Income]
 *     summary: Income total for a range, and per month for charts
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, required: true, schema: { type: string } }
 *       - { in: query, name: to, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: "Returns { total, baseCurrency, rows: [{ month, total }] }" }
 */
router.get('/summary', validate(schemas.incomeRangeQuery, 'query'), controller.summary);

/**
 * @openapi
 * /incomes/{id}:
 *   get:
 *     tags: [Income]
 *     summary: One income item
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Income }
 *       404: { description: Not found }
 */
router.get('/:id', validate(idParam, 'params'), controller.getOne);

/**
 * @openapi
 * /incomes/{id}:
 *   patch:
 *     tags: [Income]
 *     summary: Edit an income (send the current version)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [version]
 *             properties:
 *               version: { type: integer }
 *               source: { type: string }
 *               amount: { type: integer }
 *               currency: { type: string }
 *               incomeDate: { type: string }
 *               note: { type: string }
 *     responses:
 *       200: { description: Updated }
 *       409: { description: Changed since you loaded it }
 */
router.patch(
  '/:id',
  validate(idParam, 'params'),
  validate(schemas.updateIncomeSchema),
  controller.update,
);

/**
 * @openapi
 * /incomes/{id}:
 *   delete:
 *     tags: [Income]
 *     summary: Delete an income (soft delete)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Deleted }
 */
router.delete('/:id', validate(idParam, 'params'), controller.remove);

export default router;
