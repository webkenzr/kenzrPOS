import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

export async function listCategories(req: Request, res: Response) {
  try {
    const { isActive } = req.query;

    const where: any = { deletedAt: null };
    if (isActive !== undefined) {
      where.isActive = isActive === 'true';
    }

    const categories = await prisma.category.findMany({
      where,
      include: {
        _count: { select: { menus: { where: { deletedAt: null, isAvailable: true } } } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return successResponse(res, categories);
  } catch (error) {
    logger.error('List categories error:', error);
    return errorResponse(res, 'Failed to list categories');
  }
}

export async function getCategory(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const category = await prisma.category.findUnique({
      where: { id, deletedAt: null },
      include: {
        menus: {
          where: { deletedAt: null },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
    });

    if (!category) {
      return errorResponse(res, 'Category not found', 404);
    }

    return successResponse(res, category);
  } catch (error) {
    logger.error('Get category error:', error);
    return errorResponse(res, 'Failed to get category');
  }
}

export async function createCategory(req: Request, res: Response) {
  try {
    const { name, description, sortOrder } = req.body;

    const category = await prisma.category.create({
      data: { name, description, sortOrder: sortOrder || 0 },
    });

    return successResponse(res, category, 'Category created', 201);
  } catch (error) {
    logger.error('Create category error:', error);
    return errorResponse(res, 'Failed to create category');
  }
}

export async function updateCategory(req: Request, res: Response) {
  try {
    const id = req.params.id as string;
    const { name, description, sortOrder, isActive } = req.body;

    const category = await prisma.category.findUnique({ where: { id, deletedAt: null } });
    if (!category) {
      return errorResponse(res, 'Category not found', 404);
    }

    const updated = await prisma.category.update({
      where: { id },
      data: { name, description, sortOrder, isActive },
    });

    return successResponse(res, updated, 'Category updated');
  } catch (error) {
    logger.error('Update category error:', error);
    return errorResponse(res, 'Failed to update category');
  }
}

export async function deleteCategory(req: Request, res: Response) {
  try {
    const id = req.params.id as string;

    const menus = await prisma.menu.count({ where: { categoryId: id, deletedAt: null } });
    if (menus > 0) {
      return errorResponse(res, 'Cannot delete category with menu items', 400);
    }

    await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return successResponse(res, null, 'Category deleted');
  } catch (error) {
    logger.error('Delete category error:', error);
    return errorResponse(res, 'Failed to delete category');
  }
}
