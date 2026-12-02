import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';
import * as userModels from '../models/userModels.js';

// Checks the Bearer access token and loads the user's current status, roles and rights into req.user
const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Access token expired', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid access token', 401, 'INVALID_TOKEN');
  }

  const user = await userModels.findAuthContext(Number(payload.sub));
  if (!user) throw new AppError('Account not found', 401, 'UNAUTHORIZED');
  if (user.status !== 'ACTIVE') {
    throw new AppError('This account is suspended or deactivated', 403, 'ACCOUNT_INACTIVE');
  }

  req.user = user;
  next();
});

export default authenticate;
