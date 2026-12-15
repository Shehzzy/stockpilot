import { User } from '../models/User.js';
import { ApiError, forbidden } from '../utils/ApiError.js';
import { readToken, verifyToken } from '../utils/token.js';

async function userFromRequest(req) {
  const token = readToken(req);
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    return await User.findById(payload.id);
  } catch {
    return null;
  }
}

/** Requires a logged-in user. Express 5 forwards thrown errors automatically. */
export async function protect(req, _res, next) {
  const user = await userFromRequest(req);
  if (!user) throw new ApiError(401, 'Please log in to continue');
  if (user.active === false) throw new ApiError(403, 'This account has been deactivated');
  req.user = user;
  next();
}

/** Attaches req.user when a valid session exists, but never blocks. */
export async function optionalAuth(req, _res, next) {
  req.user = await userFromRequest(req);
  next();
}

/** Restricts a route to the given roles. Use after protect. */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) throw forbidden();
    next();
  };
