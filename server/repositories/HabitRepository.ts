import BaseRepository from './BaseRepository';
import Habit, { IHabitDocument } from '../models/Habit';

class HabitRepository extends BaseRepository<IHabitDocument> {
  constructor() {
    super(Habit);
  }

  findActiveByUser(userId: string): Promise<IHabitDocument[]> {
    return this.model.find({ userId, isActive: true }).sort({ createdAt: -1 }).exec();
  }
}

export default new HabitRepository();
