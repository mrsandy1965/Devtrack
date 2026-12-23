import BaseRepository from './BaseRepository';
import ActivityLog, { IActivityLogDocument } from '../models/ActivityLog';

class ActivityRepository extends BaseRepository<IActivityLogDocument> {
  constructor() {
    super(ActivityLog);
  }

  findByEntity(entityId: string, limit: number = 50): Promise<IActivityLogDocument[]> {
    return this.model.find({ entityId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('userId', 'name avatarUrl')
      .exec();
  }

  log(userId: string, entityType: 'Project' | 'Task' | 'Cycle', entityId: unknown, action: string, message: string) {
    return this.create({ userId, entityType, entityId, action, metadata: { message } });
  }
}

export default new ActivityRepository();
