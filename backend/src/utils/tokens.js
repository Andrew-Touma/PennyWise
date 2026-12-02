import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import config from '../config/env.js';

const ISSUER = 'expense-tracker-api';

/** 64 random hex characters (256 bits). Used for refresh, verification and reset tokens. */
export const generateToken = () => crypto.randomBytes(32).toString('hex');

/** SHA-256 hex digest. Only this hash is stored in the database, never the token itself. */
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const signAccessToken = (userId) =>
  jwt.sign({}, config.jwt.accessSecret, {
    subject: String(userId),
    expiresIn: config.jwt.accessExpiresIn,
    issuer: ISSUER,
    algorithm: 'HS256',
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, config.jwt.accessSecret, { issuer: ISSUER, algorithms: ['HS256'] });