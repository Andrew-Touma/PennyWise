import express from 'express';
import * as controller from '../controllers/templateController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /categories/templates:
 *   get:
 *     tags: [Categories]
 *     summary: List the category templates available for onboarding
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Templates }
 */
router.get('/', controller.clientList);

/**
 * @openapi
 * /categories/templates/{id}/apply:
 *   post:
 *     tags: [Categories]
 *     summary: Add a template's categories to your list (names you already have are skipped)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: "Returns { added, skipped }" }
 *       404: { description: Template not found }
 */
router.post('/:id/apply', validate(idParam, 'params'), controller.apply);

export default router;