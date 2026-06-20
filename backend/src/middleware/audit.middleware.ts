import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/database';
import { AuthRequest } from './auth.middleware';
import { logger } from '../utils/logger';

export function auditLog(action: string, entity: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const originalJson = res.json.bind(res);

    res.json = function (body: any) {
      if (body?.success && req.user) {
        prisma.auditLog
          .create({
            data: {
              userId: req.user.id,
              action,
              entity,
              entityId: req.params.id || body?.data?.id,
              newValues: req.body,
              ipAddress: req.ip,
              userAgent: req.get('user-agent'),
            },
          })
          .catch((err) => logger.error('Audit log error:', err));
      }
      return originalJson(body);
    };

    next();
  };
}
