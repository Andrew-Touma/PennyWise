import express from 'express';
import healthRoutes from './healthRoutes.js';

const router = express.Router();

router.use('/health', healthRoutes);
// Phase 2: router.use('/auth', authRoutes);

export default router;