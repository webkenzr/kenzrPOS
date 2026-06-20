import { Router } from 'express';
import {
  getDashboardStats,
  getPopularMenus,
  getSalesChart,
  getTableStatus,
  getDailySummary,
} from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middleware/auth.middleware';

const router = Router();

router.use(authenticate);
router.use(authorize('OWNER', 'ADMIN', 'CASHIER'));

router.get('/stats', getDashboardStats);
router.get('/popular-menus', getPopularMenus);
router.get('/sales-chart', getSalesChart);
router.get('/table-status', getTableStatus);
router.get('/daily-summary', getDailySummary);

export default router;
