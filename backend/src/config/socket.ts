import { Server, Socket } from 'socket.io';
import { logger } from '../utils/logger';
import { prisma } from './database';
import { verifyToken } from '../utils/jwt';

export function setupSocketHandlers(io: Server) {
  // Middleware for auth on admin/kitchen namespaces
  const adminNamespace = io.of('/admin');
  const kitchenNamespace = io.of('/kitchen');
  const tableNamespace = io.of('/table');

  // Admin namespace - requires authentication
  adminNamespace.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const payload = verifyToken(token);
      (socket as any).user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  adminNamespace.on('connection', (socket: Socket) => {
    const user = (socket as any).user;
    logger.info(`Admin connected: ${user?.email} [${socket.id}]`);

    socket.join('admin-room');

    socket.on('disconnect', () => {
      logger.info(`Admin disconnected: ${user?.email} [${socket.id}]`);
    });
  });

  // Kitchen namespace - requires authentication
  kitchenNamespace.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const payload = verifyToken(token);
      (socket as any).user = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  kitchenNamespace.on('connection', (socket: Socket) => {
    const user = (socket as any).user;
    logger.info(`Kitchen connected: ${user?.email} [${socket.id}]`);

    socket.join('kitchen-room');

    socket.on('ticket:update', async (data: { ticketId: string; status: string }) => {
      try {
        // Broadcast ticket update to all kitchen screens and admin
        kitchenNamespace.to('kitchen-room').emit('ticket:updated', data);
        adminNamespace.to('admin-room').emit('ticket:updated', data);
      } catch (error) {
        logger.error('Socket ticket:update error:', error);
      }
    });

    socket.on('disconnect', () => {
      logger.info(`Kitchen disconnected: ${user?.email} [${socket.id}]`);
    });
  });

  // Table namespace - no auth required (customer-facing)
  tableNamespace.on('connection', (socket: Socket) => {
    logger.info(`Table client connected [${socket.id}]`);

    // Customer joins a table room
    socket.on('table:join', async (data: { tableNumber: string; sessionKey?: string }) => {
      const { tableNumber } = data;
      const room = `table:${tableNumber}`;

      // Leave previous rooms
      socket.rooms.forEach((r) => {
        if (r !== socket.id) socket.leave(r);
      });

      socket.join(room);
      logger.info(`Client joined table room: ${room}`);

      // Send current cart state
      try {
        const table = await prisma.restaurantTable.findUnique({
          where: { tableNumber },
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

        if (table?.cartSession) {
          socket.emit('cart:sync', {
            tableNumber,
            items: table.cartSession.items,
            sessionId: table.cartSession.id,
          });
        }
      } catch (error) {
        logger.error('Error syncing cart on join:', error);
      }

      socket.to(room).emit('table:user-joined', { socketId: socket.id });
    });

    socket.on('disconnect', () => {
      logger.info(`Table client disconnected [${socket.id}]`);
    });
  });

  // Main namespace events (for internal use)
  io.on('connection', (socket: Socket) => {
    logger.debug(`Main connection: ${socket.id}`);
  });
}

// Helper to emit to table room
export function emitToTable(io: Server, tableNumber: string, event: string, data: any) {
  io.of('/table').to(`table:${tableNumber}`).emit(event, data);
}

// Helper to emit to kitchen
export function emitToKitchen(io: Server, event: string, data: any) {
  io.of('/kitchen').to('kitchen-room').emit(event, data);
}

// Helper to emit to admin
export function emitToAdmin(io: Server, event: string, data: any) {
  io.of('/admin').to('admin-room').emit(event, data);
}
