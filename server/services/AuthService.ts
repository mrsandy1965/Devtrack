import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import UserRepository from '../repositories/UserRepository';
import AppError from '../utils/AppError';
import { IUserDocument } from '../models/User';
import { clientUrl } from '../config/env';
import { hashToken, newToken } from '../utils/crypto';
import { sendMail } from '../utils/mailer';
import { publicUser } from '../utils/publicUser';

const RESET_MINUTES = 60;
// Compared against when the email is unknown, so both cases take equally long.
const DUMMY_HASH = bcrypt.hashSync('no such user', 10);

class AuthService {
  private session(user: IUserDocument) {
    const token = jwt.sign({ id: user._id, v: user.tokenVersion }, process.env.JWT_SECRET as string, {
      algorithm: 'HS256',
      expiresIn: (process.env.JWT_EXPIRE || '7d') as jwt.SignOptions['expiresIn'],
    });
    return { token, user: publicUser(user) };
  }

  async register(data: { name: string; email: string; password: string; timezone?: string }) {
    if (await UserRepository.findByEmail(data.email)) {
      throw new AppError('An account with this email already exists', 409);
    }
    const user = await UserRepository.create(data);
    await this.sendVerification(user);
    return this.session(user);
  }

  async login(email: string, password: string) {
    const user = await UserRepository.findByEmail(email);
    const ok = user ? await user.matchPassword(password) : await bcrypt.compare(password, DUMMY_HASH);
    if (!user || !ok) throw new AppError('Invalid email or password', 401);
    return this.session(user);
  }

  async sendVerification(user: IUserDocument): Promise<void> {
    if (user.emailVerified) return;
    const token = newToken();
    await UserRepository.update(String(user._id), { $set: { verifyTokenHash: hashToken(token) } });
    // Not awaited: signing up shouldn't wait on the mail provider.
    void sendMail({
      to: user.email,
      subject: 'Confirm your email for DevTrack',
      lines: [`Hi ${user.name},`, 'Confirm this address so DevTrack can email you follow-up reminders.'],
      action: { label: 'Confirm email', url: `${clientUrl()}/verify-email?token=${token}` },
    });
  }

  async verifyEmail(token: string): Promise<void> {
    if (!(await UserRepository.verifyEmail(hashToken(token)))) {
      throw new AppError('This link has already been used or is not valid', 400);
    }
  }

  /** Says nothing about whether the account exists. */
  async forgotPassword(email: string): Promise<void> {
    const user = await UserRepository.findByEmail(email);
    if (!user) return;
    const token = newToken();
    await UserRepository.update(String(user._id), {
      $set: { resetTokenHash: hashToken(token), resetTokenExpires: new Date(Date.now() + RESET_MINUTES * 60_000) },
    });
    void sendMail({
      to: user.email,
      subject: 'Reset your DevTrack password',
      lines: [
        `Hi ${user.name},`,
        `Use this link within ${RESET_MINUTES} minutes to choose a new password.`,
        "If you didn't ask for this, you can ignore this email.",
      ],
      action: { label: 'Choose a new password', url: `${clientUrl()}/reset-password?token=${token}` },
    });
  }

  async resetPassword(token: string, password: string) {
    const user = await UserRepository.findByResetToken(hashToken(token));
    if (!user) throw new AppError('This link has expired. Ask for a new one.', 400);
    user.emailVerified = true; // the link reached their inbox
    return this.setPassword(user, password);
  }

  async changePassword(userId: string, current: string, password: string) {
    const user = await UserRepository.findWithPassword(userId);
    if (!user || !(await user.matchPassword(current))) throw new AppError('Your current password is not right', 400);
    return this.setPassword(user, password);
  }

  /** Signs out every other session, and returns a fresh one for this browser. */
  private async setPassword(user: IUserDocument, password: string) {
    user.password = password;
    user.tokenVersion += 1;
    user.set({ resetTokenHash: undefined, resetTokenExpires: undefined });
    await user.save();
    return this.session(user);
  }
}

export default new AuthService();
