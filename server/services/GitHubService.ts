import GitHubAdapter from '../utils/GitHubAdapter';
import HabitLogRepository from '../repositories/HabitLogRepository';
import HabitRepository from '../repositories/HabitRepository';
import UserRepository from '../repositories/UserRepository';
import CareerScoreEngine from '../utils/CareerScoreEngine';
import HabitService from './HabitService';
import AppError from '../utils/AppError';
import { IUserDocument } from '../models/User';
import { decrypt, encrypt } from '../utils/crypto';

class GitHubService {
  async connect(userId: string, username: string, token?: string): Promise<IUserDocument | null> {
    const profile = await GitHubAdapter.getUser(username, token);
    // Only a token proves the account is theirs. A bare username could be anyone's.
    const githubVerified = Boolean(token) && (await GitHubAdapter.getTokenOwner(token as string)) === profile.login.toLowerCase();
    if (token && !githubVerified) throw new AppError(`That token doesn't belong to ${profile.login}`, 400);

    return UserRepository.update(userId, {
      $set: {
        githubUsername: profile.login,
        githubVerified,
        githubToken: token ? encrypt(token) : null,
        avatarUrl: profile.avatar_url,
      },
    });
  }

  async disconnect(userId: string): Promise<IUserDocument | null> {
    return UserRepository.update(userId, {
      $set: { githubUsername: null, githubVerified: false, githubToken: null, avatarUrl: null },
    });
  }

  async sync(user: IUserDocument) {
    if (!user.githubUsername) throw new AppError('Connect GitHub first', 400);
    const userId = String(user._id);
    const token = decrypt((await UserRepository.findWithGithubToken(userId))?.githubToken);

    const { totalCommits, dailyCounts } = await GitHubAdapter.getDailyCommits(user.githubUsername, token, 30, user.timezone);

    // Commits go to the habit linked to GitHub, never onto an unrelated one.
    const habits = await HabitRepository.findActiveByUser(userId);
    const habit =
      habits.find((h) => h.githubLinked) ||
      (await HabitRepository.create({ userId, title: 'GitHub commits', type: 'project', githubLinked: true }));

    let saved = 0;
    for (const [day, commitCount] of Object.entries(dailyCounts)) {
      const { created } = await HabitLogRepository.logDay({ habitId: String(habit._id), userId, day, commitCount, source: 'github' });
      if (created) saved++;
    }
    await HabitService.refreshStats(habit, user.timezone);
    await CareerScoreEngine.refresh(user);
    return { totalCommits, daysWithCommits: Object.keys(dailyCounts).length, saved };
  }
}

export default new GitHubService();
