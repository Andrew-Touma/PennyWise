import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as templateService from '../services/templateService.js';

// Admin
export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await templateService.listTemplates());
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await templateService.getTemplate(req.validated.params.id));
});

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await templateService.createTemplate(req.user, req.body, req.ip), 201);
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await templateService.updateTemplate(req.user, req.validated.params.id, req.body, req.ip),
  );
});

export const remove = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await templateService.deleteTemplate(req.user, req.validated.params.id, req.body.reason, req.ip),
  );
});

// Client
export const clientList = asyncHandler(async (req, res) => {
  sendSuccess(res, await templateService.listTemplates());
});

export const apply = asyncHandler(async (req, res) => {
  sendSuccess(res, await templateService.applyTemplate(req.user.id, req.validated.params.id));
});