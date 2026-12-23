import AuthService from '../services/AuthService';
import AppError from '../utils/AppError';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';
import { isTimezone } from '../utils/days';
import { publicUser } from '../utils/publicUser';

const email: Schema[string] = { type: 'email', required: true };
const token: Schema[string] = { type: 'string', required: true, max: 200 };
const newPassword: Schema[string] = { type: 'password', required: true, min: 8, max: 128 };

/** bcrypt reads only the first 72 bytes, so anything longer would be silently cut. */
const checkBytes = (password: string) => {
  if (Buffer.byteLength(password) > 72) throw new AppError('password is too long', 400);
};

class AuthController {
  register = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, {
      name: { type: 'string', required: true, max: 80 },
      email,
      password: newPassword,
      timezone: { type: 'string', max: 60 },
    });
    checkBytes(data.password);
    if (!data.timezone || !isTimezone(data.timezone)) data.timezone = 'UTC';
    res.status(201).json({ success: true, ...(await AuthService.register(data as any)) });
  });

  login = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { email, password: { type: 'password', required: true, max: 128 } });
    res.json({ success: true, ...(await AuthService.login(data.email, data.password)) });
  });

  getMe = asyncHandler(async (req, res) => {
    res.json({ success: true, user: publicUser(req.user) });
  });

  forgotPassword = asyncHandler(async (req, res) => {
    await AuthService.forgotPassword(Validator.pick(req.body, { email }).email);
    res.json({ success: true, message: 'If that address has an account, a reset link is on its way.' });
  });

  resetPassword = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { token, password: newPassword });
    checkBytes(data.password);
    res.json({ success: true, ...(await AuthService.resetPassword(data.token, data.password)) });
  });

  changePassword = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { current: { type: 'password', required: true, max: 128 }, password: newPassword });
    checkBytes(data.password);
    res.json({ success: true, ...(await AuthService.changePassword(req.userId, data.current, data.password)) });
  });

  verifyEmail = asyncHandler(async (req, res) => {
    await AuthService.verifyEmail(Validator.pick(req.body, { token }).token);
    res.json({ success: true });
  });

  resendVerification = asyncHandler(async (req, res) => {
    await AuthService.sendVerification(req.user);
    res.json({ success: true });
  });
}

export default new AuthController();
