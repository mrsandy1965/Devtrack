import mongoose from 'mongoose';
import BaseRepository from './BaseRepository';
import FocusSession, { IFocusSessionDocument } from '../models/FocusSession';

class FocusSessionRepository extends BaseRepository<IFocusSessionDocument> {
  constructor() {
    super(FocusSession);
  }

  history(userId: string, limit: number): Promise<IFocusSessionDocument[]> {
    return this.model.find({ userId }).sort({ sessionDate: -1 }).limit(limit).populate('habitId', 'title').exec();
  }

  async getTotalFocusTime(userId: string, days: number = 7): Promise<{ totalMinutes: number; sessionCount: number }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const oid = new mongoose.Types.ObjectId(String(userId));

    const result = await this.model.aggregate([
      {
        $match: {
          userId: oid,
          sessionDate: { $gte: startDate },
          completed: true,
        },
      },
      {
        $group: {
          _id: null,
          totalMinutes: { $sum: '$actualMinutes' },
          sessionCount: { $sum: 1 },
        },
      },
    ]);

    return result[0] || { totalMinutes: 0, sessionCount: 0 };
  }
}

export default new FocusSessionRepository();
