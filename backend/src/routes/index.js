import express from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import categoryRoutes from './categoryRoutes.js';
import rateRoutes from './rateRoutes.js';
import expenseRoutes from './expenseRoutes.js';
import receiptRoutes from './receiptRoutes.js';
import budgetRoutes from './budgetRoutes.js';
import scheduleRoutes from './scheduleRoutes.js';
import adminRoutes from './adminRoutes.js';
import supportRoutes from './supportRoutes.js';
import reportRoutes from './reportRoutes.js';
import templateRoutes from './templateRoutes.js';
import templateClientRoutes from './templateClientRoutes.js';
import incomeRoutes from './incomeRoutes.js';
import planRoutes from './planRoutes.js';

// Every route group is mounted here, under /api/v1 (set in app.js)
const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/rates', rateRoutes);
router.use('/expenses', expenseRoutes);
router.use('/receipts', receiptRoutes);
router.use('/budgets', budgetRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/admin', adminRoutes);
router.use('/support', supportRoutes);
router.use('/reports', reportRoutes);
router.use('/categories/templates', templateClientRoutes);
router.use('/admin/templates', templateRoutes);
router.use('/incomes', incomeRoutes);
router.use('/plan', planRoutes);

export default router;
