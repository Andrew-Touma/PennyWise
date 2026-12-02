import express from 'express';
import * as controller from '../controllers/categoryController.js';
import authenticate from '../middleware/authenticate.js';
import validate from '../middleware/validate.js';
import { idParam } from '../validators/commonValidators.js';
import * as schemas from '../validators/categoryValidators.js';

const router = express.Router();
router.use(authenticate);

/**
 * @openapi
 * /categories:
 *   get:
 *     tags: [Categories]
 *     summary: List your categories (flat, or nested with tree=true)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: tree, schema: { type: boolean } }
 *       - { in: query, name: includeArchived, schema: { type: boolean } }
 *     responses:
 *       200: { description: Categories }
 *   post:
 *     tags: [Categories]
 *     summary: Create a category, optionally under a parent
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: Groceries }
 *               color: { type: string, example: '#1A2B3C' }
 *               icon: { type: string, example: cart }
 *               parentId: { type: integer, nullable: true }
 *     responses:
 *       201: { description: Category created }
 *       400: { description: Validation failed or invalid parent }
 */
router.get('/', validate(schemas.listCategoriesQuery, 'query'), controller.list);
router.post('/', validate(schemas.createCategorySchema), controller.create);

/**
 * @openapi
 * /categories/deleted:
 *   get:
 *     tags: [Categories]
 *     summary: Deleted categories you can still restore
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Recoverable categories }
 */
router.get('/deleted', controller.listDeleted);

/**
 * @openapi
 * /categories/{id}:
 *   get:
 *     tags: [Categories]
 *     summary: Get one category
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Category }
 *       404: { description: Not found }
 *   patch:
 *     tags: [Categories]
 *     summary: Update a category. Send the current version (optimistic locking)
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
 *               name: { type: string }
 *               archived: { type: boolean }
 *               parentId: { type: integer, nullable: true }
 *     responses:
 *       200: { description: Updated }
 *       409: { description: Version conflict }
 *   delete:
 *     tags: [Categories]
 *     summary: Soft delete a category and its sub-categories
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
  validate(schemas.updateCategorySchema),
  controller.update,
);
router.delete('/:id', validate(idParam, 'params'), controller.remove);

/**
 * @openapi
 * /categories/{id}/restore:
 *   post:
 *     tags: [Categories]
 *     summary: Restore a deleted category within the recovery window
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: integer } }
 *     responses:
 *       200: { description: Restored }
 *       410: { description: Recovery window ended }
 */
router.post('/:id/restore', validate(idParam, 'params'), controller.restore);

export default router;
