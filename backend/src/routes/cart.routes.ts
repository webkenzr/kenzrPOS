import { Router } from 'express';
import {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} from '../controllers/cart.controller';
import { validate } from '../middleware/validate.middleware';
import { cartItemSchema, updateCartItemSchema } from '../utils/schemas';

const router = Router();

// All cart routes are public (tied to table session, no login required)
router.get('/:tableNumber', getCart);
router.post('/:tableNumber/items', validate(cartItemSchema), addToCart);
router.put('/:tableNumber/items/:itemId', validate(updateCartItemSchema), updateCartItem);
router.delete('/:tableNumber/items/:itemId', removeFromCart);
router.delete('/:tableNumber', clearCart);

export default router;
