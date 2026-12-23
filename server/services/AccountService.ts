import { randomBytes } from 'crypto';
import UserRepository from '../repositories/UserRepository';
import HabitRepository from '../repositories/HabitRepository';
import HabitLogRepository from '../repositories/HabitLogRepository';
import InternshipRepository from '../repositories/InternshipRepository';
import FocusSessionRepository from '../repositories/FocusSessionRepository';
import ProjectRepository from '../repositories/ProjectRepository';
import TaskRepository from '../repositories/TaskRepository';
import CycleRepository from '../repositories/CycleRepository';
import CommentRepository from '../repositories/CommentRepository';
import ActivityRepository from '../repositories/ActivityRepository';
import HabitService from './HabitService';
import AppError from '../utils/AppError';
import { IUserDocument } from '../models/User';
import { billingEnabled, planOf } from '../config/plans';
import { publicUser } from '../utils/publicUser';

const OWNED = {
  projects: ProjectRepository,
  cycles: CycleRepository,
  tasks: TaskRepository,
  comments: CommentRepository,
  activity: ActivityRepository,
  habits: HabitRepository,
  habitLogs: HabitLogRepository,
  applications: InternshipRepository,
  focusSessions: FocusSessionRepository,
};

const slugify = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

class AccountService {
  async update(user: IUserDocument, data: Record<string, any>): Promise<IUserDocument | null> {
    // The random suffix keeps slugs unique without telling anyone which names are taken.
    if (data.publicProfile && !user.publicSlug) {
      data.publicSlug = `${slugify(user.name) || 'dev'}-${randomBytes(3).toString('hex')}`;
    }
    return UserRepository.update(String(user._id), { $set: data });
  }

  /** Everything DevTrack holds about the user. */
  async export(user: IUserDocument) {
    const userId = String(user._id);
    const entries = await Promise.all(
      Object.entries(OWNED).map(async ([name, repo]) => [name, await (repo as typeof TaskRepository).findByUser(userId)])
    );
    return { exportedAt: new Date().toISOString(), account: publicUser(user), ...Object.fromEntries(entries) };
  }

  async delete(user: IUserDocument, password: string): Promise<void> {
    const userId = String(user._id);
    const full = await UserRepository.findWithPassword(userId);
    if (!full || !(await full.matchPassword(password))) throw new AppError('Your password is not right', 400);
    // Deleting the account wouldn't stop the payments, so the subscription has to end first.
    if (billingEnabled() && planOf(user) === 'pro' && user.billing?.status === 'active' && !user.billing.cancelAtPeriodEnd) {
      throw new AppError('Cancel your Pro subscription first, so you are not charged again', 409);
    }
    for (const repo of Object.values(OWNED)) await (repo as typeof TaskRepository).deleteMany({ userId });
    await UserRepository.delete(userId);
  }

  /** Only what the owner chose to share: no email, companies, notes or project names. */
  async publicProfile(slug: string) {
    const user = await UserRepository.findPublic(slug);
    if (!user) throw new AppError('Profile not found', 404);
    const [habits, heatmap] = await Promise.all([HabitService.getUserHabits(user), HabitService.getHeatmapData(user)]);
    return {
      name: user.name,
      avatarUrl: user.avatarUrl,
      githubUsername: user.githubVerified ? user.githubUsername : null,
      careerScore: user.careerScore,
      memberSince: user.get('createdAt'),
      topStreak: Math.max(0, ...habits.map((h) => h.currentStreak)),
      longestStreak: Math.max(0, ...habits.map((h) => h.longestStreak)),
      activeDays: heatmap.length,
      commits: user.githubVerified ? heatmap.reduce((sum, d) => sum + d.commits, 0) : 0,
      heatmap: heatmap.map(({ _id, count }) => ({ _id, count })),
    };
  }
}

export default new AccountService();
