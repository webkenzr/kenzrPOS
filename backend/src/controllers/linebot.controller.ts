import { Request, Response } from 'express';
import * as line from '@line/bot-sdk';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

let lineClient: line.messagingApi.MessagingApiClient | null = null;

function getLineClient(): line.messagingApi.MessagingApiClient | null {
  if (!process.env.LINE_CHANNEL_ACCESS_TOKEN) {
    return null;
  }

  if (!lineClient) {
    lineClient = new line.messagingApi.MessagingApiClient({
      channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
    });
  }

  return lineClient;
}

async function sendLineMessage(message: string) {
  const client = getLineClient();
  if (!client || !process.env.LINE_NOTIFY_GROUP_ID) {
    logger.debug('LINE Bot not configured, skipping notification');
    return;
  }

  try {
    await client.pushMessage({
      to: process.env.LINE_NOTIFY_GROUP_ID,
      messages: [{ type: 'text', text: message }],
    });
  } catch (error) {
    logger.error('LINE send message error:', error);
  }
}

export async function notifyNewOrder(order: any) {
  const items = order.items?.map((i: any) => `  • ${i.menu?.name || 'Item'} x${i.quantity}`).join('\n') || '';
  const message = `🍽️ New Order!
━━━━━━━━━━━━━━━
Order: ${order.orderNumber}
Table: ${order.table?.name || order.tableId}
Round: ${order.round}
${items}
━━━━━━━━━━━━━━━
Total: ฿${Number(order.total).toFixed(2)}`;

  await sendLineMessage(message);
}

export async function notifyPaymentCompleted(payment: any) {
  const message = `💳 Payment Received!
━━━━━━━━━━━━━━━
Order: ${payment.order?.orderNumber || payment.orderId}
Table: ${payment.order?.table?.name || ''}
Method: ${payment.method}
Amount: ฿${Number(payment.amount).toFixed(2)}
━━━━━━━━━━━━━━━
✅ Payment Confirmed`;

  await sendLineMessage(message);
}

export async function notifyKitchenStatus(ticket: any) {
  const statusEmoji: Record<string, string> = {
    ACCEPTED: '👨‍🍳',
    COOKING: '🔥',
    READY: '✅',
    SERVED: '🍽️',
    CANCELLED: '❌',
  };

  const emoji = statusEmoji[ticket.status] || '📋';

  const message = `${emoji} Kitchen Update
━━━━━━━━━━━━━━━
Order: ${ticket.order?.orderNumber || ticket.orderId}
Table: ${ticket.order?.table?.name || ''}
Status: ${ticket.status}`;

  await sendLineMessage(message);
}

export async function sendDailySummary() {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [payments, orders] = await Promise.all([
      prisma.payment.findMany({
        where: { status: 'COMPLETED', paidAt: { gte: startOfToday } },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: startOfToday },
          deletedAt: null,
          status: { notIn: ['CANCELLED'] },
        },
      }),
    ]);

    const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);

    const message = `📊 Daily Summary - ${now.toLocaleDateString('th-TH')}
━━━━━━━━━━━━━━━
Total Revenue: ฿${totalRevenue.toFixed(2)}
Total Orders: ${orders.length}
Payments: ${payments.length}
━━━━━━━━━━━━━━━
💰 End of Day Report`;

    await sendLineMessage(message);
  } catch (error) {
    logger.error('Daily summary notification error:', error);
  }
}

// Webhook handler for LINE Bot
export async function lineWebhook(req: Request, res: Response) {
  try {
    const channelSecret = process.env.LINE_CHANNEL_SECRET;
    if (!channelSecret) {
      return res.status(200).json({ success: true });
    }

    // Validate signature
    const signature = req.headers['x-line-signature'] as string;
    if (!line.validateSignature(JSON.stringify(req.body), channelSecret, signature)) {
      return errorResponse(res, 'Invalid signature', 403);
    }

    const events = req.body.events || [];

    for (const event of events) {
      logger.debug('LINE event:', event);

      if (event.type === 'message' && event.message.type === 'text') {
        const client = getLineClient();
        if (client && event.replyToken) {
          const text = event.message.text.toLowerCase();

          if (text.includes('summary') || text.includes('สรุป')) {
            const now = new Date();
            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const payments = await prisma.payment.findMany({
              where: { status: 'COMPLETED', paidAt: { gte: startOfToday } },
            });
            const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);

            await client.replyMessage({
              replyToken: event.replyToken,
              messages: [{
                type: 'text',
                text: `📊 Today's Summary\nRevenue: ฿${totalRevenue.toFixed(2)}\nTransactions: ${payments.length}`,
              }],
            });
          }
        }
      }
    }

    return successResponse(res, { received: true });
  } catch (error) {
    logger.error('LINE webhook error:', error);
    return res.status(200).json({ success: true }); // Always return 200 for LINE
  }
}
