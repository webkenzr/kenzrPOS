import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

export async function getDashboardStats(req: Request, res: Response) {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      salesToday,
      salesMonth,
      activeTables,
      openOrders,
      totalMenuItems,
      totalTables,
    ] = await Promise.all([
      // Sales today
      prisma.payment.aggregate({
        where: {
          status: 'COMPLETED',
          paidAt: { gte: startOfToday },
        },
        _sum: { amount: true },
        _count: true,
      }),
      // Sales this month
      prisma.payment.aggregate({
        where: {
          status: 'COMPLETED',
          paidAt: { gte: startOfMonth },
        },
        _sum: { amount: true },
        _count: true,
      }),
      // Active tables (OCCUPIED)
      prisma.restaurantTable.count({
        where: { status: 'OCCUPIED', deletedAt: null },
      }),
      // Open orders
      prisma.order.count({
        where: {
          status: { notIn: ['SERVED', 'CANCELLED'] },
          deletedAt: null,
        },
      }),
      // Total menu items
      prisma.menu.count({ where: { deletedAt: null, isAvailable: true } }),
      // Total tables
      prisma.restaurantTable.count({ where: { deletedAt: null } }),
    ]);

    return successResponse(res, {
      salesToday: {
        total: Number(salesToday._sum.amount || 0),
        count: salesToday._count,
      },
      salesMonth: {
        total: Number(salesMonth._sum.amount || 0),
        count: salesMonth._count,
      },
      activeTables,
      openOrders,
      totalMenuItems,
      totalTables,
    });
  } catch (error) {
    logger.error('Dashboard stats error:', error);
    return errorResponse(res, 'Failed to get dashboard stats');
  }
}

export async function getPopularMenus(req: Request, res: Response) {
  try {
    const { limit = '10', days = '30' } = req.query;
    const daysNum = parseInt(days as string);
    const limitNum = parseInt(limit as string);
    const since = new Date();
    since.setDate(since.getDate() - daysNum);

    const popular = await prisma.orderItem.groupBy({
      by: ['menuId'],
      where: {
        deletedAt: null,
        createdAt: { gte: since },
        order: { status: { notIn: ['CANCELLED'] } },
      },
      _sum: { quantity: true, totalPrice: true },
      _count: true,
      orderBy: { _sum: { quantity: 'desc' } },
      take: limitNum,
    });

    const menuIds = popular.map((p) => p.menuId);
    const menus = await prisma.menu.findMany({
      where: { id: { in: menuIds } },
      include: { category: { select: { name: true } } },
    });

    const menuMap = new Map(menus.map((m) => [m.id, m]));

    const result = popular.map((p) => ({
      menu: menuMap.get(p.menuId),
      totalQuantity: p._sum.quantity || 0,
      totalRevenue: Number(p._sum.totalPrice || 0),
      orderCount: p._count,
    }));

    return successResponse(res, result);
  } catch (error) {
    logger.error('Popular menus error:', error);
    return errorResponse(res, 'Failed to get popular menus');
  }
}

export async function getSalesChart(req: Request, res: Response) {
  try {
    const { period = 'week' } = req.query;

    const now = new Date();
    let days: number;

    switch (period) {
      case 'week':
        days = 7;
        break;
      case 'month':
        days = 30;
        break;
      case 'year':
        days = 365;
        break;
      default:
        days = 7;
    }

    const since = new Date();
    since.setDate(since.getDate() - days);

    const payments = await prisma.payment.findMany({
      where: {
        status: 'COMPLETED',
        paidAt: { gte: since },
      },
      select: { amount: true, paidAt: true },
      orderBy: { paidAt: 'asc' },
    });

    // Group by date
    const salesByDate = new Map<string, { date: string; total: number; count: number }>();

    for (let i = 0; i < days; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - (days - 1 - i));
      const dateStr = date.toISOString().split('T')[0];
      salesByDate.set(dateStr, { date: dateStr, total: 0, count: 0 });
    }

    payments.forEach((payment) => {
      const dateStr = payment.paidAt!.toISOString().split('T')[0];
      const existing = salesByDate.get(dateStr);
      if (existing) {
        existing.total += Number(payment.amount);
        existing.count += 1;
      }
    });

    return successResponse(res, Array.from(salesByDate.values()));
  } catch (error) {
    logger.error('Sales chart error:', error);
    return errorResponse(res, 'Failed to get sales chart');
  }
}

export async function getTableStatus(req: Request, res: Response) {
  try {
    const tables = await prisma.restaurantTable.findMany({
      where: { deletedAt: null },
      include: {
        orders: {
          where: { status: { notIn: ['SERVED', 'CANCELLED'] } },
          select: { id: true, status: true, total: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ floor: 'asc' }, { tableNumber: 'asc' }],
    });

    return successResponse(res, tables);
  } catch (error) {
    logger.error('Table status error:', error);
    return errorResponse(res, 'Failed to get table status');
  }
}

export async function getDailySummary(req: Request, res: Response) {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date as string) : new Date();
    const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);

    const [payments, orders, topItems] = await Promise.all([
      prisma.payment.findMany({
        where: {
          status: 'COMPLETED',
          paidAt: { gte: startOfDay, lt: endOfDay },
        },
        include: { order: { include: { table: true } } },
      }),
      prisma.order.findMany({
        where: {
          createdAt: { gte: startOfDay, lt: endOfDay },
          deletedAt: null,
        },
        include: { table: true },
      }),
      prisma.orderItem.groupBy({
        by: ['menuId'],
        where: {
          deletedAt: null,
          createdAt: { gte: startOfDay, lt: endOfDay },
          order: { status: { notIn: ['CANCELLED'] } },
        },
        _sum: { quantity: true, totalPrice: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
    ]);

    const menuIds = topItems.map((i) => i.menuId);
    const menus = await prisma.menu.findMany({
      where: { id: { in: menuIds } },
      select: { id: true, name: true },
    });
    const menuMap = new Map(menus.map((m) => [m.id, m]));

    const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const byMethod = payments.reduce((acc, p) => {
      acc[p.method] = (acc[p.method] || 0) + Number(p.amount);
      return acc;
    }, {} as Record<string, number>);

    return successResponse(res, {
      date: startOfDay.toISOString().split('T')[0],
      revenue: totalRevenue,
      transactions: payments.length,
      totalOrders: orders.length,
      cancelledOrders: orders.filter((o) => o.status === 'CANCELLED').length,
      byPaymentMethod: byMethod,
      topItems: topItems.map((i) => ({
        menu: menuMap.get(i.menuId),
        quantity: i._sum.quantity || 0,
        revenue: Number(i._sum.totalPrice || 0),
      })),
    });
  } catch (error) {
    logger.error('Daily summary error:', error);
    return errorResponse(res, 'Failed to get daily summary');
  }
}
