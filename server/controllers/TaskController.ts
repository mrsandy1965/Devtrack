import TaskService from '../services/TaskService';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';
import AppError from '../utils/AppError';
import { VALID_PRIORITIES, VALID_STATUSES } from '../../shared/types';

const status: Schema[string] = { type: 'string', enum: VALID_STATUSES };
const fields: Schema = {
  title:       { type: 'string', max: 255 },
  description: { type: 'string', max: 10000 },
  status,
  priority:    { type: 'string', enum: VALID_PRIORITIES },
  dueDate:     { type: 'date', nullable: true },
  estimate:    { type: 'number', min: 0, max: 21 },
  labels:      { type: 'labels' },
  subtasks:    { type: 'subtasks' },
};

class TaskController {
  createTask = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { ...fields, title: { ...fields.title, required: true } });
    res.status(201).json({ success: true, task: await TaskService.createTask(req.userId, req.params.id, data) });
  });

  getTask = asyncHandler(async (req, res) => {
    res.json({ success: true, ...(await TaskService.getTaskDetail(req.params.id, req.userId)) });
  });

  updateTask = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, fields);
    if (data.title === '') throw new AppError('title is required', 400);
    res.json({ success: true, task: await TaskService.updateTask(req.params.id, req.userId, data) });
  });

  deleteTask = asyncHandler(async (req, res) => {
    await TaskService.deleteTask(req.params.id, req.userId);
    res.json({ success: true, message: 'Task deleted' });
  });

  reorderTasks = asyncHandler(async (req, res) => {
    const { updates } = req.body || {};
    if (!Array.isArray(updates) || updates.length > 1000) throw new AppError('updates must be a list of at most 1000', 400);
    const clean = updates.map((u) => Validator.pick(u, {
      id: { type: 'objectId', required: true },
      orderIndex: { type: 'number', required: true, min: 0 },
      status,
    }));
    if (clean.length > 0) await TaskService.reorderTasks(req.userId, clean as any);
    res.json({ success: true });
  });

  addComment = asyncHandler(async (req, res) => {
    const { content } = Validator.pick(req.body, { content: { type: 'string', required: true, max: 5000 } });
    res.status(201).json({ success: true, comment: await TaskService.addComment(req.params.id, req.userId, content) });
  });

  deleteComment = asyncHandler(async (req, res) => {
    await TaskService.deleteComment(req.params.commentId, req.userId);
    res.json({ success: true, message: 'Comment deleted' });
  });

  search = asyncHandler(async (req, res) => {
    const results = await TaskService.search(req.userId, String(req.query.q || ''));
    res.json({ success: true, count: results.length, results });
  });
}

export default new TaskController();
