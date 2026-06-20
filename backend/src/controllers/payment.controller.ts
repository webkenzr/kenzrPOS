import { Request, Response } from 'express';
import QRCode from 'qrcode';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { emitToAdmin, emitToTable } from '../config/socket';
import { AuthRequest } from '../middleware/auth.middleware';
import { notifyPaymentCompleted } from './linebot.controller';

// PromptPay payload generator
function generatePromptPayPayload(id: string, amount: number, type: 'mobile' | 'citizen_id' | 'ewallet' = 'mobile'): string {
  // Format amount to 2 decimal places
  const formattedAmount = amount.toFixed(2);

  // Clean the ID
  let cleanId = id.replace(/[^0-9]/g, '');

  // Merchant ID based on type
  let merchantId: string;
  if (type === 'mobile') {
    // Mobile number: 0066 prefix for Thai numbers
    if (cleanId.startsWith('0')) {
      cleanId = '0066' + cleanId.substring(1);
    }
    merchantId = `0013${cleanId.length.toString().padStart(2, '0')}${cleanId}`;
  } else if (type === 'citizen_id') {
    merchantId = `0215${cleanId}`;
  } else {
    merchantId = `0315${cleanId}`;
  }

  // Build EMV-like QR payload for PromptPay
  function tlv(tag: string, value: string): string {
    const len = value.length.toString().padStart(2, '0');
    return `${tag}${len}${value}`;
  }

  function crc16(data: string): string {
    let crc = 0xffff;
    for (let i = 0; i < data.length; i++) {
      crc ^= data.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = (crc << 1) ^ 0x1021;
        } else {
          crc = crc << 1;
        }
      }
    }
    return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  }

  const payloadFormatIndicator = tlv('00', '01');
  const pointOfInitiationMethod = tlv('01', '12'); // 12 = dynamic
  const merchantAccountInfo = tlv('29', tlv('00', 'A000000677010111') + tlv('01', merchantId));
  const transactionCurrency = tlv('53', '764'); // THB
  const transactionAmount = tlv('54', formattedAmount);
  const countryCode = tlv('58', 'TH');
  const additionalData = tlv('62', tlv('07', 'RESPOS01'));

  const payload = payloadFormatIndicator + pointOfInitiationMethod + merchantAccountInfo + transactionCurrency + transactionAmount + countryCode + additionalData + '6304';
  const checksum = crc16(payload);

  return payload + checksum;
}

export async function createPayment(req: AuthRequest, res: Response) {
  try {
    const { orderId, method, notes } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: orderId, deletedAt: null },
      include: { table: true, payment: true },
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    if (order.payment && order.payment.status === 'COMPLETED') {
      return errorResponse(res, 'Order already paid', 400);
    }

    if (['CANCELLED'].includes(order.status)) {
      return errorResponse(res, 'Cannot create payment for cancelled order', 400);
    }

    let promptpayQr: string | null = null;
    let promptpayRef: string | null = null;

    if (method === 'PROMPTPAY') {
      const promptpayId = process.env.PROMPTPAY_ID || '0812345678';
      const promptpayType = (process.env.PROMPTPAY_TYPE as 'mobile' | 'citizen_id' | 'ewallet') || 'mobile';
      const payload = generatePromptPayPayload(promptpayId, Number(order.total), promptpayType);

      promptpayRef = payload;
      promptpayQr = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: 'M',
        width: 300,
        margin: 2,
      });
    }

    const payment = await prisma.payment.upsert({
      where: { orderId },
      update: {
        method: method as any,
        amount: order.total,
        promptpayQr,
        promptpayRef,
        notes,
        status: 'PENDING',
      },
      create: {
        orderId,
        method: method as any,
        amount: order.total,
        promptpayQr,
        promptpayRef,
        notes,
        status: 'PENDING',
      },
    });

    return successResponse(res, payment, 'Payment created', 201);
  } catch (error) {
    logger.error('Create payment error:', error);
    return errorResponse(res, 'Failed to create payment');
  }
}

