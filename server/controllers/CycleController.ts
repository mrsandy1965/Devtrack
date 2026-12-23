import CycleService from '../services/CycleService';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';

const fields: Schema = {
  name:        { type: 'string', max: 100 },
  description: { type: 'string', max: 500 },
  startDate:   { type: 'date' },
  endDate:     { type: 'date' },
};

class CycleController {
  getCycles = asyncHandler(async (req, res) => {
    res.json({ success: true, cycles: await CycleService.getCycles(req.params.projectId, req.userId) });
  });

  createCycle = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, {
      name:        { ...fields.name, required: true },
      description: fields.description,
      startDate:   { ...fields.startDate, required: true },
      endDate:     { ...fields.endDate, required: true },
    });
    res.status(201).json({ success: true, cycle: await CycleService.createCycle(req.params.projectId, req.userId, data) });
  });

  getCycleDetail = asyncHandler(async (req, res) => {
    res.json({ success: true, ...(await CycleService.getCycleDetail(req.params.id, req.userId)) });
  });

  updateCycle = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, fields);
    res.json({ success: true, cycle: await CycleService.updateCycle(req.params.id, req.userId, data) });
  });

  deleteCycle = asyncHandler(async (req, res) => {
    await CycleService.deleteCycle(req.params.id, req.userId);
    res.json({ success: true, message: 'Cycle deleted' });
  });

  addTask = asyncHandler(async (req, res) => {
    const { taskId } = Validator.pick(req.body, { taskId: { type: 'objectId', required: true } });
    res.json({ success: true, task: await CycleService.addTask(req.params.id, taskId, req.userId) });
  });

  removeTask = asyncHandler(async (req, res) => {
    res.json({ success: true, task: await CycleService.removeTask(req.params.taskId, req.userId) });
  });
}

export default new CycleController();
