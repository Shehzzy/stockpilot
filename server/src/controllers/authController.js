import { z } from 'zod';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../utils/token.js';
import { PUBLIC_ROLES } from '../config/roles.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  role: z.enum(PUBLIC_ROLES).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100).optional().or(z.literal('')),
});

function sendSession(res, user, status = 200) {
  setAuthCookie(res, signToken(user));
  res.status(status).json({ user });
}

export async function register(req, res) {
  const { role, ...data } = req.body;
  const user = await User.create({ ...data, role: role || PUBLIC_ROLES[0] });
  sendSession(res, user, 201);
}

export async function login(req, res) {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  // Same message for unknown email and wrong password: no account enumeration.
  if (!user || !(await user.comparePassword(req.body.password))) {
    throw new ApiError(401, 'Incorrect email or password', { password: 'Incorrect email or password' });
  }
  if (user.active === false) throw new ApiError(403, 'This account has been deactivated');
  sendSession(res, user);
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
}

export function me(req, res) {
  res.json({ user: req.user });
}

export async function updateProfile(req, res) {
  const user = await User.findById(req.user._id).select('+password');
  const { name, phone, currentPassword, newPassword } = req.body;
  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (newPassword) {
    if (!currentPassword || !(await user.comparePassword(currentPassword))) {
      throw new ApiError(400, 'Current password is incorrect', { currentPassword: 'Current password is incorrect' });
    }
    user.password = newPassword;
  }
  await user.save();
  res.json({ user });
}
