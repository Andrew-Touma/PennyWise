import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as supportService from '../services/supportService.js';

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await supportService.createRequest(req.user, req.body, req.ip), 201);
});

export const listMine = asyncHandler(async (req, res) => {
  sendSuccess(res, await supportService.listForClient(req.user.id));
});

export const approve = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await supportService.approve(req.user.id, req.validated.params.id, req.body.hours),
  );
});

export const deny = asyncHandler(async (req, res) => {
  sendSuccess(res, await supportService.deny(req.user.id, req.validated.params.id));
});

export const access = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await supportService.accessExpense(req.user, req.validated.params.id, req.body, req.ip),
  );
});
