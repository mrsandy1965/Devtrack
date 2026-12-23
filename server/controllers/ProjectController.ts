import ProjectService from '../services/ProjectService';
import TaskService from '../services/TaskService';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';
import { VALID_PRIORITIES, VALID_STATUSES } from '../../shared/types';

const fields: Schema = {
  name:        { type: 'string', max: 100 },
  description: { type: 'string', max: 500 },
  color:       { type: 'string', max: 20 },
  icon:        { type: 'string', max: 30 },
};

class ProjectController {
  getProjects = asyncHandler(async (req, res) => {
    const projects = await ProjectService.getProjects(req.userId);
    res.json({ success: true, count: projects.length, projects });
  });

  createProject = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { ...fields, name: { ...fields.name, required: true } });
    res.status(201).json({ success: true, project: await ProjectService.createProject(req.user, data) });
  });

  getProject = asyncHandler(async (req, res) => {
    res.json({ success: true, ...(await ProjectService.getProjectWithStats(req.params.id, req.userId)) });
  });

  updateProject = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, fields);
    res.json({ success: true, project: await ProjectService.updateProject(req.params.id, req.userId, data) });
  });

  archiveProject = asyncHandler(async (req, res) => {
    await ProjectService.updateProject(req.params.id, req.userId, { status: 'archived' });
    res.json({ success: true, message: 'Project archived' });
  });

  deleteProject = asyncHandler(async (req, res) => {
    await ProjectService.deleteProject(req.params.id, req.userId);
    res.json({ success: true, message: 'Project deleted' });
  });

  getProjectTasks = asyncHandler(async (req, res) => {
    const filters = Validator.pick(req.query, {
      status:   { type: 'string', enum: VALID_STATUSES },
      priority: { type: 'string', enum: VALID_PRIORITIES },
      cycleId:  { type: 'objectId' },
    });
    // An empty filter means "any"
    const set = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    const tasks = await TaskService.getProjectTasks(req.params.id, req.userId, set);
    res.json({ success: true, total: tasks.length, tasks });
  });

  getBoardView = asyncHandler(async (req, res) => {
    const tasks = await TaskService.getProjectTasks(req.params.id, req.userId);
    const board = Object.fromEntries(VALID_STATUSES.map((s) => [s, tasks.filter((t) => t.status === s)]));
    res.json({ success: true, board });
  });
}

export default new ProjectController();
