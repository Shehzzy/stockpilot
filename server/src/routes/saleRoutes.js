import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/saleController.js';

const router = Router();
router.use(protect);

router.post('/', validate(c.saleSchema), c.createSale);
router.get('/', c.listSales);
router.get('/:id', c.getSale);
router.patch('/:id/void', authorize('admin'), validate(c.voidSchema), c.voidSale);

export default router;
