import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import * as receiptService from '../services/receiptService.js';

export const upload = asyncHandler(async (req, res) => {
  const asset = await receiptService.uploadReceipt(req.user.id, req.file);
  sendSuccess(res, asset, asset.reused ? 200 : 201);
});

export const download = asyncHandler(async (req, res) => {
  const file = await receiptService.getReceiptFile(req.user.id, req.validated.params.id);
  res.type(file.mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(file.absolutePath);
});

export const scan = asyncHandler(async (req, res) => {
  sendSuccess(
    res,
    await receiptService.scanReceipt(req.user.id, req.validated.params.id, req.body),
  );
});

export const extraction = asyncHandler(async (req, res) => {
  sendSuccess(res, await receiptService.getExtraction(req.user.id, req.validated.params.id));
});
