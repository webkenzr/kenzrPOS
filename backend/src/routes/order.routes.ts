import { Router } from 'express';
import {
  listOrders,
  getOrder,
  createOrder,
  createOrderFromCart,
  updateOrderStatus,
  addItemToOrder,
  updateOrderItem,
  cancelOrderItem,
  getTableOrders,
  getOrderHistory,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createOrderSchema, updateOrderSchema, addOrderItemSchema } from '../utils/schemas';

const router = Router();

// Public routes (customer ordering from table)
router.get('/table/:tableNumber', getTableOrders);
router.post('/table/:tableNumber/checkout', createOrderFromCart);

// Protected routes
router.use(authenticate);
router.get('/', listOrders);
router.get('/history', getOrderHistory);
router.get('/:id', getOrder);
router.post('/', validate(createOrderSchema), createOrder);
router.patch('/:id/status', validate(updateOrderSchema), updateOrderStatus);
router.post('/:id/items', validate(addOrderItemSchema), addItemToOrder);
router.put('/:id/items/:itemId', updateOrderItem);
router.delete('/:id/items/:itemId', cancelOrderItem);

export default router;
