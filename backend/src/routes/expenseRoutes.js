import express from 'express';
import * as controller from '../controllers/expenseController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/expenseValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /expenses:
 *   get:
 *     tags: [Expenses]
 *     summary: List your expenses with filters, sorting and pagination
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, schema: { type: string, example: '2026-11-01' } }
 *       - { in: query, name: to, schema: { type: string, example: '2026-11-30' } }
 *       - { in: query, name: categoryId, schema: { type: integer } }
 *       - { in: query, name: currency, schema: { type: string, example: EUR } }
 *       - { in: query, name: minAmount, schema: { type: integer, description: minor units } }
 *       - { in: query, name: maxAmount, schema: { type: integer } }
 *       - { in: query, name: search, schema: { type: string } }
 *       - { in: query, name: sort, schema: { type: string, enum: [date, amount, created] } }
 *       - { in: query, name: order, schema: { type: string, enum: [asc, desc] } }
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 20, maximum: 100 } }
 *     responses:
 *       200: { description: Expenses with pagination meta }
 *   post:
 *     tags: [Expenses]
 *     summary: Create an expense (amounts in minor units, e.g. 1250 = 12.50)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: header, name: Idempotency-Key, required: false, schema: { type: string, maxLength: 64 } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, currency, categoryId, expenseDate]
 *             properties:
 *               amount: { type: integer, example: 1250 }
 *               currency: { type: string, example: EUR }
 *               categoryId: { type: integer, example: 1 }
 *               expenseDate: { type: string, example: '2026-11-16' }
 *               paymentMethod: { type: string, example: card }
 *               description: { type: string, example: Lunch }
 *               receiptId: { type: integer, nullable: true }
 *     responses:
 *       201: { description: Created, including any budget alerts }
 *       200: { description: Replayed idempotent request }
 *       400: { description: Validation failed or invalid category }
 *       422: { description: No exchange rate available }
 */
router.get('/', validate(schemas.listExpensesQuery, 'query'), controller.list);
router.post('/', validate(schemas.createExpenseSchema), controller.create);

/**
 * @openapi
 * /expenses/deleted:
 *   get:
 *     tags: [Expenses]
 *     summary: Deleted expenses you can still restore
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Recoverable expenses }
 */
router.get('/deleted', controller.listDeleted);

/**
 * @openapi
 * /expenses/{id}:
 *   get:
 *     tags: [Expenses]
 *     summary: Get one expense
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Expense }
 *       404: { description: Not found }
 *   patch:
 *     tags: [Expenses]
 *     summary: Update an expense. Send the current version (optimistic locking)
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
 *               version: { type: integer, example: 0 }
 *               amount: { type: integer, example: 1400 }
 *               description: { type: string }
 *     responses:
 *       200: { description: Updated }
 *       409: { description: Version conflict }
 *   delete:
 *     tags: [Expenses]
 *     summary: Soft delete an expense (recoverable)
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
  validate(schemas.updateExpenseSchema),
  controller.update,
);
router.delete('/:id', validate(idParam, 'params'), controller.remove);

/**
 * @openapi
 * /expenses/{id}/restore:
 *   post:
 *     tags: [Expenses]
 *     summary: Restore a deleted expense within the recovery window
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Restored }
 *       410: { description: Recovery window ended }
 */
router.post('/:id/restore', validate(idParam, 'params'), controller.restore);

export default router;
