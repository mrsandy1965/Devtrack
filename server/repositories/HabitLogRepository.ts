import mongoose from 'mongoose';
import BaseRepository from './BaseRepository';
import HabitLog, { IHabitLogDocument } from '../models/HabitLog';

class HabitLogRepository extends BaseRepository<IHabitLogDocument> {
  constructor() {
    super(HabitLog);
  }

  /** Creates the day's log, or returns created: false when it's already there. */
  async logDay(data: { habitId: string; userId: string; day: string; source: string; commitCount: number }): Promise<{ created: boolean }> {
    const { habitId, userId, day, source, commitCount } = data;
    const res = await this.model.updateOne(
      { habitId, day },
      // A GitHub sync refreshes the day's commit count; a manual log never resets it.
      source === 'github'
        ? { $set: { commitCount }, $setOnInsert: { userId, source } }
        : { $setOnInsert: { userId, source, commitCount } },
      { upsert: true }
    ).exec();
    return { created: res.upsertedCount > 0 };
  }

  async daysForHabit(habitId: string): Promise<string[]> {
    // Repeat logs from the old version have no day.
    const logs = await this.model.find({ habitId, day: { $exists: true } }).select('day').sort({ day: 1 }).lean().exec();
    return logs.map((l) => l.day);
  }

  findByHabitSince(habitId: string, userId: string, day: string): Promise<IHabitLogDocument[]> {
    return this.model.find({ habitId, userId, day: { $gte: day } }).sort({ day: 1 }).exec();
  }

  recentByUser(userId: string, limit: number): Promise<IHabitLogDocument[]> {
    return this.model.find({ userId }).sort({ day: -1 }).limit(limit).populate('habitId', 'title type').exec();
  }

  /** Distinct active days, so three habits on one day still count as one day. */
  async activeDaysSince(userId: string, day: string): Promise<number> {
    return (await this.getHeatmapData(userId, day)).length;
  }

  getHeatmapData(userId: string, sinceDay: string): Promise<{ _id: string; count: number; commits: number }[]> {
    return this.model.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(String(userId)), day: { $gte: sinceDay } } },
      { $group: { _id: '$day', count: { $sum: 1 }, commits: { $sum: '$commitCount' } } },
      { $sort: { _id: 1 } },
    ]).exec();
  }
}

export default new HabitLogRepository();
