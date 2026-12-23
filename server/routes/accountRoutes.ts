import express from 'express';
import AccountController from '../controllers/AccountController';
import { protect } from '../middleware/auth';

const router = express.Router();
router.use(protect);

router.patch('/', AccountController.update);
router.get('/export', AccountController.export);
router.post('/delete', AccountController.delete);

export default router;
