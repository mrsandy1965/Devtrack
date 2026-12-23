import axios from 'axios';
import AppError from './AppError';
import { dayIn } from './days';

/**
 * GitHubAdapter – Adapter Pattern wrapping the GitHub REST API.
 * Without the user's own token it uses GITHUB_TOKEN, since GitHub allows only
 * 60 unauthenticated requests an hour for the whole server.
 */
class GitHubAdapter {
  private async get(path: string, token?: string | null, params?: Record<string, unknown>): Promise<any> {
    const auth = token || process.env.GITHUB_TOKEN;
    try {
      const res = await axios.get(`https://api.github.com${path}`, {
        params,
        timeout: 15_000,
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(auth && { Authorization: `Bearer ${auth}` }),
        },
      });
      return res.data;
    } catch (err: any) {
      const status = err.response?.status;
      if (status === 401) throw new AppError('GitHub did not accept that token', 400);
      if (status === 404) throw new AppError('GitHub has no user with that name', 404);
      if (status === 403 || status === 429) throw new AppError('GitHub is limiting requests. Try again in an hour, or add a token.', 503);
      if (status === 409) return []; // an empty repository
      throw new AppError('GitHub could not be reached. Please try again.', 502);
    }
  }

  getUser(username: string, token?: string): Promise<{ login: string; avatar_url: string }> {
    return this.get(`/users/${encodeURIComponent(username)}`, token);
  }

  async getTokenOwner(token: string): Promise<string> {
    return (await this.get('/user', token)).login.toLowerCase();
  }

  /** Commits per day, in the user's time zone, across their 10 most recently pushed repos. */
  async getDailyCommits(username: string, token: string | null, days: number, timezone: string) {
    const since = new Date(Date.now() - days * 86_400_000).toISOString();
    const user = encodeURIComponent(username);
    // With their own token, /user/repos includes their private repositories.
    const repos: any[] = token
      ? await this.get('/user/repos', token, { sort: 'pushed', per_page: 10, affiliation: 'owner' })
      : await this.get(`/users/${user}/repos`, null, { sort: 'pushed', per_page: 10, type: 'owner' });

    const lists: any[][] = await Promise.all(
      repos.map((r) =>
        this.get(`/repos/${user}/${encodeURIComponent(r.name)}/commits`, token, { author: username, since, per_page: 100 })
      )
    );
    const commits = lists.flat();
    const dailyCounts: Record<string, number> = {};
    for (const c of commits) {
      const day = dayIn(timezone, new Date(c.commit.author.date));
      dailyCounts[day] = (dailyCounts[day] || 0) + 1;
    }
    return { totalCommits: commits.length, dailyCounts };
  }
}

export default new GitHubAdapter();
