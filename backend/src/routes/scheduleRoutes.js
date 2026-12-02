import express from 'express';
import * as controller from '../controllers/scheduleController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/scheduleValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /schedules:
 *   get:
 *     tags: [Schedules]
 *     summary: List recurring expense schedules
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Schedules }
 *   post:
 *     tags: [Schedules]
 *     summary: Create a recurring expense (the daily job creates each occurrence)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [categoryId, amount, currency, frequency, startDate]
 *             properties:
 *               categoryId: { type: integer, example: 1 }
 *               amount: { type: integer, example: 60000 }
 *               currency: { type: string, example: USD }
 *               frequency: { type: string, enum: [DAILY, WEEKLY, MONTHLY, YEARLY] }
 *               startDate: { type: string, example: '2026-12-01' }
 *               endDate: { type: string, nullable: true }
 *               description: { type: string, example: Rent }
 *     responses:
 *       201: { description: Schedule created }
 */
router.get('/', controller.list);
router.post('/', validate(schemas.createScheduleSchema), controller.create);

/**
 * @openapi
 * /schedules/{id}:
 *   get:
 *     tags: [Schedules]
 *     summary: One schedule
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Schedule }
 *   patch:
 *     tags: [Schedules]
 *     summary: Change amount, category, end date or notes
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Updated }
 *   delete:
 *     tags: [Schedules]
 *     summary: Delete a schedule (generated expenses are kept)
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
  validate(schemas.updateScheduleSchema),
  controller.update,
);
router.delete('/:id', validate(idParam, 'params'), controller.remove);

/**
 * @openapi
 * /schedules/{id}/pause:
 *   post:
 *     tags: [Schedules]
 *     summary: Stop generating expenses for this schedule
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Paused }
 */
router.post('/:id/pause', validate(idParam, 'params'), controller.pause);

/**
 * @openapi
 * /schedules/{id}/resume:
 *   post:
 *     tags: [Schedules]
 *     summary: Resume a paused schedule (missed occurrences are created on the next run)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Resumed }
 */
router.post('/:id/resume', validate(idParam, 'params'), controller.resume);

export default router;
