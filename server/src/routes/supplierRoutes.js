import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/supplierController.js';

const router = Router();
router.use(protect);

router.get('/', c.listSuppliers);
router.post('/', authorize('admin'), validate(c.supplierSchema), c.createSupplier);
router.put('/:id', authorize('admin'), validate(c.supplierSchema), c.updateSupplier);
router.patch('/:id/toggle', authorize('admin'), c.toggleSupplier);

export default router;
