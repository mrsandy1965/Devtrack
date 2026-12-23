import mongoose from 'mongoose';
import BaseRepository from './BaseRepository';
import Task, { ITaskDocument } from '../models/Task';
import { ITask, TaskStatus } from '../../shared/types';

export type TaskFilters = Partial<Pick<ITask, 'status' | 'priority' | 'cycleId'>>;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

class TaskRepository extends BaseRepository<ITaskDocument> {
  constructor() {
    super(Task);
  }

  findByProject(projectId: string, userId: string, filters: TaskFilters = {}): Promise<ITaskDocument[]> {
    return this.model.find({ projectId, userId, ...filters }).sort({ orderIndex: 1, createdAt: 1 }).exec();
  }

  async nextOrderIndex(projectId: string, status: TaskStatus): Promise<number> {
    const last = await this.model.findOne({ projectId, status }).sort({ orderIndex: -1 }).select('orderIndex').lean().exec();
    return last ? last.orderIndex + 1 : 0;
  }

  async reorder(userId: string, updates: { id: string; orderIndex: number; status?: string }[]): Promise<void> {
    await this.model.bulkWrite(
      updates.map(({ id, orderIndex, status }) => ({
        updateOne: { filter: { _id: id, userId }, update: { $set: { orderIndex, ...(status && { status }) } } },
      })) as any
    );
  }

  async clearCycle(cycleId: string, userId: string): Promise<void> {
    await this.model.updateMany({ cycleId, userId }, { $set: { cycleId: null } }).exec();
  }

  search(userId: string, q: string): Promise<ITaskDocument[]> {
    const regex = new RegExp(escapeRegex(q), 'i');
    return this.model.find({ userId, $or: [{ title: regex }, { description: regex }] })
      .limit(20)
      .populate('projectId', 'name color icon')
      .exec();
  }

  /** Task counts by status for each project, in one query. */
  async statusCounts(userId: string, projectId?: string): Promise<Record<string, Record<string, number>>> {
    const id = (v: string) => new mongoose.Types.ObjectId(String(v));
    const rows = await this.model.aggregate([
      { $match: { userId: id(userId), ...(projectId && { projectId: id(projectId) }) } },
      { $group: { _id: { project: '$projectId', status: '$status' }, count: { $sum: 1 } } },
    ]);
    const out: Record<string, Record<string, number>> = {};
    for (const { _id, count } of rows) {
      const project = (out[String(_id.project)] ??= {});
      project[_id.status] = count;
    }
    return out;
  }
}

export default new TaskRepository();
