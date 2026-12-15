import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { login, logout, me, updateProfile, loginSchema, profileSchema } from '../controllers/authController.js';

const router = Router();

// Slow down brute-force attempts on credential endpoints.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, message: { message: 'Too many attempts, please try again in a few minutes' } });

// No public sign-up in StockPilot: staff accounts are created by an admin (see userRoutes).
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/logout', logout);
router.get('/me', protect, me);
router.patch('/me', protect, validate(profileSchema), updateProfile);

export default router;
