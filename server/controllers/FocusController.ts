import FocusService from '../services/FocusService';
import asyncHandler from '../utils/asyncHandler';
import Validator from '../utils/Validator';

class FocusController {
  startSession = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, {
      duration: { type: 'number', min: 1, max: 120 },
      habitId:  { type: 'objectId' },
      notes:    { type: 'string', max: 2000 },
    });
    res.status(201).json({ success: true, session: await FocusService.startSession(req.userId, data) });
  });

  endSession = asyncHandler(async (req, res) => {
    res.json({ success: true, session: await FocusService.endSession(req.params.id, req.user) });
  });

  getHistory = asyncHandler(async (req, res) => {
    res.json({ success: true, sessions: await FocusService.getHistory(req.userId) });
  });

  getStats = asyncHandler(async (req, res) => {
    res.json({ success: true, stats: await FocusService.getStats(req.userId) });
  });

  deleteSession = asyncHandler(async (req, res) => {
    await FocusService.deleteSession(req.params.id, req.userId);
    res.json({ success: true, message: 'Session deleted' });
  });
}

export default new FocusController();
