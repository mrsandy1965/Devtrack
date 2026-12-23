import GitHubService from '../services/GitHubService';
import AppError from '../utils/AppError';
import asyncHandler from '../utils/asyncHandler';
import Validator from '../utils/Validator';
import { publicUser } from '../utils/publicUser';

class GitHubController {
  connect = asyncHandler(async (req, res) => {
    const { githubUsername, token } = Validator.pick(req.body, {
      githubUsername: { type: 'string', required: true, max: 39 },
      token: { type: 'string', max: 255 },
    });
    if (!/^[a-z\d](-?[a-z\d])*$/i.test(githubUsername)) throw new AppError('That is not a GitHub username', 400);
    const user = await GitHubService.connect(req.userId, githubUsername, token || undefined);
    res.json({ success: true, user: publicUser(user!) });
  });

  disconnect = asyncHandler(async (req, res) => {
    const user = await GitHubService.disconnect(req.userId);
    res.json({ success: true, user: publicUser(user!) });
  });

  sync = asyncHandler(async (req, res) => {
    res.json({ success: true, ...(await GitHubService.sync(req.user)) });
  });
}

export default new GitHubController();
