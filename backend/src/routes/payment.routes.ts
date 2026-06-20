import { Router } from 'express';
import {
  createPayment,
  confirmPayment,
  generatePromptPayQR,
  getPayment,
  listPayments,
  refundPayment,
} from '../controllers/payment.controller';
import { lineWebhook } from '../controllers/linebot.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { createPaymentSchema, promptpaySchema } from '../utils/schemas';

const router = Router();

// LINE Webhook (no auth)
router.post('/line/webhook', lineWebhook);

// Public: generate PromptPay QR for display
router.post('/promptpay/generate', validate(promptpaySchema), generatePromptPayQR);

// Protected routes
router.use(authenticate);
router.get('/', authorize('OWNER', 'ADMIN', 'CASHIER'), listPayments);
router.get('/:id', authorize('OWNER', 'ADMIN', 'CASHIER'), getPayment);
router.post('/', authorize('OWNER', 'ADMIN', 'CASHIER'), validate(createPaymentSchema), createPayment);
router.patch('/:id/confirm', authorize('OWNER', 'ADMIN', 'CASHIER'), confirmPayment);
router.patch('/:id/refund', authorize('OWNER', 'ADMIN'), refundPayment);

export default router;
