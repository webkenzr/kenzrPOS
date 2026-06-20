import { Request, Response } from 'express';
import QRCode from 'qrcode';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

export async function listTables(req: Request, res: Response) {
  try {
    const { status, floor } = req.query;

    const where: any = { deletedAt: null };
    if (status) where.status = status;
    if (floor) where.floor = parseInt(floor as string);

    const tables = await prisma.restaurantTable.findMany({
      where,
      include: {
        cartSession: {
          include: {
            _count: { select: { items: true } },
          },
        },
        orders: {
          where: {
            status: { notIn: ['SERVED', 'CANCELLED'] },
          },
          select: { id: true, status: true, total: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ floor: 'asc' }, { tableNumber: 'asc' }],
    });

    return successResponse(res, tables);
  } catch (error) {
    logger.error('List tables error:', error);
    return errorResponse(res, 'Failed to list tables');
  }
}

export async function getTable(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const table = await prisma.restaurantTable.findUnique({
      where: { id, deletedAt: null },
      include: {
        cartSession: {
          include: {
            items: {
              include: { menu: { include: { category: true } } },
            },
          },
        },
        orders: {
          where: { status: { notIn: ['SERVED', 'CANCELLED'] } },
          include: {
            items: { include: { menu: true } },
            payment: true,
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    return successResponse(res, table);
  } catch (error) {
    logger.error('Get table error:', error);
    return errorResponse(res, 'Failed to get table');
  }
}

export async function getTableByNumber(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;

    const table = await prisma.restaurantTable.findUnique({
      where: { tableNumber, deletedAt: null },
      include: {
        cartSession: {
          include: {
            items: {
              include: { menu: { include: { category: true } } },
            },
          },
        },
      },
    });

    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    return successResponse(res, table);
  } catch (error) {
    logger.error('Get table by number error:', error);
    return errorResponse(res, 'Failed to get table');
  }
}

export async function createTable(req: Request, res: Response) {
  try {
    const { tableNumber, name, capacity, floor } = req.body;

    const existing = await prisma.restaurantTable.findUnique({ where: { tableNumber } });
    if (existing) {
      return errorResponse(res, 'Table number already exists', 409);
    }

    // Generate QR code
    const tableUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/table/${tableNumber}`;
    const qrCode = await QRCode.toDataURL(tableUrl, {
      errorCorrectionLevel: 'M',
      width: 400,
      margin: 2,
    });

    const table = await prisma.restaurantTable.create({
      data: {
        tableNumber,
        name,
        capacity: capacity || 4,
        floor: floor || 1,
        qrCode,
      },
    });

    return successResponse(res, table, 'Table created', 201);
  } catch (error) {
    logger.error('Create table error:', error);
    return errorResponse(res, 'Failed to create table');
  }
}

export async function updateTable(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { name, capacity, floor } = req.body;

    const table = await prisma.restaurantTable.findUnique({ where: { id, deletedAt: null } });
    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    const updated = await prisma.restaurantTable.update({
      where: { id },
      data: { name, capacity, floor },
    });

    return successResponse(res, updated, 'Table updated');
  } catch (error) {
    logger.error('Update table error:', error);
    return errorResponse(res, 'Failed to update table');
  }
}

export async function updateTableStatus(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { status } = req.body;

    const table = await prisma.restaurantTable.findUnique({ where: { id, deletedAt: null } });
    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    const updated = await prisma.restaurantTable.update({
      where: { id },
      data: { status },
    });

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.of('/admin').to('admin-room').emit('table:status-changed', {
        tableId: id,
        tableNumber: table.tableNumber,
        status,
      });
    }

    return successResponse(res, updated, 'Table status updated');
  } catch (error) {
    logger.error('Update table status error:', error);
    return errorResponse(res, 'Failed to update table status');
  }
}

export async function deleteTable(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const activeOrders = await prisma.order.count({
      where: { tableId: id, status: { notIn: ['SERVED', 'CANCELLED'] } },
    });

    if (activeOrders > 0) {
      return errorResponse(res, 'Cannot delete table with active orders', 400);
    }

    await prisma.restaurantTable.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return successResponse(res, null, 'Table deleted');
  } catch (error) {
    logger.error('Delete table error:', error);
    return errorResponse(res, 'Failed to delete table');
  }
}

export async function generateQR(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const table = await prisma.restaurantTable.findUnique({ where: { id, deletedAt: null } });
    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    const tableUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/table/${table.tableNumber}`;
    const qrCode = await QRCode.toDataURL(tableUrl, {
      errorCorrectionLevel: 'M',
      width: 400,
      margin: 2,
    });

    await prisma.restaurantTable.update({
      where: { id },
      data: { qrCode },
    });

    return successResponse(res, { qrCode, tableUrl }, 'QR code generated');
  } catch (error) {
    logger.error('Generate QR error:', error);
    return errorResponse(res, 'Failed to generate QR code');
  }
}

export async function regenerateAllQR(req: Request, res: Response) {
  try {
    const tables = await prisma.restaurantTable.findMany({ where: { deletedAt: null } });
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    const updates = await Promise.all(
      tables.map(async (table) => {
        const tableUrl = `${frontendUrl}/table/${table.tableNumber}`;
        const qrCode = await QRCode.toDataURL(tableUrl, {
          errorCorrectionLevel: 'M',
          width: 400,
          margin: 2,
        });
        return prisma.restaurantTable.update({
          where: { id: table.id },
          data: { qrCode },
        });
      })
    );

    return successResponse(res, { count: updates.length }, 'All QR codes regenerated');
  } catch (error) {
    logger.error('Regenerate all QR error:', error);
    return errorResponse(res, 'Failed to regenerate QR codes');
  }
}
