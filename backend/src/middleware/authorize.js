import AppError from '../utils/AppError.js';

const requireLogin = (req) => {
  if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
};

const forbidden = () => new AppError('You do not have permission to do this', 403, 'FORBIDDEN');

/** The user must hold at least ONE of the listed roles. Use after authenticate. */
export const requireRole =
  (...roles) =>
  (req, res, next) => {
    requireLogin(req);
    if (!roles.some((role) => req.user.roles.includes(role))) throw forbidden();
    next();
  };

/** The user must hold ALL of the listed rights. Use after authenticate. */
export const requireRight =
  (...rights) =>
  (req, res, next) => {
    requireLogin(req);
    if (!rights.every((right) => req.user.rights.includes(right))) throw forbidden();
    next();
  };
