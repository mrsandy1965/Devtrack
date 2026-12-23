import TaskRepository, { TaskFilters } from '../repositories/TaskRepository';
import CommentRepository from '../repositories/CommentRepository';
import ActivityRepository from '../repositories/ActivityRepository';
import ProjectService from './ProjectService';
import AppError from '../utils/AppError';
import { ITaskDocument } from '../models/Task';

const label = (v: unknown) => String(v).replace(/_/g, ' ');

class TaskService {
  async createTask(userId: string, projectId: string, data: Record<string, any>): Promise<ITaskDocument> {
    await ProjectService.getProject(projectId, userId);
    const orderIndex = await TaskRepository.nextOrderIndex(projectId, data.status || 'backlog');
    const task = await TaskRepository.create({ ...data, projectId, userId, orderIndex });
    await ActivityRepository.log(userId, 'Task', task._id, 'created', 'Created the task');
    return task;
  }

  async getProjectTasks(projectId: string, userId: string, filters: TaskFilters = {}): Promise<ITaskDocument[]> {
    await ProjectService.getProject(projectId, userId);
    return TaskRepository.findByProject(projectId, userId, filters);
  }

  async getTask(id: string, userId: string): Promise<ITaskDocument> {
    const task = await TaskRepository.findOwned(id, userId);
    if (!task) throw new AppError('Task not found', 404);
    return task;
  }

  async getTaskDetail(id: string, userId: string) {
    const task = await this.getTask(id, userId);
    const [comments, activity] = await Promise.all([CommentRepository.findByTask(id), ActivityRepository.findByEntity(id)]);
    return { task, comments, activity };
  }

  async updateTask(id: string, userId: string, data: Record<string, any>): Promise<ITaskDocument> {
    const before = await this.getTask(id, userId);
    const task = await TaskRepository.updateOwned(id, userId, { $set: data });
    if (!task) throw new AppError('Task not found', 404);

    const changes = (['status', 'priority'] as const)
      .filter((k) => data[k] && data[k] !== before[k])
      .map((k) => `${k} from ${label(before[k])} to ${label(data[k])}`);
    if (data.title && data.title !== before.title) changes.push('the title');
    if (changes.length > 0) {
      await ActivityRepository.log(userId, 'Task', id, 'updated', `Changed ${changes.join(' and ')}`);
    }
    return task;
  }

  async deleteTask(id: string, userId: string): Promise<void> {
    if (!(await TaskRepository.deleteOwned(id, userId))) throw new AppError('Task not found', 404);
    await CommentRepository.deleteMany({ taskId: id });
    await ActivityRepository.deleteMany({ userId, entityId: id });
  }

  reorderTasks(userId: string, updates: { id: string; orderIndex: number; status?: string }[]): Promise<void> {
    return TaskRepository.reorder(userId, updates);
  }

  async addComment(taskId: string, userId: string, content: string) {
    await this.getTask(taskId, userId);
    const comment = await CommentRepository.create({ taskId, userId, content });
    return comment.populate('userId', 'name avatarUrl');
  }

  async deleteComment(id: string, userId: string): Promise<void> {
    if (!(await CommentRepository.deleteOwned(id, userId))) throw new AppError('Comment not found', 404);
  }

  search(userId: string, q: string): Promise<ITaskDocument[]> {
    const text = q.trim().slice(0, 100);
    return text.length < 2 ? Promise.resolve([]) : TaskRepository.search(userId, text);
  }
}

export default new TaskService();
