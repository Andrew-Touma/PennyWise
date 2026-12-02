import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as incomeService from '../services/incomeService.js';

export const list = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.listIncome(req.user.id, req.validated.query));
});

export const getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.getIncome(req.user.id, req.validated.params.id));
});

export const create = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.createIncome(req.user.id, req.body), 201);
});

export const update = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.updateIncome(req.user.id, req.validated.params.id, req.body));
});

export const remove = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.deleteIncome(req.user.id, req.validated.params.id));
});

export const summary = asyncHandler(async (req, res) => {
  sendSuccess(res, await incomeService.incomeSummary(req.user.id, req.validated.query));
});
