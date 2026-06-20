import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse, paginatedResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { generateOrderNumber } from '../utils/generators';
import { emitToKitchen, emitToAdmin, emitToTable } from '../config/socket';
import { AuthRequest } from '../middleware/auth.middleware';
import { notifyNewOrder } from './linebot.controller';

const TAX_RATE = parseFloat(process.env.TAX_RATE || '7') / 100;

function calculateOrderTotals(items: { price: number; quantity: number }[]) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * TAX_RATE;
  const total = subtotal + tax;
  return { subtotal, tax, total };
}

export async function listOrders(req: AuthRequest, res: Response) {
  try {
    const { page = '1', limit = '20', status, tableId, startDate, endDate } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { deletedAt: null };
    if (status) where.status = status;
    if (tableId) where.tableId = tableId;
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate as string);
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          table: { select: { id: true, tableNumber: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
          items: {
            where: { deletedAt: null },
            include: { menu: { select: { id: true, name: true, price: true } } },
          },
          payment: true,
          kitchenTicket: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.order.count({ where }),
    ]);

    return paginatedResponse(res, orders, total, pageNum, limitNum);
  } catch (error) {
    logger.error('List orders error:', error);
    return errorResponse(res, 'Failed to list orders');
  }
}

export async function getOrder(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const order = await prisma.order.findUnique({
      where: { id, deletedAt: null },
      include: {
        table: true,
        user: { select: { id: true, name: true, email: true } },
        items: {
          where: { deletedAt: null },
          include: { menu: { include: { category: true } } },
        },
        payment: true,
        kitchenTicket: true,
      },
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    return successResponse(res, order);
  } catch (error) {
    logger.error('Get order error:', error);
    return errorResponse(res, 'Failed to get order');
  }
}

export async function createOrder(req: AuthRequest, res: Response) {
  try {
    const { tableId, notes, customerName, items } = req.body;

    const table = await prisma.restaurantTable.findUnique({
      where: { id: tableId, deletedAt: null },
    });

    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    // Validate and price items
    const menuIds = items.map((i: any) => i.menuId);
    const menus = await prisma.menu.findMany({
      where: { id: { in: menuIds }, deletedAt: null, isAvailable: true },
    });

    if (menus.length !== menuIds.length) {
      return errorResponse(res, 'One or more menu items are unavailable', 400);
    }

    const menuMap = new Map(menus.map((m) => [m.id, m]));
    const pricedItems = items.map((item: any) => {
      const menu = menuMap.get(item.menuId)!;
      return {
        menuId: item.menuId,
        quantity: item.quantity,
        notes: item.notes,
        unitPrice: Number(menu.price),
        totalPrice: Number(menu.price) * item.quantity,
      };
    });

    const { subtotal, tax, total } = calculateOrderTotals(
      pricedItems.map((i: any) => ({ price: i.unitPrice, quantity: i.quantity }))
    );

    // Get round number for this table
    const lastOrder = await prisma.order.findFirst({
      where: { tableId, status: { notIn: ['CANCELLED'] } },
      orderBy: { round: 'desc' },
    });

    const round = (lastOrder?.round || 0) + 1;

    const order = await prisma.order.create({
      data: {
        tableId,
        userId: req.user?.id,
        orderNumber: generateOrderNumber(),
        notes,
        customerName,
        subtotal,
        tax,
        total,
        round,
        items: {
          create: pricedItems,
        },
        kitchenTicket: {
          create: { status: 'NEW' },
        },
      },
      include: {
        table: true,
        items: {
          include: { menu: { include: { category: true } } },
        },
        kitchenTicket: true,
      },
    });

    // Update table status
    await prisma.restaurantTable.update({
      where: { id: tableId },
      data: { status: 'OCCUPIED' },
    });

    // Clear cart session
    const cartSession = await prisma.cartSession.findUnique({ where: { tableId } });
    if (cartSession) {
      await prisma.cartItem.deleteMany({ where: { cartSessionId: cartSession.id } });
    }

    // Emit events
    const io = req.app.get('io');
    if (io) {
      emitToKitchen(io, 'order:new', order);
      emitToAdmin(io, 'order:new', order);
      emitToTable(io, table.tableNumber, 'order:created', order);
    }

    // LINE Bot notification
    notifyNewOrder(order).catch((err) => logger.error('LINE notify error:', err));

    return successResponse(res, order, 'Order created', 201);
  } catch (error) {
    logger.error('Create order error:', error);
    return errorResponse(res, 'Failed to create order');
  }
}

export async function createOrderFromCart(req: AuthRequest, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;
    const { notes, customerName } = req.body;

    const table = await prisma.restaurantTable.findUnique({
      where: { tableNumber, deletedAt: null },
      include: {
        cartSession: {
          include: { items: { include: { menu: true } } },
        },
      },
    });

    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    if (!table.cartSession || table.cartSession.items.length === 0) {
      return errorResponse(res, 'Cart is empty', 400);
    }

    const cartItems = table.cartSession.items;
    const pricedItems = cartItems.map((item) => ({
      menuId: item.menuId,
      quantity: item.quantity,
      notes: item.notes,
      unitPrice: Number(item.menu.price),
      totalPrice: Number(item.menu.price) * item.quantity,
    }));

    const { subtotal, tax, total } = calculateOrderTotals(
      pricedItems.map((i) => ({ price: i.unitPrice, quantity: i.quantity }))
    );

    const lastOrder = await prisma.order.findFirst({
      where: { tableId: table.id, status: { notIn: ['CANCELLED'] } },
      orderBy: { round: 'desc' },
    });
    const round = (lastOrder?.round || 0) + 1;

    const order = await prisma.order.create({
      data: {
        tableId: table.id,
        userId: req.user?.id,
        orderNumber: generateOrderNumber(),
        notes,
        customerName,
        subtotal,
        tax,
        total,
        round,
        items: { create: pricedItems },
        kitchenTicket: { create: { status: 'NEW' } },
      },
      include: {
        table: true,
        items: { include: { menu: { include: { category: true } } } },
        kitchenTicket: true,
      },
    });

    // Update table, clear cart
    await Promise.all([
      prisma.restaurantTable.update({ where: { id: table.id }, data: { status: 'OCCUPIED' } }),
      prisma.cartItem.deleteMany({ where: { cartSessionId: table.cartSession.id } }),
    ]);

    const io = req.app.get('io');
    if (io) {
      emitToKitchen(io, 'order:new', order);
      emitToAdmin(io, 'order:new', order);
      emitToTable(io, tableNumber, 'order:created', order);
    }

    notifyNewOrder(order).catch((err) => logger.error('LINE notify error:', err));

    return successResponse(res, order, 'Order placed successfully', 201);
  } catch (error) {
    logger.error('Create order from cart error:', error);
    return errorResponse(res, 'Failed to place order');
  }
}

