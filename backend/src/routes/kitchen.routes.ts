import { Router } from 'express';
import {
  listKitchenTickets,
  getKitchenTicket,
  updateKitchenTicketStatus,
  getKitchenStats,
} from '../controllers/kitchen.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { kitchenTicketUpdateSchema } from '../utils/schemas';

const router = Router();

router.use(authenticate);

router.get('/', authorize('OWNER', 'ADMIN', 'KITCHEN', 'CASHIER'), listKitchenTickets);
router.get('/stats', authorize('OWNER', 'ADMIN', 'KITCHEN', 'CASHIER'), getKitchenStats);
router.get('/:id', authorize('OWNER', 'ADMIN', 'KITCHEN', 'CASHIER'), getKitchenTicket);
router.patch(
  '/:id/status',
  authorize('OWNER', 'ADMIN', 'KITCHEN'),
  validate(kitchenTicketUpdateSchema),
  updateKitchenTicketStatus
);

export default router;
