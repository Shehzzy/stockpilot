import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import * as c from '../controllers/reportController.js';

const router = Router();
router.use(protect);

router.get('/dashboard', c.dashboard);
router.get('/summary', authorize('admin'), c.summary);
router.get('/sales.csv', authorize('admin'), c.salesCsv);

export default router;
