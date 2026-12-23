import DashboardService from '../services/DashboardService';
import asyncHandler from '../utils/asyncHandler';

class DashboardController {
  getDashboard = asyncHandler(async (req, res) => {
    res.json({ success: true, data: await DashboardService.getDashboardData(req.user) });
  });
}

export default new DashboardController();
