import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const COOKIE = 'token';

export function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, env.jwtSecret, { expiresIn: `${env.jwtExpiresDays}d` });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

/** JWT lives in an httpOnly cookie, so client JavaScript can never read it. */
export function setAuthCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    maxAge: env.jwtExpiresDays * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' });
}

export function readToken(req) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[COOKIE];
}
