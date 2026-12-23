import BaseRepository from './BaseRepository';
import Project, { IProjectDocument } from '../models/Project';

class ProjectRepository extends BaseRepository<IProjectDocument> {
  constructor() {
    super(Project);
  }

  findActive(userId: string): Promise<IProjectDocument[]> {
    return this.model.find({ userId, status: 'active' }).sort({ createdAt: -1 }).exec();
  }
}

export default new ProjectRepository();
