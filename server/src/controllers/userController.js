import { z } from 'zod';
import { User } from '../models/User.js';
import { Sale } from '../models/Sale.js';
import { notFound, badRequest } from '../utils/ApiError.js';
import { ROLES } from '../config/roles.js';

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters').max(100),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  role: z.enum(ROLES).default('staff'),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(20).optional().or(z.literal('')),
  role: z.enum(ROLES).optional(),
  active: z.boolean().optional(),
  password: z.union([z.string().min(8, 'At least 8 characters').max(100), z.literal('')]).optional(),
});

export async function listUsers(_req, res) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [users, today] = await Promise.all([
    User.find().sort({ role: 1, name: 1 }).lean(),
    Sale.aggregate([{ $match: { status: 'completed', createdAt: { $gte: since } } }, { $group: { _id: '$cashier', count: { $sum: 1 }, total: { $sum: '$total' } } }]),
  ]);
  const byId = new Map(today.map((t) => [String(t._id), t]));
  res.json({ users: users.map(({ password: _p, ...u }) => ({ ...u, today: byId.get(String(u._id)) || { count: 0, total: 0 } })) });
}

export async function createUser(req, res) {
  const user = await User.create(req.body);
  res.status(201).json({ user });
}

export async function updateUser(req, res) {
  const self = String(req.user._id) === req.params.id;
  if (self && (req.body.active === false || (req.body.role && req.body.role !== 'admin'))) {
    throw badRequest('You cannot deactivate or demote your own account');
  }
  const user = await User.findById(req.params.id).select('+password');
  if (!user) throw notFound('User');
  const { password, ...rest } = req.body;
  Object.assign(user, rest);
  if (password) user.password = password;
  await user.save();
  res.json({ user });
}
