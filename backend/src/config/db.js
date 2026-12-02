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
  timezone: 'Z', // DATETIME values are read and written as UTC
  dateStrings: ['DATE'], // DATE columns come back as 'YYYY-MM-DD' strings, with no timezone shift
  supportBigNumbers: true,
  bigNumberStrings: false,
});

// Every new connection uses UTC for NOW(), CURRENT_TIMESTAMP and DATE_ADD, matching the app
pool.pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

/** Run a parameterized query. Returns rows for SELECT and a result header for writes. */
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
