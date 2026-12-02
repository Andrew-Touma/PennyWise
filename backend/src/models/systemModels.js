import { query } from '../config/db.js';

export const pingDatabase = async () => {
  await query('SELECT 1');
};
