import { Router } from 'express';
import {
  listMenus,
  getMenu,
  createMenu,
  updateMenu,
  updateMenuAvailability,
  deleteMenu,
  updateMenuImage,
} from '../controllers/menu.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { menuSchema } from '../utils/schemas';

const router = Router();

// Public routes
router.get('/', listMenus);
router.get('/:id', getMenu);

// Protected routes
router.use(authenticate);
router.post('/', authorize('OWNER', 'ADMIN'), validate(menuSchema), createMenu);
router.put('/:id', authorize('OWNER', 'ADMIN'), updateMenu);
router.patch('/:id/availability', authorize('OWNER', 'ADMIN', 'KITCHEN'), updateMenuAvailability);
router.patch('/:id/image', authorize('OWNER', 'ADMIN'), updateMenuImage);
router.delete('/:id', authorize('OWNER', 'ADMIN'), deleteMenu);

export default router;
