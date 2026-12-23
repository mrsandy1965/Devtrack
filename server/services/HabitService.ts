import HabitRepository from '../repositories/HabitRepository';
import HabitLogRepository from '../repositories/HabitLogRepository';
import CareerScoreEngine from '../utils/CareerScoreEngine';
import AppError from '../utils/AppError';
import { IHabitDocument } from '../models/Habit';
import { IUserDocument } from '../models/User';
import { requireRoom } from '../config/plans';
import { addDays, dayIn, streaks } from '../utils/days';

class HabitService {
  async createHabit(user: IUserDocument, data: Record<string, any>): Promise<IHabitDocument> {
    const userId = String(user._id);
    requireRoom(user, 'habits', await HabitRepository.count({ userId, isActive: true }));
    return HabitRepository.create({ ...data, userId });
  }

  /** Streaks are recomputed on read, because a missed day changes them without any write. */
  async getUserHabits(user: IUserDocument): Promise<any[]> {
    const habits = await HabitRepository.findActiveByUser(String(user._id));
    const today = dayIn(user.timezone);
    return Promise.all(
      habits.map(async (h) => {
        const days = await HabitLogRepository.daysForHabit(String(h._id));
        const { current, longest } = streaks(days, h.recurrence, today);
        return { ...h.toObject(), currentStreak: current, longestStreak: longest, loggedToday: days.includes(today) };
      })
    );
  }

  async updateHabit(id: string, userId: string, data: Record<string, any>): Promise<IHabitDocument> {
    const habit = await HabitRepository.updateOwned(id, userId, { $set: data });
    if (!habit) throw new AppError('Habit not found', 404);
    return habit;
  }

  async logActivity(id: string, user: IUserDocument): Promise<{ created: boolean; streak: number }> {
    const userId = String(user._id);
    const habit = await HabitRepository.findOwned(id, userId);
    if (!habit) throw new AppError('Habit not found', 404);

    const { created } = await HabitLogRepository.logDay({
      habitId: id, userId, day: dayIn(user.timezone), source: 'manual', commitCount: 0,
    });
    const streak = await this.refreshStats(habit, user.timezone);
    await CareerScoreEngine.refresh(user);
    return { created, streak };
  }

  async refreshStats(habit: IHabitDocument, timezone: string): Promise<number> {
    const days = await HabitLogRepository.daysForHabit(String(habit._id));
    const { current, longest } = streaks(days, habit.recurrence, dayIn(timezone));
    await HabitRepository.update(String(habit._id), {
      $set: { currentStreak: current, longestStreak: longest, totalCompletions: days.length },
    });
    return current;
  }

  async getHabitLogs(id: string, user: IUserDocument) {
    return HabitLogRepository.findByHabitSince(id, String(user._id), addDays(dayIn(user.timezone), -90));
  }

  getHeatmapData(user: IUserDocument) {
    return HabitLogRepository.getHeatmapData(String(user._id), addDays(dayIn(user.timezone), -90));
  }
}

export default new HabitService();
