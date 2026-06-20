import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse, paginatedResponse } from '../utils/response';
import { logger } from '../utils/logger';

export async function listMenus(req: Request, res: Response) {
  try {
    const {
      page = 1,
      limit = 20,
      search,
      categoryId,
      isAvailable,
      isPopular,
    } = req.query;

    const pageNum = parseInt(page as string);
    const limitNum = Math.min(parseInt(limit as string), 100);
    const skip = (pageNum - 1) * limitNum;

    const where: any = { deletedAt: null };

    if (search) {
      where.OR = [
        { name: { contains: search as string } },
        { description: { contains: search as string } },
      ];
    }
    if (categoryId) where.categoryId = categoryId;
    if (isAvailable !== undefined) where.isAvailable = isAvailable === 'true';
    if (isPopular === 'true') where.isPopular = true;

    const [menus, total] = await Promise.all([
      prisma.menu.findMany({
        where,
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        skip,
        take: limitNum,
      }),
      prisma.menu.count({ where }),
    ]);

    return paginatedResponse(res, menus, total, pageNum, limitNum);
  } catch (error) {
    logger.error('List menus error:', error);
    return errorResponse(res, 'Failed to list menus');
  }
}

export async function getMenu(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const menu = await prisma.menu.findUnique({
      where: { id, deletedAt: null },
      include: { category: true },
    });

    if (!menu) {
      return errorResponse(res, 'Menu item not found', 404);
    }

    return successResponse(res, menu);
  } catch (error) {
    logger.error('Get menu error:', error);
    return errorResponse(res, 'Failed to get menu item');
  }
}

export async function createMenu(req: Request, res: Response) {
  try {
    const { categoryId, name, description, price, isAvailable, isPopular, sortOrder } = req.body;

    const category = await prisma.category.findUnique({ where: { id: categoryId, deletedAt: null } });
    if (!category) {
      return errorResponse(res, 'Category not found', 404);
    }

    const menu = await prisma.menu.create({
      data: {
        categoryId,
        name,
        description,
        price,
        isAvailable: isAvailable ?? true,
        isPopular: isPopular ?? false,
        sortOrder: sortOrder ?? 0,
      },
      include: { category: { select: { id: true, name: true } } },
    });

    return successResponse(res, menu, 'Menu item created', 201);
  } catch (error) {
    logger.error('Create menu error:', error);
    return errorResponse(res, 'Failed to create menu item');
  }
}

export async function updateMenu(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { categoryId, name, description, price, isAvailable, isPopular, sortOrder } = req.body;

    const menu = await prisma.menu.findUnique({ where: { id, deletedAt: null } });
    if (!menu) {
      return errorResponse(res, 'Menu item not found', 404);
    }

    if (categoryId) {
      const category = await prisma.category.findUnique({ where: { id: categoryId, deletedAt: null } });
      if (!category) return errorResponse(res, 'Category not found', 404);
    }

    const updated = await prisma.menu.update({
      where: { id },
      data: { categoryId, name, description, price, isAvailable, isPopular, sortOrder },
      include: { category: { select: { id: true, name: true } } },
    });

    return successResponse(res, updated, 'Menu item updated');
  } catch (error) {
    logger.error('Update menu error:', error);
    return errorResponse(res, 'Failed to update menu item');
  }
}

export async function updateMenuAvailability(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { isAvailable } = req.body;

    const menu = await prisma.menu.findUnique({ where: { id, deletedAt: null } });
    if (!menu) {
      return errorResponse(res, 'Menu item not found', 404);
    }

    const updated = await prisma.menu.update({
      where: { id },
      data: { isAvailable },
    });

    return successResponse(res, updated, `Menu item ${isAvailable ? 'enabled' : 'disabled'}`);
  } catch (error) {
    logger.error('Update menu availability error:', error);
    return errorResponse(res, 'Failed to update menu availability');
  }
}

export async function deleteMenu(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const menu = await prisma.menu.findUnique({ where: { id, deletedAt: null } });
    if (!menu) {
      return errorResponse(res, 'Menu item not found', 404);
    }

    await prisma.menu.update({
      where: { id },
      data: { deletedAt: new Date(), isAvailable: false },
    });

    return successResponse(res, null, 'Menu item deleted');
  } catch (error) {
    logger.error('Delete menu error:', error);
    return errorResponse(res, 'Failed to delete menu item');
  }
}

export async function updateMenuImage(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { imagePath } = req.body;

    const menu = await prisma.menu.findUnique({ where: { id, deletedAt: null } });
    if (!menu) {
      return errorResponse(res, 'Menu item not found', 404);
    }

    const updated = await prisma.menu.update({
      where: { id },
      data: { image: imagePath },
    });

    return successResponse(res, updated, 'Image updated');
  } catch (error) {
    logger.error('Update menu image error:', error);
    return errorResponse(res, 'Failed to update image');
  }
}