export async function updateOrderStatus(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { status, notes } = req.body;

    const order = await prisma.order.findUnique({
      where: { id, deletedAt: null },
      include: { table: true, kitchenTicket: true },
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { status, notes: notes || order.notes },
      include: {
        table: true,
        items: { include: { menu: true } },
        kitchenTicket: true,
      },
    });

    // If order is served, check if all table orders are done
    if (status === 'SERVED' || status === 'CANCELLED') {
      const activeOrders = await prisma.order.count({
        where: {
          tableId: order.tableId,
          status: { notIn: ['SERVED', 'CANCELLED'] },
        },
      });

      if (activeOrders === 0) {
        await prisma.restaurantTable.update({
          where: { id: order.tableId },
          data: { status: 'CLEANING' },
        });
      }
    }

    const io = req.app.get('io');
    if (io) {
      emitToAdmin(io, 'order:updated', updated);
      emitToTable(io, order.table.tableNumber, 'order:updated', updated);
    }

    return successResponse(res, updated, 'Order status updated');
  } catch (error) {
    logger.error('Update order status error:', error);
    return errorResponse(res, 'Failed to update order status');
  }
}

export async function addItemToOrder(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { menuId, quantity, notes } = req.body;

    const order = await prisma.order.findUnique({
      where: { id, deletedAt: null },
      include: { table: true },
    });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    if (['SERVED', 'CANCELLED'].includes(order.status)) {
      return errorResponse(res, 'Cannot add items to a completed order', 400);
    }

    const menu = await prisma.menu.findUnique({
      where: { id: menuId, deletedAt: null, isAvailable: true },
    });

    if (!menu) {
      return errorResponse(res, 'Menu item not found or unavailable', 404);
    }

    const unitPrice = Number(menu.price);
    const totalPrice = unitPrice * quantity;

    await prisma.orderItem.create({
      data: { orderId: id, menuId, quantity, unitPrice, totalPrice, notes },
    });

    // Recalculate totals
    const allItems = await prisma.orderItem.findMany({
      where: { orderId: id, deletedAt: null },
    });

    const { subtotal, tax, total } = calculateOrderTotals(
      allItems.map((i) => ({ price: Number(i.unitPrice), quantity: i.quantity }))
    );

    const updated = await prisma.order.update({
      where: { id },
      data: { subtotal, tax, total },
      include: {
        table: true,
        items: { include: { menu: true } },
        kitchenTicket: true,
      },
    });

    const io = req.app.get('io');
    if (io) {
      emitToKitchen(io, 'order:item-added', updated);
      emitToAdmin(io, 'order:updated', updated);
    }

    return successResponse(res, updated, 'Item added to order');
  } catch (error) {
    logger.error('Add item to order error:', error);
    return errorResponse(res, 'Failed to add item');
  }
}

