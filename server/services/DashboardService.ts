import CareerScoreEngine from '../utils/CareerScoreEngine';
import HabitLogRepository from '../repositories/HabitLogRepository';
import FocusSessionRepository from '../repositories/FocusSessionRepository';
import HabitService from './HabitService';
import InternshipService from './InternshipService';
import { IUserDocument } from '../models/User';

class DashboardService {
  async getDashboardData(user: IUserDocument) {
    const userId = String(user._id);
    const [habits, internships, focus, score, recentActivity, heatmap, followUps] = await Promise.all([
      HabitService.getUserHabits(user),
      InternshipService.getStats(userId),
      FocusSessionRepository.getTotalFocusTime(userId, 7),
      CareerScoreEngine.calculate(user),
      HabitLogRepository.recentByUser(userId, 10),
      HabitService.getHeatmapData(user),
      InternshipService.getDue(user),
    ]);

    return {
      careerScore: score.total,
      scoreBreakdown: score.breakdown,
      habits: { total: habits.length, topStreak: Math.max(0, ...habits.map((h) => h.currentStreak)) },
      internships,
      focus,
      recentActivity,
      heatmap,
      followUps,
    };
  }
}

export default new DashboardService();
