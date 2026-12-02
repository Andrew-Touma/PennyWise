import express from 'express';
import * as controller from '../controllers/receiptController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { receiptUpload } from '../middleware/upload.js';
import { idParam } from '../validators/commonValidators.js';
import { scanBody } from '../validators/receiptValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /receipts:
 *   post:
 *     tags: [Receipts]
 *     summary: Upload a receipt image (JPEG, PNG or WEBP, multipart field "file")
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file: { type: string, format: binary }
 *     responses:
 *       201: { description: Stored. Use the returned id as receiptId on an expense }
 *       200: { description: Identical file already stored, existing id returned }
 *       415: { description: Unsupported type }
 *       413: { description: File too large }
 */
router.post('/', receiptUpload, controller.upload);

/**
 * @openapi
 * /receipts/extractions/{id}:
 *   get:
 *     tags: [Receipts]
 *     summary: Result of a receipt scan (suggested amount, date and merchant)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Extraction result }
 *       404: { description: Not found }
 */
router.get('/extractions/:id', validate(idParam, 'params'), controller.extraction);

/**
 * @openapi
 * /receipts/{id}:
 *   get:
 *     tags: [Receipts]
 *     summary: Download or view one of your receipt images
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: The image }
 *       404: { description: Not found }
 */
router.get('/:id', validate(idParam, 'params'), controller.download);

/**
 * @openapi
 * /receipts/{id}/scan:
 *   post:
 *     tags: [Receipts]
 *     summary: Read a stored receipt with OCR and create the expense from it
 *     description: Creates one expense per receipt. Scanning again returns the same expense.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               categoryId: { type: integer }
 *               currency: { type: string, example: USD }
 *               paymentMethod: { type: string, example: Card }
 *               description: { type: string, example: Lunch }
 *     responses:
 *       200: { description: "Extraction plus expense (or expenseSkipped with the reason)" }
 *       400: { description: Category not found or not available }
 *       404: { description: Receipt not found }
 */
router.post(
  '/:id/scan',
  validate(idParam, 'params'),
  validate(scanBody),
  controller.scan,
);;

export default router;
