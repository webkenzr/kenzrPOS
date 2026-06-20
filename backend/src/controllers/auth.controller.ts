import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { signToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { successResponse, errorResponse } from '../utils/response';
import { AuthRequest } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email, deletedAt: null },
    });

    if (!user || !user.isActive) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return errorResponse(res, 'Invalid email or password', 401);
    }

    const payload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const accessToken = signToken(payload);
    const refreshToken = signRefreshToken(payload);

    return successResponse(res, {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
      },
    }, 'Login successful');
  } catch (error) {
    logger.error('Login error:', error);
    return errorResponse(res, 'Login failed');
  }
}

export async function register(req: Request, res: Response) {
  try {
    const { email, password, name, role, phone } = req.body;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return errorResponse(res, 'Email already in use', 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role: role || 'CASHIER',
        phone,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    return successResponse(res, user, 'User created successfully', 201);
  } catch (error) {
    logger.error('Register error:', error);
    return errorResponse(res, 'Registration failed');
  }
}

export async function refreshToken(req: Request, res: Response) {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return errorResponse(res, 'Refresh token required', 400);
    }

    const payload = verifyRefreshToken(refreshToken);

    const user = await prisma.user.findUnique({
      where: { id: payload.id, isActive: true, deletedAt: null },
    });

    if (!user) {
      return errorResponse(res, 'User not found', 401);
    }

    const newPayload = { id: user.id, email: user.email, role: user.role, name: user.name };
    const accessToken = signToken(newPayload);
    const newRefreshToken = signRefreshToken(newPayload);

    return successResponse(res, { accessToken, refreshToken: newRefreshToken });
  } catch (error) {
    return errorResponse(res, 'Invalid refresh token', 401);
  }
}

export async function getProfile(req: AuthRequest, res: Response) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        avatar: true,
        isActive: true,
        createdAt: true,
      },
    });

    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    return successResponse(res, user);
  } catch (error) {
    logger.error('Get profile error:', error);
    return errorResponse(res, 'Failed to get profile');
  }
}

export async function updateProfile(req: AuthRequest, res: Response) {
  try {
    const { name, phone } = req.body;

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name, phone },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        avatar: true,
      },
    });

    return successResponse(res, user, 'Profile updated');
  } catch (error) {
    logger.error('Update profile error:', error);
    return errorResponse(res, 'Failed to update profile');
  }
}

export async function changePassword(req: AuthRequest, res: Response) {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return errorResponse(res, 'Current password is incorrect', 400);
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    return successResponse(res, null, 'Password changed successfully');
  } catch (error) {
    logger.error('Change password error:', error);
    return errorResponse(res, 'Failed to change password');
  }
}

// Admin: List all users
export async function listUsers(req: AuthRequest, res: Response) {
  try {
    const users = await prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(res, users);
  } catch (error) {
    logger.error('List users error:', error);
    return errorResponse(res, 'Failed to list users');
  }
}

export async function updateUser(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;
    const { name, email, role, phone, isActive } = req.body;

    const user = await prisma.user.findUnique({ where: { id, deletedAt: null } });
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { name, email, role, phone, isActive },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        isActive: true,
      },
    });

    return successResponse(res, updated, 'User updated');
  } catch (error) {
    logger.error('Update user error:', error);
    return errorResponse(res, 'Failed to update user');
  }
}

export async function deleteUser(req: AuthRequest, res: Response) {
  try {
    const id = req.params.id as string;

    if (id === req.user!.id) {
      return errorResponse(res, 'Cannot delete your own account', 400);
    }

    await prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return successResponse(res, null, 'User deleted');
  } catch (error) {
    logger.error('Delete user error:', error);
    return errorResponse(res, 'Failed to delete user');
  }
}
