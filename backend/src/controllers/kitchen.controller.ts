import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { emitToKitchen, emitToAdmin, emitToTable } from '../config/socket';
import { AuthRequest } from '../middleware/auth.middleware';
import { notifyKitchenStatus } from './linebot.controller';

export async function listKitchenTickets(req: Request, res: Response) {
  try {
    const { status } = req.query;

    const where: any = { deletedAt: null };
    if (status) {
      where.status = status;
    } else {
      // Default: show active tickets only
      where.status = { notIn: ['SERVED', 'CANCELLED'] };
    }

    const tickets = await prisma.kitchenTicket.findMany({
      where,
      include: {
        order: {
          include: {
            table: { select: { tableNumber: true, name: true } },
            items: {
              where: { deletedAt: null },
              include: { menu: { select: { id: true, name: true, category: { select: { name: true } } } } },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' }, // Oldest first (FIFO)
    });

    // Add timing information
    const ticketsWithTiming = tickets.map((ticket) => {
      const now = new Date();
      const createdAt = new Date(ticket.createdAt);
      const minutesElapsed = Math.floor((now.getTime() - createdAt.getTime()) / 60000);

      return {
        ...ticket,
        minutesElapsed,
        isUrgent: minutesElapsed >= 15,
        isWarning: minutesElapsed >= 10,
      };
    });

    return successResponse(res, ticketsWithTiming);
  } catch (error) {
    logger.error('List kitchen tickets error:', error);
    return errorResponse(res, 'Failed to list kitchen tickets');
  }
}

export async function getKitchenTicket(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const ticket = await prisma.kitchenTicket.findUnique({
      where: { id, deletedAt: null },
      include: {
        order: {
          include: {
            table: true,
            items: {
              where: { deletedAt: null },
              include: { menu: { include: { category: true } } },
            },
          },
        },
      },
    });

    if (!ticket) {
      return errorResponse(res, 'Kitchen ticket not found', 404);
    }

    return successResponse(res, ticket);
  } catch (error) {
    logger.error('Get kitchen ticket error:', error);
    return errorResponse(res, 'Failed to get kitchen ticket');
  }
}

export async function updateKitchenTicketStatus(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    const ticket = await prisma.kitchenTicket.findUnique({
      where: { id, deletedAt: null },
      include: {
        order: {
          include: {
            table: true,
            items: { where: { deletedAt: null }, include: { menu: true } },
          },
        },
      },
    });

    if (!ticket) {
      return errorResponse(res, 'Kitchen ticket not found', 404);
    }

    // Build status timestamp updates
    const statusTimestamps: any = {};
    const now = new Date();

    switch (status) {
      case 'ACCEPTED':
        statusTimestamps.acceptedAt = now;
        break;
      case 'COOKING':
        statusTimestamps.cookingAt = now;
        break;
      case 'READY':
        statusTimestamps.readyAt = now;
        break;
      case 'SERVED':
        statusTimestamps.servedAt = now;
        break;
      case 'CANCELLED':
        statusTimestamps.cancelledAt = now;
        break;
    }

    const updated = await prisma.kitchenTicket.update({
      where: { id },
      data: { status, notes, ...statusTimestamps },
      include: {
        order: {
          include: {
            table: true,
            items: { where: { deletedAt: null }, include: { menu: true } },
          },
        },
      },
    });

    // Sync order status with kitchen ticket
    const orderStatusMap: Record<string, string> = {
      ACCEPTED: 'CONFIRMED',
      COOKING: 'COOKING',
      READY: 'READY',
      SERVED: 'SERVED',
      CANCELLED: 'CANCELLED',
    };

    if (orderStatusMap[status]) {
      await prisma.order.update({
        where: { id: ticket.orderId },
        data: { status: orderStatusMap[status] as any },
      });
    }

    // Emit socket events
    const io = req.app.get('io');
    if (io) {
      emitToKitchen(io, 'ticket:updated', updated);
      emitToAdmin(io, 'ticket:updated', updated);
      emitToTable(io, ticket.order.table.tableNumber, 'order:status-changed', {
        orderId: ticket.orderId,
        orderStatus: orderStatusMap[status] || ticket.order.status,
        kitchenStatus: status,
      });
    }

    // LINE Bot notification
    notifyKitchenStatus(updated).catch((err) => logger.error('LINE notify error:', err));

    return successResponse(res, updated, 'Kitchen ticket updated');
  } catch (error) {
    logger.error('Update kitchen ticket error:', error);
    return errorResponse(res, 'Failed to update kitchen ticket');
  }
}

export async function getKitchenStats(req: Request, res: Response) {
  try {
    const [newCount, acceptedCount, cookingCount, readyCount] = await Promise.all([
      prisma.kitchenTicket.count({ where: { status: 'NEW', deletedAt: null } }),
      prisma.kitchenTicket.count({ where: { status: 'ACCEPTED', deletedAt: null } }),
      prisma.kitchenTicket.count({ where: { status: 'COOKING', deletedAt: null } }),
      prisma.kitchenTicket.count({ where: { status: 'READY', deletedAt: null } }),
    ]);

    return successResponse(res, {
      new: newCount,
      accepted: acceptedCount,
      cooking: cookingCount,
      ready: readyCount,
      total: newCount + acceptedCount + cookingCount + readyCount,
    });
  } catch (error) {
    logger.error('Kitchen stats error:', error);
    return errorResponse(res, 'Failed to get kitchen stats');
  }
}
