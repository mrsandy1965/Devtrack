import express from 'express';
import DashboardController from '../controllers/DashboardController';
import { protect } from '../middleware/auth';

const router = express.Router();

router.get('/', protect, DashboardController.getDashboard);

export default router;
