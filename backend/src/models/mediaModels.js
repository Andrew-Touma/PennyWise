import { query } from '../config/db.js';

export const insert = async ({ userId, fileName, mimeType, fileHash, filePath, fileSize }) => {
  const result = await query(
    `INSERT INTO media_assets (user_id, file_name, mime_type, file_hash, file_path, file_size)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, fileName, mimeType, fileHash, filePath, fileSize],
  );
  return result.insertId;
};

export const findOwned = async (userId, id) => {
  const rows = await query(
    'SELECT id, user_id, file_name, mime_type, file_hash, file_path, file_size, uploaded_at FROM media_assets WHERE id = ? AND user_id = ?',
    [id, userId],
  );
  return rows[0] || null;
};

/** Same file uploaded again by the same user: reuse the existing asset instead of storing a copy. */
export const findByHash = async (userId, fileHash) => {
  const rows = await query(
    'SELECT id, file_name, mime_type, file_path, file_size, uploaded_at FROM media_assets WHERE user_id = ? AND file_hash = ? LIMIT 1',
    [userId, fileHash],
  );
  return rows[0] || null;
};
