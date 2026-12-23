import express from 'express';
import GitHubController from '../controllers/GitHubController';
import HabitController from '../controllers/HabitController';
import { protect } from '../middleware/auth';

const router = express.Router();
router.use(protect);

router.post('/connect', GitHubController.connect);
router.post('/disconnect', GitHubController.disconnect);
router.post('/sync', GitHubController.sync);
router.get('/heatmap', HabitController.getHeatmap);

export default router;
