import express from 'express';
import * as controller from '../controllers/reportController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import * as schemas from '../validators/reportValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /reports/summary:
 *   get:
 *     tags: [Reports]
 *     summary: Totals grouped by category or by month, in the base currency
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, required: true, schema: { type: string, example: '2026-11-01' } }
 *       - { in: query, name: to, required: true, schema: { type: string, example: '2026-11-30' } }
 *       - { in: query, name: groupBy, schema: { type: string, enum: [category, month] } }
 *     responses:
 *       200: { description: Report }
 */
router.get('/summary', validate(schemas.reportQuery, 'query'), controller.getSummary);

/**
 * @openapi
 * /reports/export/csv:
 *   get:
 *     tags: [Reports]
 *     summary: Download expenses as CSV
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, required: true, schema: { type: string } }
 *       - { in: query, name: to, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: CSV file }
 */
router.get('/export/csv', validate(schemas.exportQuery, 'query'), controller.exportCsv);

/**
 * @openapi
 * /reports/export/pdf:
 *   get:
 *     tags: [Reports]
 *     summary: Download expenses as PDF
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: from, required: true, schema: { type: string } }
 *       - { in: query, name: to, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: PDF file }
 */
router.get('/export/pdf', validate(schemas.exportQuery, 'query'), controller.exportPdf);

export default router;
