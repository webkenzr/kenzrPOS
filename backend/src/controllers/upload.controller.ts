import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Ensure upload directories exist
['menus', 'categories', 'avatars'].forEach((dir) => {
  const fullPath = path.join(UPLOAD_DIR, dir);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

const storage = multer.memoryStorage();

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed'));
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880'), // 5MB
  },
  fileFilter,
});

export async function uploadMenuImage(req: Request, res: Response) {
  try {
    if (!req.file) {
      return errorResponse(res, 'No file uploaded', 400);
    }

    const filename = `${uuidv4()}.webp`;
    const outputPath = path.join(UPLOAD_DIR, 'menus', filename);

    // Process image with sharp
    await sharp(req.file.buffer)
      .resize(800, 600, { fit: 'cover', position: 'center' })
      .webp({ quality: 85 })
      .toFile(outputPath);

    // Also create thumbnail
    const thumbFilename = `thumb_${filename}`;
    const thumbPath = path.join(UPLOAD_DIR, 'menus', thumbFilename);
    await sharp(req.file.buffer)
      .resize(200, 200, { fit: 'cover', position: 'center' })
      .webp({ quality: 75 })
      .toFile(thumbPath);

    const imagePath = `/uploads/menus/${filename}`;
    const thumbImagePath = `/uploads/menus/${thumbFilename}`;

    return successResponse(res, { imagePath, thumbImagePath }, 'Image uploaded');
  } catch (error) {
    logger.error('Upload menu image error:', error);
    return errorResponse(res, 'Failed to upload image');
  }
}

export async function uploadCategoryImage(req: Request, res: Response) {
  try {
    if (!req.file) {
      return errorResponse(res, 'No file uploaded', 400);
    }

    const filename = `${uuidv4()}.webp`;
    const outputPath = path.join(UPLOAD_DIR, 'categories', filename);

    await sharp(req.file.buffer)
      .resize(400, 300, { fit: 'cover', position: 'center' })
      .webp({ quality: 85 })
      .toFile(outputPath);

    return successResponse(res, { imagePath: `/uploads/categories/${filename}` }, 'Image uploaded');
  } catch (error) {
    logger.error('Upload category image error:', error);
    return errorResponse(res, 'Failed to upload image');
  }
}

export async function uploadAvatarImage(req: Request, res: Response) {
  try {
    if (!req.file) {
      return errorResponse(res, 'No file uploaded', 400);
    }

    const filename = `${uuidv4()}.webp`;
    const outputPath = path.join(UPLOAD_DIR, 'avatars', filename);

    await sharp(req.file.buffer)
      .resize(200, 200, { fit: 'cover', position: 'center' })
      .webp({ quality: 85 })
      .toFile(outputPath);

    return successResponse(res, { imagePath: `/uploads/avatars/${filename}` }, 'Avatar uploaded');
  } catch (error) {
    logger.error('Upload avatar error:', error);
    return errorResponse(res, 'Failed to upload avatar');
  }
}

export function deleteFile(filePath: string) {
  const fullPath = path.join(process.cwd(), filePath.replace('/uploads', 'uploads'));
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}
