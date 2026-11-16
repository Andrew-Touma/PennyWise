import mysql from 'mysql2/promise';
import config from './env.js';

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.name,
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: config.db.poolLimit,
  queueLimit: 0,
  enableKeepAlive: true,
  timezone: 'Z', // store and read everything in UTC
  dateStrings: true, // DATE columns come back as 'YYYY-MM-DD', no timezone shifting
  supportBigNumbers: true, // BIGINT money columns stay exact
  bigNumberStrings: false, // returned as numbers unless too large to be safe
});

/** Run a parameterized query and return the rows (or the result header for writes). */
export const query = async (sql, params = []) => {
  const [rows] = await pool.query(sql, params);
  return rows;
};

/** Run several queries atomically. The callback receives a dedicated connection. */
export const withTransaction = async (callback) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

export const testConnection = async () => {
  await pool.query('SELECT 1');
};