export async function confirmPayment(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { transactionId, notes } = req.body;

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { order: { include: { table: true } } },
    });

    if (!payment) {
      return errorResponse(res, 'Payment not found', 404);
    }

    if (payment.status === 'COMPLETED') {
      return errorResponse(res, 'Payment already confirmed', 400);
    }

    const [updatedPayment] = await prisma.$transaction([
      prisma.payment.update({
        where: { id },
        data: {
          status: 'COMPLETED',
          transactionId,
          notes,
          paidAt: new Date(),
        },
        include: { order: { include: { table: true } } },
      }),
      prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'SERVED' },
      }),
    ]);

    // Check if all table orders are paid, then free the table
    const unpaidOrders = await prisma.order.count({
      where: {
        tableId: payment.order.tableId,
        status: { notIn: ['SERVED', 'CANCELLED'] },
      },
    });

    if (unpaidOrders === 0) {
      await prisma.restaurantTable.update({
        where: { id: payment.order.tableId },
        data: { status: 'CLEANING' },
      });
    }

    // Emit events
    const io = req.app.get('io');
    if (io) {
      emitToAdmin(io, 'payment:completed', updatedPayment);
      emitToTable(io, payment.order.table.tableNumber, 'payment:confirmed', {
        orderId: payment.orderId,
        amount: payment.amount,
      });
    }

    // LINE notification
    notifyPaymentCompleted(updatedPayment).catch((err) => logger.error('LINE notify error:', err));

    return successResponse(res, updatedPayment, 'Payment confirmed');
  } catch (error) {
    logger.error('Confirm payment error:', error);
    return errorResponse(res, 'Failed to confirm payment');
  }
}

export async function generatePromptPayQR(req: Request, res: Response) {
  try {
    const { amount, type, id } = req.body;

    const promptpayId = id || process.env.PROMPTPAY_ID || '0812345678';
    const promptpayType = type || process.env.PROMPTPAY_TYPE || 'mobile';

    const payload = generatePromptPayPayload(promptpayId, amount, promptpayType as any);
    const qrCode = await QRCode.toDataURL(payload, {
      errorCorrectionLevel: 'M',
      width: 300,
      margin: 2,
    });

    return successResponse(res, { qrCode, payload, amount });
  } catch (error) {
    logger.error('Generate PromptPay QR error:', error);
    return errorResponse(res, 'Failed to generate PromptPay QR');
  }
}

export async function getPayment(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: {
        order: {
          include: {
            table: true,
            items: { where: { deletedAt: null }, include: { menu: true } },
          },
        },
      },
    });

    if (!payment) {
      return errorResponse(res, 'Payment not found', 404);
    }

    return successResponse(res, payment);
  } catch (error) {
    logger.error('Get payment error:', error);
    return errorResponse(res, 'Failed to get payment');
  }
}

export async function listPayments(req: Request, res: Response) {
  try {
    const { status, startDate, endDate, page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { deletedAt: null };
    if (status) where.status = status;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          order: {
            include: { table: { select: { tableNumber: true, name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.payment.count({ where }),
    ]);

    return successResponse(res, { payments, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
  } catch (error) {
    logger.error('List payments error:', error);
    return errorResponse(res, 'Failed to list payments');
  }
}

export async function refundPayment(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { notes } = req.body;

    const payment = await prisma.payment.findUnique({
      where: { id },
      include: { order: true },
    });

    if (!payment) {
      return errorResponse(res, 'Payment not found', 404);
    }

    if (payment.status !== 'COMPLETED') {
      return errorResponse(res, 'Only completed payments can be refunded', 400);
    }

    const updated = await prisma.payment.update({
      where: { id },
      data: { status: 'REFUNDED', notes },
    });

    return successResponse(res, updated, 'Payment refunded');
  } catch (error) {
    logger.error('Refund payment error:', error);
    return errorResponse(res, 'Failed to refund payment');
  }
}
