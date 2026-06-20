import { Router } from 'express';
import {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { categorySchema } from '../utils/schemas';

const router = Router();

// Public routes
router.get('/', listCategories);
router.get('/:id', getCategory);

// Protected routes
router.use(authenticate);
router.post('/', authorize('OWNER', 'ADMIN'), validate(categorySchema), createCategory);
router.put('/:id', authorize('OWNER', 'ADMIN'), validate(categorySchema), updateCategory);
router.delete('/:id', authorize('OWNER', 'ADMIN'), deleteCategory);

export default router;
