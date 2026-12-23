import HabitService from '../services/HabitService';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';
import { HABIT_RECURRENCE, HABIT_TYPES } from '../../shared/types';

const fields: Schema = {
  title:        { type: 'string', max: 120 },
  type:         { type: 'string', enum: HABIT_TYPES },
  recurrence:   { type: 'string', enum: HABIT_RECURRENCE },
  githubLinked: { type: 'boolean' },
};

class HabitController {
  getHabits = asyncHandler(async (req, res) => {
    const habits = await HabitService.getUserHabits(req.user);
    res.json({ success: true, count: habits.length, habits });
  });

  createHabit = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { ...fields, title: { ...fields.title, required: true } });
    res.status(201).json({ success: true, habit: await HabitService.createHabit(req.user, data) });
  });

  updateHabit = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, fields);
    res.json({ success: true, habit: await HabitService.updateHabit(req.params.id, req.userId, data) });
  });

  deleteHabit = asyncHandler(async (req, res) => {
    await HabitService.updateHabit(req.params.id, req.userId, { isActive: false });
    res.json({ success: true, message: 'Habit removed' });
  });

  logActivity = asyncHandler(async (req, res) => {
    const result = await HabitService.logActivity(req.params.id, req.user);
    res.status(result.created ? 201 : 200).json({ success: true, ...result });
  });

  getHeatmap = asyncHandler(async (req, res) => {
    res.json({ success: true, heatmap: await HabitService.getHeatmapData(req.user) });
  });

  getLogs = asyncHandler(async (req, res) => {
    res.json({ success: true, logs: await HabitService.getHabitLogs(req.params.id, req.user) });
  });
}

export default new HabitController();
