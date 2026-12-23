import AccountService from '../services/AccountService';
import AppError from '../utils/AppError';
import asyncHandler from '../utils/asyncHandler';
import Validator from '../utils/Validator';
import { isTimezone } from '../utils/days';
import { publicUser } from '../utils/publicUser';

class AccountController {
  update = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, {
      name: { type: 'string', max: 80 },
      timezone: { type: 'string', max: 60 },
      emailReminders: { type: 'boolean' },
      publicProfile: { type: 'boolean' },
    });
    if (data.name === '') delete data.name;
    if (data.timezone !== undefined && !isTimezone(data.timezone)) throw new AppError('timezone is not valid', 400);
    const user = await AccountService.update(req.user, data);
    res.json({ success: true, user: publicUser(user!) });
  });

  export = asyncHandler(async (req, res) => {
    res.attachment('devtrack-export.json').json(await AccountService.export(req.user));
  });

  delete = asyncHandler(async (req, res) => {
    const { password } = Validator.pick(req.body, { password: { type: 'password', required: true, max: 128 } });
    await AccountService.delete(req.user, password);
    res.json({ success: true });
  });

  publicProfile = asyncHandler(async (req, res) => {
    res.json({ success: true, profile: await AccountService.publicProfile(req.params.slug) });
  });
}

export default new AccountController();
