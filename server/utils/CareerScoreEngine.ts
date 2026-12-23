import HabitLogRepository from '../repositories/HabitLogRepository';
import InternshipRepository from '../repositories/InternshipRepository';
import FocusSessionRepository from '../repositories/FocusSessionRepository';
import HabitRepository from '../repositories/HabitRepository';
import UserRepository from '../repositories/UserRepository';
import { IUserDocument } from '../models/User';
import { addDays, dayIn } from './days';

const POINTS: Record<string, number> = { Applied: 5, OA: 10, Interview: 20, Offer: 50 };

/** Each strategy scores 0–100; the career score is their weighted sum. */
abstract class ScoringStrategy {
  constructor(readonly name: string, readonly weight: number) {}
  abstract calculate(user: IUserDocument): Promise<number>;
}

class CodingConsistencyStrategy extends ScoringStrategy {
  constructor() { super('CodingConsistency', 0.4); }

  async calculate(user: IUserDocument) {
    const active = await HabitLogRepository.activeDaysSince(String(user._id), addDays(dayIn(user.timezone), -29));
    return (active / 30) * 100;
  }
}

class ApplicationActivityStrategy extends ScoringStrategy {
  constructor() { super('ApplicationActivity', 0.3); }

  async calculate(user: IUserDocument) {
    const apps = await InternshipRepository.findByUser(String(user._id));
    return apps.reduce((sum, a) => sum + (POINTS[a.status] || 0), 0);
  }
}

class FocusTimeStrategy extends ScoringStrategy {
  constructor() { super('FocusTime', 0.2); }

  async calculate(user: IUserDocument) {
    const { totalMinutes } = await FocusSessionRepository.getTotalFocusTime(String(user._id), 7);
    return (totalMinutes / 300) * 100;
  }
}

class StreakBonusStrategy extends ScoringStrategy {
  constructor() { super('StreakBonus', 0.1); }

  async calculate(user: IUserDocument) {
    const habits = await HabitRepository.findActiveByUser(String(user._id));
    return (Math.max(0, ...habits.map((h) => h.currentStreak)) / 30) * 100;
  }
}

class CareerScoreEngine {
  private strategies: ScoringStrategy[] = [
    new CodingConsistencyStrategy(),
    new ApplicationActivityStrategy(),
    new FocusTimeStrategy(),
    new StreakBonusStrategy(),
  ];

  async calculate(user: IUserDocument) {
    const breakdown: Record<string, { score: number; weight: number; contribution: number }> = {};
    let total = 0;
    for (const s of this.strategies) {
      const score = Math.min(100, Math.round(await s.calculate(user)));
      const contribution = score * s.weight;
      total += contribution;
      breakdown[s.name] = { score, weight: s.weight, contribution };
    }
    return { total: Math.min(100, Math.round(total)), breakdown };
  }

  async refresh(user: IUserDocument): Promise<number> {
    const { total } = await this.calculate(user);
    await UserRepository.update(String(user._id), { $set: { careerScore: total } });
    return total;
  }
}

export default new CareerScoreEngine();
