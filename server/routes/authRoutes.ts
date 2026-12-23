import express from 'express';
import { rateLimit } from 'express-rate-limit';
import AuthController from '../controllers/AuthController';
import { protect } from '../middleware/auth';

const router = express.Router();

/** Brute-force protection on the endpoints that guess at or send secrets. Not on /me, which every page load calls. */
const guard = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
  skip: () => process.env.NODE_ENV === 'test',
});

router.post('/register', guard, AuthController.register);
router.post('/login', guard, AuthController.login);
router.post('/forgot-password', guard, AuthController.forgotPassword);
router.post('/reset-password', guard, AuthController.resetPassword);
router.post('/verify-email', guard, AuthController.verifyEmail);
router.post('/resend-verification', guard, protect, AuthController.resendVerification);
router.post('/change-password', guard, protect, AuthController.changePassword);
router.get('/me', protect, AuthController.getMe);

export default router;
