import { Router } from 'express';
import {
  login,
  register,
  refreshToken,
  getProfile,
  updateProfile,
  changePassword,
  listUsers,
  updateUser,
  deleteUser,
} from '../controllers/auth.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { loginSchema, registerSchema, changePasswordSchema } from '../utils/schemas';

const router = Router();

router.post('/login', validate(loginSchema), login);
router.post('/refresh', refreshToken);

// Protected routes
router.use(authenticate);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.put('/change-password', validate(changePasswordSchema), changePassword);

// Admin only
router.get('/users', authorize('OWNER', 'ADMIN'), listUsers);
router.post('/users', authorize('OWNER', 'ADMIN'), validate(registerSchema), register);
router.put('/users/:id', authorize('OWNER', 'ADMIN'), updateUser);
router.delete('/users/:id', authorize('OWNER'), deleteUser);

export default router;
