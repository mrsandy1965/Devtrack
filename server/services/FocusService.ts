import FocusSessionRepository from '../repositories/FocusSessionRepository';
import HabitRepository from '../repositories/HabitRepository';
import CareerScoreEngine from '../utils/CareerScoreEngine';
import AppError from '../utils/AppError';
import { IUserDocument } from '../models/User';

class FocusService {
  async startSession(userId: string, data: { duration?: number; habitId?: string; notes?: string }) {
    if (data.habitId && !(await HabitRepository.findOwned(data.habitId, userId))) throw new AppError('Habit not found', 404);
    return FocusSessionRepository.create({ ...data, userId });
  }

  async endSession(id: string, user: IUserDocument) {
    const userId = String(user._id);
    const session = await FocusSessionRepository.findOwned(id, userId);
    if (!session) throw new AppError('Session not found', 404);
    if (session.completed) return session;

    const endTime = new Date();
    const elapsed = Math.round((endTime.getTime() - new Date(session.startTime).getTime()) / 60_000);
    const updated = await FocusSessionRepository.updateOwned(id, userId, {
      $set: { endTime, completed: true, actualMinutes: Math.min(elapsed, session.duration) },
    });
    await CareerScoreEngine.refresh(user);
    return updated;
  }

  getHistory(userId: string) {
    return FocusSessionRepository.history(userId, 50);
  }

  async getStats(userId: string) {
    const [weekly, monthly] = await Promise.all([
      FocusSessionRepository.getTotalFocusTime(userId, 7),
      FocusSessionRepository.getTotalFocusTime(userId, 30),
    ]);
    return { weekly, monthly };
  }

  async deleteSession(id: string, userId: string): Promise<void> {
    if (!(await FocusSessionRepository.deleteOwned(id, userId))) throw new AppError('Session not found', 404);
  }
}

export default new FocusService();
