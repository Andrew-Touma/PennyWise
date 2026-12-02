import express from 'express';
import * as controller from '../controllers/planController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import * as schemas from '../validators/planValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /plan/suggest:
 *   post:
 *     tags: [Planner]
 *     summary: Suggest budgets for a month from income, priorities and past spending
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [month, priority, hasDebt]
 *             properties:
 *               month: { type: string, example: "2026-12" }
 *               priority: { type: string, enum: [SAVINGS, BALANCED, LIFESTYLE] }
 *               hasDebt: { type: boolean }
 *               hasEmergencyFund: { type: boolean }
 *     responses:
 *       200: { description: "Buckets (savings, debt, spendable) and category suggestions" }
 *       422: { description: No income recorded for this month }
 */
router.post('/suggest', validate(schemas.questionsBody), controller.suggest);

/**
 * @openapi
 * /plan/apply:
 *   post:
 *     tags: [Planner]
 *     summary: Create budgets from accepted suggestions (overlapping ones are skipped)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [month, allocations]
 *             properties:
 *               month: { type: string, example: "2026-12" }
 *               allocations:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [categoryId, amount]
 *                   properties:
 *                     categoryId: { type: integer }
 *                     amount: { type: integer, description: Minor units }
 *     responses:
 *       200: { description: "Returns { created, skipped }" }
 */
router.post('/apply', validate(schemas.applyBody), controller.apply);

export default router;
