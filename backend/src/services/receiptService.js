import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import config from '../config/env.js';
import logger from '../config/logger.js';
import AppError from '../utils/AppError.js';
import { parseReceiptText } from '../utils/receiptParser.js';
import * as mediaModels from '../models/mediaModels.js';
import * as receiptModels from '../models/receiptModels.js';
import * as expenseService from './expenseService.js';
import { todayUtc } from '../utils/dates.js';
import * as categoryModels from '../models/categoryModels.js';

const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Checks the real file signature, not just the mimetype the client claims. */
const looksLikeImage = (buffer, mimeType) => {
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (mimeType === 'image/webp') {
    return buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
};

const toAsset = (row) => ({
  id: row.id,
  fileName: row.file_name,
  mimeType: row.mime_type,
  fileSize: row.file_size,
  uploadedAt: row.uploaded_at,
});

/**
 * Stores a receipt image. Identical files uploaded by the same user return the existing asset.
 * The database keeps a relative path; the file lives under UPLOAD_DIR/<userId>/.
 */
export const uploadReceipt = async (userId, file) => {
  if (!file) throw new AppError('Attach the image in a form field named "file"', 400, 'FILE_REQUIRED');
  if (!looksLikeImage(file.buffer, file.mimetype)) {
    throw new AppError('The file content does not match its image type', 415, 'UNSUPPORTED_MEDIA_TYPE');
  }

  const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const existing = await mediaModels.findByHash(userId, fileHash);
  if (existing) return { ...toAsset(existing), reused: true };

  const storedName = `${crypto.randomUUID()}.${EXTENSIONS[file.mimetype]}`;
  const relativePath = path.join(String(userId), storedName);
  const absolutePath = path.join(config.uploads.dir, relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, file.buffer);

  const id = await mediaModels.insert({
    userId,
    fileName: file.originalname.slice(0, 255),
    mimeType: file.mimetype,
    fileHash,
    filePath: relativePath,
    fileSize: file.size,
  });
  const row = await mediaModels.findOwned(userId, id);
  return { ...toAsset(row), reused: false };
};

/** Returns the absolute path and metadata for an asset the user owns. */
export const getReceiptFile = async (userId, id) => {
  const asset = await mediaModels.findOwned(userId, id);
  if (!asset) throw new AppError('Receipt not found', 404, 'NOT_FOUND');
  return {
    absolutePath: path.join(config.uploads.dir, asset.file_path),
    mimeType: asset.mime_type,
    fileName: asset.file_name,
  };
};

// Tesseract is heavy, so scans run one at a time through this queue
let ocrQueue = Promise.resolve();
const runOneAtATime = (task) => {
  const run = ocrQueue.then(task, task);
  ocrQueue = run.catch(() => { });
  return run;
};

const runOcr = async (absolutePath) => {
  // Loaded only when a scan is requested, so the server starts quickly without it
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(config.ocr.languages);
  try {
    const { data } = await worker.recognize(absolutePath);
    return { text: data.text, confidence: data.confidence };
  } finally {
    await worker.terminate();
  }
};

const DEFAULT_CATEGORY_NAME = 'Uncategorized';

/** Returns the user's "Uncategorized" category, creating it the first time it's needed. */
const ensureDefaultCategory = async (userId) => {
  const rows = await categoryModels.listActive(userId, false);
  const found = rows.find((row) => row.name === DEFAULT_CATEGORY_NAME);
  if (found) return found.id;
  return categoryModels.insert({ userId, name: DEFAULT_CATEGORY_NAME });
};

/**
 * Reads a stored receipt, saves what it found, and creates the expense from it.
 * One receipt produces at most one expense (the idempotency key is based on the asset).
 */
export const scanReceipt = async (userId, assetId, options = {}) => {
  const file = await getReceiptFile(userId, assetId);
  const extractionId = await receiptModels.createPending(assetId);

  const extraction = await runOneAtATime(async () => {
    try {
      const { text, confidence } = await runOcr(file.absolutePath);
      const parsed = parseReceiptText(text);
      await receiptModels.markDone(extractionId, {
        rawText: text,
        amountMinor: parsed.amountMinor,
        expenseDate: parsed.expenseDate,
        merchant: parsed.merchant,
        confidence: Math.round(confidence) / 100,
      });
      logger.info('Receipt scanned', { userId, assetId, extractionId });
    } catch (err) {
      await receiptModels.markFailed(extractionId);
      logger.error('Receipt scan failed', { userId, assetId, message: err.message });
    }
    return getExtraction(userId, extractionId);
  });

  if (extraction.status !== 'DONE') {
    return { ...extraction, expense: null, expenseSkipped: 'OCR_FAILED' };
  }
  if (!extraction.amount || extraction.amount <= 0) {
    return { ...extraction, expense: null, expenseSkipped: 'AMOUNT_NOT_FOUND' };
  }
  const categoryId = options.categoryId || (await ensureDefaultCategory(userId));
  const { expense, replayed } = await expenseService.createExpense(
    userId,
    {
      amount: extraction.amount,
      currency: options.currency || config.baseCurrency,
      categoryId: categoryId,
      expenseDate: extraction.expenseDate || todayUtc(),
      paymentMethod: options.paymentMethod ?? null,
      description: options.description || extraction.merchant || 'Receipt',
      receiptId: assetId,
    },
    { idempotencyKey: `receipt-asset-${assetId}` },
  );

  return { ...extraction, expense, expenseSkipped: null, expenseReplayed: replayed };
};

export const getExtraction = async (userId, extractionId) => {
  const row = await receiptModels.findExtractionOwned(userId, extractionId);
  if (!row) throw new AppError('Extraction not found', 404, 'NOT_FOUND');
  return {
    id: row.id,
    assetId: row.asset_id,
    status: row.status,
    amount: row.extracted_amount,
    expenseDate: row.extracted_date,
    merchant: row.merchant,
    confidence: row.confidence === null ? null : Number(row.confidence),
    processedAt: row.processed_at,
    rawText: row.raw_text,
  };
};
