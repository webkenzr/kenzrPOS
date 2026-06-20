import { Router } from 'express';
import {
  listTables,
  getTable,
  getTableByNumber,
  createTable,
  updateTable,
  updateTableStatus,
  deleteTable,
  generateQR,
  regenerateAllQR,
} from '../controllers/table.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { tableSchema, tableStatusSchema } from '../utils/schemas';

const router = Router();

// Public routes (for QR scan)
router.get('/number/:tableNumber', getTableByNumber);

// Protected routes
router.use(authenticate);
router.get('/', listTables);
router.get('/:id', getTable);
router.post('/', authorize('OWNER', 'ADMIN'), validate(tableSchema), createTable);
router.put('/:id', authorize('OWNER', 'ADMIN'), updateTable);
router.patch('/:id/status', authorize('OWNER', 'ADMIN', 'CASHIER'), validate(tableStatusSchema), updateTableStatus);
router.post('/:id/qr', authorize('OWNER', 'ADMIN'), generateQR);
router.post('/qr/regenerate-all', authorize('OWNER', 'ADMIN'), regenerateAllQR);
router.delete('/:id', authorize('OWNER', 'ADMIN'), deleteTable);

export default router;
