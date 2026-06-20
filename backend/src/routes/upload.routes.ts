import { Router } from 'express';
import {
  upload,
  uploadMenuImage,
  uploadCategoryImage,
  uploadAvatarImage,
} from '../controllers/upload.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);

router.post(
  '/menu',
  authorize('OWNER', 'ADMIN'),
  upload.single('image'),
  uploadMenuImage
);

router.post(
  '/category',
  authorize('OWNER', 'ADMIN'),
  upload.single('image'),
  uploadCategoryImage
);

router.post(
  '/avatar',
  upload.single('image'),
  uploadAvatarImage
);

export default router;
