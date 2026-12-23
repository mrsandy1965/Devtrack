import express from 'express';
import BillingController from '../controllers/BillingController';
import { protect } from '../middleware/auth';

const router = express.Router();

// The webhook is mounted in app.ts, since its signature covers the raw body.
router.get('/plans', BillingController.plans);
router.post('/checkout', protect, BillingController.checkout);
router.post('/portal', protect, BillingController.portal);

export default router;
