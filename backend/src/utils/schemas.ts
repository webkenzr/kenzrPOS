import { z } from 'zod';

// Auth schemas
export const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const registerSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  role: z.enum(['OWNER', 'ADMIN', 'CASHIER', 'KITCHEN']).optional(),
  phone: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(6),
});

// Category schemas
export const categorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  description: z.string().optional(),
  sortOrder: z.number().int().default(0),
});

// Menu schemas
export const menuSchema = z.object({
  categoryId: z.string().min(1, 'Category is required'),
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().optional(),
  price: z.number().positive('Price must be positive'),
  isAvailable: z.boolean().default(true),
  isPopular: z.boolean().default(false),
  sortOrder: z.number().int().default(0),
});

// Table schemas
export const tableSchema = z.object({
  tableNumber: z.string().min(1, 'Table number is required').max(10),
  name: z.string().min(1, 'Name is required').max(100),
  capacity: z.number().int().positive().default(4),
  floor: z.number().int().positive().default(1),
});

export const tableStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING']),
});

// Cart schemas
export const cartItemSchema = z.object({
  menuId: z.string().min(1, 'Menu item is required'),
  quantity: z.number().int().positive('Quantity must be positive'),
  notes: z.string().optional(),
  addedBy: z.string().optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0, 'Quantity must be 0 or positive'),
  notes: z.string().optional(),
});

// Order schemas
export const createOrderSchema = z.object({
  tableId: z.string().min(1, 'Table is required'),
  notes: z.string().optional(),
  customerName: z.string().optional(),
  items: z.array(z.object({
    menuId: z.string().min(1),
    quantity: z.number().int().positive(),
    notes: z.string().optional(),
  })).min(1, 'At least one item is required'),
});

export const updateOrderSchema = z.object({
  notes: z.string().optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'COOKING', 'READY', 'SERVED', 'CANCELLED']).optional(),
});

export const addOrderItemSchema = z.object({
  menuId: z.string().min(1),
  quantity: z.number().int().positive(),
  notes: z.string().optional(),
});

// Kitchen schemas
export const kitchenTicketUpdateSchema = z.object({
  status: z.enum(['NEW', 'ACCEPTED', 'COOKING', 'READY', 'SERVED', 'CANCELLED']),
  notes: z.string().optional(),
});

// Payment schemas
export const createPaymentSchema = z.object({
  orderId: z.string().min(1, 'Order is required'),
  method: z.enum(['CASH', 'PROMPTPAY', 'CARD', 'EWALLET']),
  notes: z.string().optional(),
});

export const promptpaySchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  type: z.enum(['mobile', 'citizen_id', 'ewallet']).default('mobile'),
  id: z.string().min(1, 'PromptPay ID is required'),
});

// Query schemas
export const paginationSchema = z.object({
  page: z.string().optional().transform(v => parseInt(v || '1')),
  limit: z.string().optional().transform(v => Math.min(parseInt(v || '20'), 100)),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export const menuQuerySchema = paginationSchema.extend({
  categoryId: z.string().optional(),
  isAvailable: z.string().optional().transform(v => v === 'true' ? true : v === 'false' ? false : undefined),
  isPopular: z.string().optional().transform(v => v === 'true' ? true : undefined),
});

export const orderQuerySchema = paginationSchema.extend({
  status: z.string().optional(),
  tableId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
