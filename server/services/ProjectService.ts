import ProjectRepository from '../repositories/ProjectRepository';
import TaskRepository from '../repositories/TaskRepository';
import CycleRepository from '../repositories/CycleRepository';
import CommentRepository from '../repositories/CommentRepository';
import ActivityRepository from '../repositories/ActivityRepository';
import AppError from '../utils/AppError';
import { IProjectDocument } from '../models/Project';
import { IUserDocument } from '../models/User';
import { requireRoom } from '../config/plans';

const withTotal = (counts: Record<string, number> = {}) => ({
  ...counts,
  total: Object.values(counts).reduce((a, b) => a + b, 0),
});

class ProjectService {
  async createProject(user: IUserDocument, data: Record<string, any>): Promise<IProjectDocument> {
    const userId = String(user._id);
    requireRoom(user, 'projects', await ProjectRepository.count({ userId, status: 'active' }));
    const project = await ProjectRepository.create({ ...data, userId });
    await ActivityRepository.log(userId, 'Project', project._id, 'created', `Created project "${project.name}"`);
    return project;
  }

  async getProjects(userId: string): Promise<any[]> {
    const [projects, counts] = await Promise.all([ProjectRepository.findActive(userId), TaskRepository.statusCounts(userId)]);
    return projects.map((p) => ({ ...p.toObject(), stats: withTotal(counts[String(p._id)]) }));
  }

  /** Throws 404 unless the project exists and is theirs. */
  async getProject(id: string, userId: string): Promise<IProjectDocument> {
    const project = await ProjectRepository.findOwned(id, userId);
    if (!project) throw new AppError('Project not found', 404);
    return project;
  }

  async getProjectWithStats(id: string, userId: string) {
    const project = await this.getProject(id, userId);
    const counts = await TaskRepository.statusCounts(userId, id);
    return { project, stats: withTotal(counts[id]) };
  }

  async updateProject(id: string, userId: string, data: Record<string, any>): Promise<IProjectDocument> {
    const project = await ProjectRepository.updateOwned(id, userId, { $set: data });
    if (!project) throw new AppError('Project not found', 404);
    await ActivityRepository.log(userId, 'Project', id, 'updated', `Updated project "${project.name}"`);
    return project;
  }

  /** Deletes the project and everything in it. */
  async deleteProject(id: string, userId: string): Promise<void> {
    await this.getProject(id, userId);
    const tasks = await TaskRepository.findByProject(id, userId);
    const taskIds = tasks.map((t) => t._id);
    await CommentRepository.deleteMany({ taskId: { $in: taskIds } });
    await ActivityRepository.deleteMany({ userId, entityId: { $in: [...taskIds, id] } });
    await TaskRepository.deleteMany({ projectId: id, userId });
    await CycleRepository.deleteMany({ projectId: id, userId });
    await ProjectRepository.deleteOwned(id, userId);
  }
}

export default new ProjectService();
