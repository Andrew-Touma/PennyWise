import { query } from '../config/db.js';

const EXTRACTION_COLUMNS = `e.id, e.asset_id, e.raw_text, e.extracted_amount, e.extracted_date,
  e.merchant, e.confidence, e.status, e.processed_at`;

export const createPending = async (assetId) => {
  const result = await query(
    "INSERT INTO receipt_extractions (asset_id, status) VALUES (?, 'PENDING')",
    [assetId],
  );
  return result.insertId;
};

export const markDone = (id, { rawText, amountMinor, expenseDate, merchant, confidence }) =>
  query(
    `UPDATE receipt_extractions
     SET status = 'DONE', raw_text = ?, extracted_amount = ?, extracted_date = ?,
         merchant = ?, confidence = ?, processed_at = NOW()
     WHERE id = ?`,
    [rawText, amountMinor, expenseDate, merchant, confidence, id],
  );

export const markFailed = (id) =>
  query(
    "UPDATE receipt_extractions SET status = 'FAILED', processed_at = NOW() WHERE id = ?",
    [id],
  );

/** Only returns the extraction when the receipt it belongs to is owned by this user. */
export const findExtractionOwned = async (userId, extractionId) => {
  const rows = await query(
    `SELECT ${EXTRACTION_COLUMNS}
     FROM receipt_extractions e
     JOIN media_assets m ON m.id = e.asset_id
     WHERE e.id = ? AND m.user_id = ?`,
    [extractionId, userId],
  );
  return rows[0] || null;
};
