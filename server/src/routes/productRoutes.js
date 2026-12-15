import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/productController.js';

const router = Router();
router.use(protect);

router.get('/', c.listProducts);
router.get('/meta', c.productMeta);
router.get('/pos', c.posSearch);
router.get('/movements', c.listMovements);
router.get('/export.csv', authorize('admin'), c.exportProductsCsv);
router.get('/:id', c.getProduct);
router.post('/:id/stock', validate(c.stockSchema), c.adjustStock); // staff: receive/return; admin: also adjust
router.post('/', authorize('admin'), validate(c.productSchema), c.createProduct);
router.put('/:id', authorize('admin'), validate(c.productSchema), c.updateProduct);
router.patch('/:id/archive', authorize('admin'), c.archiveProduct);

export default router;
