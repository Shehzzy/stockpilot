import { Router } from 'express';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/userController.js';

const router = Router();
router.use(protect, authorize('admin'));

router.get('/', c.listUsers);
router.post('/', validate(c.createUserSchema), c.createUser);
router.patch('/:id', validate(c.updateUserSchema), c.updateUser);

export default router;
