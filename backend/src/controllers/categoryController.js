import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as categoryService from '../services/categoryService.js';

export const list = asyncHandler(async (req, res) => {
  const data = await categoryService.listCategories(req.user.id, req.validated.query);
  sendSuccess(res, data);
});

export const create = asyncHandler(async (req, res) => {
  const data = await categoryService.createCategory(req.user.id, req.body);
  sendSuccess(res, data, 201);
});

export const getOne = asyncHandler(async (req, res) => {
  const data = await categoryService.getCategory(req.user.id, req.validated.params.id);
  sendSuccess(res, data);
});

export const update = asyncHandler(async (req, res) => {
  const data = await categoryService.updateCategory(req.user.id, req.validated.params.id, req.body);
  sendSuccess(res, data);
});

export const remove = asyncHandler(async (req, res) => {
  const data = await categoryService.deleteCategory(req.user.id, req.validated.params.id);
  sendSuccess(res, data);
});

export const listDeleted = asyncHandler(async (req, res) => {
  const data = await categoryService.listDeleted(req.user.id);
  sendSuccess(res, data);
});

export const restore = asyncHandler(async (req, res) => {
  const data = await categoryService.restoreCategory(req.user.id, req.validated.params.id);
  sendSuccess(res, data);
});