export async function updateOrderItem(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const itemId = req.params.itemId as string;
    const { quantity, notes } = req.body;

    const orderItem = await prisma.orderItem.findFirst({
      where: { id: itemId, orderId: id, deletedAt: null },
      include: { menu: true },
    });

    if (!orderItem) {
      return errorResponse(res, 'Order item not found', 404);
    }

    if (quantity === 0) {
      await prisma.orderItem.update({
        where: { id: itemId },
        data: { deletedAt: new Date() },
      });
    } else {
      await prisma.orderItem.update({
        where: { id: itemId },
        data: {
          quantity,
          notes,
          totalPrice: Number(orderItem.unitPrice) * quantity,
        },
      });
    }

    const allItems = await prisma.orderItem.findMany({
      where: { orderId: id, deletedAt: null },
    });

    const { subtotal, tax, total } = calculateOrderTotals(
      allItems.map((i) => ({ price: Number(i.unitPrice), quantity: i.quantity }))
    );

    const updated = await prisma.order.update({
      where: { id },
      data: { subtotal, tax, total },
      include: {
        table: true,
        items: { where: { deletedAt: null }, include: { menu: true } },
      },
    });

    return successResponse(res, updated, 'Order item updated');
  } catch (error) {
    logger.error('Update order item error:', error);
    return errorResponse(res, 'Failed to update order item');
  }
}

export async function cancelOrderItem(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const itemId = req.params.itemId as string;

    const orderItem = await prisma.orderItem.findFirst({
      where: { id: itemId, orderId: id, deletedAt: null },
    });

    if (!orderItem) {
      return errorResponse(res, 'Order item not found', 404);
    }

    await prisma.orderItem.update({
      where: { id: itemId },
      data: { deletedAt: new Date(), status: 'CANCELLED' },
    });

    const allItems = await prisma.orderItem.findMany({
      where: { orderId: id, deletedAt: null },
    });

    if (allItems.length === 0) {
      await prisma.order.update({
        where: { id },
        data: { status: 'CANCELLED', subtotal: 0, tax: 0, total: 0 },
      });
    } else {
      const { subtotal, tax, total } = calculateOrderTotals(
        allItems.map((i) => ({ price: Number(i.unitPrice), quantity: i.quantity }))
      );
      await prisma.order.update({ where: { id }, data: { subtotal, tax, total } });
    }

    const updated = await prisma.order.findUnique({
      where: { id },
      include: {
        table: true,
        items: { where: { deletedAt: null }, include: { menu: true } },
      },
    });

    return successResponse(res, updated, 'Item cancelled');
  } catch (error) {
    logger.error('Cancel order item error:', error);
    return errorResponse(res, 'Failed to cancel item');
  }
}

export async function getTableOrders(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;

    const table = await prisma.restaurantTable.findUnique({
      where: { tableNumber, deletedAt: null },
    });

    if (!table) {
      return errorResponse(res, 'Table not found', 404);
    }

    const orders = await prisma.order.findMany({
      where: {
        tableId: table.id,
        deletedAt: null,
        status: { notIn: ['CANCELLED'] },
      },
      include: {
        items: {
          where: { deletedAt: null },
          include: { menu: { include: { category: true } } },
        },
        payment: true,
        kitchenTicket: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(res, { table, orders });
  } catch (error) {
    logger.error('Get table orders error:', error);
    return errorResponse(res, 'Failed to get table orders');
  }
}

export async function getOrderHistory(req: AuthRequest, res: Response) {
  try {
    const { tableId, page = '1', limit = '10' } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { deletedAt: null };
    if (tableId) where.tableId = tableId;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          table: { select: { tableNumber: true, name: true } },
          items: {
            where: { deletedAt: null },
            include: { menu: { select: { name: true, price: true } } },
          },
          payment: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limitNum,
      }),
      prisma.order.count({ where }),
    ]);

    return paginatedResponse(res, orders, total, pageNum, limitNum);
  } catch (error) {
    logger.error('Get order history error:', error);
    return errorResponse(res, 'Failed to get order history');
  }
}
