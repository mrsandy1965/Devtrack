import CycleRepository from '../repositories/CycleRepository';
import TaskRepository from '../repositories/TaskRepository';
import ActivityRepository from '../repositories/ActivityRepository';
import ProjectService from './ProjectService';
import TaskService from './TaskService';
import AppError from '../utils/AppError';
import { ICycleDocument } from '../models/Cycle';

const checkDates = (start: Date | string, end: Date | string) => {
  if (new Date(end) <= new Date(start)) throw new AppError('End date must be after start date', 400);
};

class CycleService {
  async createCycle(projectId: string, userId: string, data: Record<string, any>): Promise<ICycleDocument> {
    await ProjectService.getProject(projectId, userId);
    checkDates(data.startDate, data.endDate);
    const cycle = await CycleRepository.create({ ...data, projectId, userId });
    await ActivityRepository.log(userId, 'Cycle', cycle._id, 'created', `Created cycle "${cycle.name}"`);
    return cycle;
  }

  async getCycles(projectId: string, userId: string): Promise<ICycleDocument[]> {
    await ProjectService.getProject(projectId, userId);
    return CycleRepository.findByProject(projectId, userId);
  }

  private async get(id: string, userId: string): Promise<ICycleDocument> {
    const cycle = await CycleRepository.findOwned(id, userId);
    if (!cycle) throw new AppError('Cycle not found', 404);
    return cycle;
  }

  async getCycleDetail(id: string, userId: string) {
    const cycle = await this.get(id, userId);
    const tasks = await TaskRepository.findByProject(String(cycle.projectId), userId, { cycleId: id });
    const open = tasks.filter((t) => t.status !== 'cancelled');
    const done = open.filter((t) => t.status === 'done').length;
    const progress = {
      total: open.length,
      done,
      remaining: open.length - done,
      percent: open.length > 0 ? Math.round((done / open.length) * 100) : 0,
    };
    return { cycle, tasks, progress };
  }

  async updateCycle(id: string, userId: string, data: Record<string, any>): Promise<ICycleDocument | null> {
    const cycle = await this.get(id, userId);
    checkDates(data.startDate ?? cycle.startDate, data.endDate ?? cycle.endDate);
    return CycleRepository.updateOwned(id, userId, { $set: data });
  }

  async deleteCycle(id: string, userId: string): Promise<void> {
    await this.get(id, userId);
    await TaskRepository.clearCycle(id, userId);
    await CycleRepository.deleteOwned(id, userId);
  }

  async addTask(id: string, taskId: string, userId: string) {
    const cycle = await this.get(id, userId);
    const task = await TaskService.getTask(taskId, userId);
    if (String(task.projectId) !== String(cycle.projectId)) throw new AppError('That task is in another project', 400);
    await ActivityRepository.log(userId, 'Task', taskId, 'assigned_cycle', `Added to cycle "${cycle.name}"`);
    return TaskRepository.updateOwned(taskId, userId, { $set: { cycleId: id } });
  }

  async removeTask(taskId: string, userId: string) {
    await TaskService.getTask(taskId, userId);
    return TaskRepository.updateOwned(taskId, userId, { $set: { cycleId: null } });
  }
}

export default new CycleService();
