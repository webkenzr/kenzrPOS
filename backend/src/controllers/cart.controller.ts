import { Request, Response } from 'express';
import { prisma } from '../config/database';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { emitToTable } from '../config/socket';

function getCartSessionExpiry(): Date {
  const expiry = new Date();
  expiry.setHours(expiry.getHours() + 4); // 4 hour cart session
  return expiry;
}

async function getOrCreateCartSession(tableNumber: string) {
  const table = await prisma.restaurantTable.findUnique({
    where: { tableNumber, deletedAt: null },
  });

  if (!table) {
    throw new Error('Table not found');
  }

  let session = await prisma.cartSession.findUnique({
    where: { tableId: table.id },
    include: {
      items: {
        include: { menu: { include: { category: true } } },
      },
    },
  });

  // Create or refresh session
  if (!session || session.expiresAt < new Date()) {
    if (session) {
      // Clear expired session items
      await prisma.cartItem.deleteMany({ where: { cartSessionId: session.id } });
      session = await prisma.cartSession.update({
        where: { id: session.id },
        data: { expiresAt: getCartSessionExpiry() },
        include: {
          items: {
            include: { menu: { include: { category: true } } },
          },
        },
      });
    } else {
      session = await prisma.cartSession.create({
        data: {
          tableId: table.id,
          expiresAt: getCartSessionExpiry(),
        },
        include: {
          items: {
            include: { menu: { include: { category: true } } },
          },
        },
      });
    }
  }

  return { session, table };
}

export async function getCart(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;

    const { session, table } = await getOrCreateCartSession(tableNumber);

    const total = session.items.reduce(
      (sum, item) => sum + Number(item.menu.price) * item.quantity,
      0
    );

    return successResponse(res, {
      sessionId: session.id,
      tableNumber: table.tableNumber,
      tableName: table.name,
      items: session.items,
      total,
      itemCount: session.items.reduce((sum, item) => sum + item.quantity, 0),
    });
  } catch (error: any) {
    logger.error('Get cart error:', error);
    if (error.message === 'Table not found') {
      return errorResponse(res, 'Table not found', 404);
    }
    return errorResponse(res, 'Failed to get cart');
  }
}

export async function addToCart(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;
    const { menuId, quantity, notes, addedBy } = req.body;

    const { session, table } = await getOrCreateCartSession(tableNumber);

    // Check menu item exists and is available
    const menu = await prisma.menu.findUnique({
      where: { id: menuId, deletedAt: null, isAvailable: true },
    });

    if (!menu) {
      return errorResponse(res, 'Menu item not found or unavailable', 404);
    }

    // Check if item already in cart
    const existingItem = await prisma.cartItem.findFirst({
      where: { cartSessionId: session.id, menuId },
    });

    let cartItem;
    if (existingItem) {
      cartItem = await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: {
          quantity: existingItem.quantity + quantity,
          notes: notes || existingItem.notes,
          addedBy,
        },
        include: { menu: { include: { category: true } } },
      });
    } else {
      cartItem = await prisma.cartItem.create({
        data: {
          cartSessionId: session.id,
          menuId,
          quantity,
          notes,
          addedBy,
        },
        include: { menu: { include: { category: true } } },
      });
    }

    // Get updated cart
    const updatedSession = await prisma.cartSession.findUnique({
      where: { id: session.id },
      include: {
        items: { include: { menu: { include: { category: true } } } },
      },
    });

    const total = updatedSession!.items.reduce(
      (sum, item) => sum + Number(item.menu.price) * item.quantity,
      0
    );

    const cartData = {
      sessionId: session.id,
      tableNumber: table.tableNumber,
      items: updatedSession!.items,
      total,
      itemCount: updatedSession!.items.reduce((sum, item) => sum + item.quantity, 0),
      lastAdded: cartItem,
    };

    // Emit to table room via Socket.IO
    const io = req.app.get('io');
    if (io) {
      emitToTable(io, tableNumber, 'cart:updated', cartData);
    }

    return successResponse(res, cartData, 'Item added to cart');
  } catch (error: any) {
    logger.error('Add to cart error:', error);
    if (error.message === 'Table not found') {
      return errorResponse(res, 'Table not found', 404);
    }
    return errorResponse(res, 'Failed to add to cart');
  }
}

export async function updateCartItem(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;
    const itemId = req.params.itemId as string;
    const { quantity, notes } = req.body;

    const { session, table } = await getOrCreateCartSession(tableNumber);

    const cartItem = await prisma.cartItem.findFirst({
      where: { id: itemId, cartSessionId: session.id },
    });

    if (!cartItem) {
      return errorResponse(res, 'Cart item not found', 404);
    }

    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: itemId } });
    } else {
      await prisma.cartItem.update({
        where: { id: itemId },
        data: { quantity, notes },
      });
    }

    // Get updated cart
    const updatedSession = await prisma.cartSession.findUnique({
      where: { id: session.id },
      include: {
        items: { include: { menu: { include: { category: true } } } },
      },
    });

    const total = updatedSession!.items.reduce(
      (sum, item) => sum + Number(item.menu.price) * item.quantity,
      0
    );

    const cartData = {
      sessionId: session.id,
      tableNumber: table.tableNumber,
      items: updatedSession!.items,
      total,
      itemCount: updatedSession!.items.reduce((sum, item) => sum + item.quantity, 0),
    };

    const io = req.app.get('io');
    if (io) {
      emitToTable(io, tableNumber, 'cart:updated', cartData);
    }

    return successResponse(res, cartData, 'Cart updated');
  } catch (error: any) {
    logger.error('Update cart item error:', error);
    return errorResponse(res, 'Failed to update cart');
  }
}

export async function removeFromCart(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;
    const itemId = req.params.itemId as string;

    const { session, table } = await getOrCreateCartSession(tableNumber);

    await prisma.cartItem.deleteMany({
      where: { id: itemId, cartSessionId: session.id },
    });

    const updatedSession = await prisma.cartSession.findUnique({
      where: { id: session.id },
      include: {
        items: { include: { menu: { include: { category: true } } } },
      },
    });

    const total = updatedSession!.items.reduce(
      (sum, item) => sum + Number(item.menu.price) * item.quantity,
      0
    );

    const cartData = {
      sessionId: session.id,
      tableNumber: table.tableNumber,
      items: updatedSession!.items,
      total,
      itemCount: updatedSession!.items.reduce((sum, item) => sum + item.quantity, 0),
    };

    const io = req.app.get('io');
    if (io) {
      emitToTable(io, tableNumber, 'cart:updated', cartData);
    }

    return successResponse(res, cartData, 'Item removed from cart');
  } catch (error) {
    logger.error('Remove from cart error:', error);
    return errorResponse(res, 'Failed to remove from cart');
  }
}

export async function clearCart(req: Request, res: Response) {
  try {
    const tableNumber = req.params.tableNumber as string;

    const { session, table } = await getOrCreateCartSession(tableNumber);

    await prisma.cartItem.deleteMany({ where: { cartSessionId: session.id } });

    const cartData = {
      sessionId: session.id,
      tableNumber: table.tableNumber,
      items: [],
      total: 0,
      itemCount: 0,
    };

    const io = req.app.get('io');
    if (io) {
      emitToTable(io, tableNumber, 'cart:cleared', cartData);
    }

    return successResponse(res, cartData, 'Cart cleared');
  } catch (error) {
    logger.error('Clear cart error:', error);
    return errorResponse(res, 'Failed to clear cart');
  }
}
