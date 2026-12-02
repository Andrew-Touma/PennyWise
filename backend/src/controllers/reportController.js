import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as reportService from '../services/reportService.js';

export const getSummary = asyncHandler(async (req, res) => {
  sendSuccess(res, await reportService.summary(req.user.id, req.validated.query));
});

export const exportCsv = asyncHandler(async (req, res) => {
  await reportService.streamCsv(req.user.id, req.validated.query, res);
});

export const exportPdf = asyncHandler(async (req, res) => {
  await reportService.streamPdf(req.user.id, req.validated.query, res);
});
