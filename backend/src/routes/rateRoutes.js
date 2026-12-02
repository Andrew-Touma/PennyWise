import express from 'express';
import * as controller from '../controllers/rateController.js';
import authenticate from '../middleware/authenticate.js';
import { requireRight } from '../middleware/authorize.js';
import validate from '../middleware/validate.js';
import * as schemas from '../validators/rateValidators.js';

const router = express.Router();

/**
 * @openapi
 * /rates:
 *   get:
 *     tags: [Rates]
 *     summary: Exchange rate for a currency on a date (latest on or before that date)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: currency, required: true, schema: { type: string, example: EUR } }
 *       - { in: query, name: date, required: true, schema: { type: string, example: '2026-11-01' } }
 *     responses:
 *       200: { description: Rate }
 *       404: { description: No rate available }
 */
router.get('/', authenticate, validate(schemas.rateQuery, 'query'), controller.getRate);

/**
 * @openapi
 * /rates/supported:
 *   get:
 *     tags: [Rates]
 *     summary: Base currency and the supported currencies
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Currency list }
 */
router.get('/supported', authenticate, controller.supported);

/**
 * @openapi
 * /rates/sync:
 *   post:
 *     tags: [Rates]
 *     summary: Download the latest rates now (needs right config.manage)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Rates stored }
 *       403: { description: Missing right }
 */
router.post('/sync', authenticate, requireRight('config.manage'), controller.sync);

export default router;
