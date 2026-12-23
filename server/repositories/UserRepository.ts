import { QueryFilter } from 'mongoose';
import BaseRepository from './BaseRepository';
import User, { IUserDocument } from '../models/User';

class UserRepository extends BaseRepository<IUserDocument> {
  constructor() {
    super(User);
  }

  findByEmail(email: string): Promise<IUserDocument | null> {
    return this.model.findOne({ email: email.toLowerCase() }).select('+password').exec();
  }

  findWithPassword(id: string): Promise<IUserDocument | null> {
    return this.model.findById(id).select('+password').exec();
  }

  findWithGithubToken(id: string): Promise<IUserDocument | null> {
    return this.model.findById(id).select('+githubToken').exec();
  }

  findByResetToken(hash: string): Promise<IUserDocument | null> {
    return this.model.findOne({ resetTokenHash: hash, resetTokenExpires: { $gt: new Date() } }).exec();
  }

  verifyEmail(hash: string): Promise<IUserDocument | null> {
    return this.model.findOneAndUpdate(
      { verifyTokenHash: hash },
      { $set: { emailVerified: true }, $unset: { verifyTokenHash: 1 } },
      { returnDocument: 'after' }
    ).exec();
  }

  findPublic(slug: string): Promise<IUserDocument | null> {
    return this.model.findOne({ publicSlug: slug, publicProfile: true }).exec();
  }

  find(filter: QueryFilter<IUserDocument>): Promise<IUserDocument[]> {
    return this.model.find(filter).exec();
  }

  /** Applies a billing change only if no newer webhook got there first. */
  async applyBilling(match: QueryFilter<IUserDocument>, at: Date, billing: Record<string, unknown>): Promise<boolean> {
    const $set = Object.fromEntries(Object.entries({ ...billing, lastEventAt: at }).map(([k, v]) => [`billing.${k}`, v]));
    const res = await this.model.updateOne(
      { ...match, $or: [{ 'billing.lastEventAt': { $exists: false } }, { 'billing.lastEventAt': { $lte: at } }] },
      { $set }
    ).exec();
    return res.matchedCount > 0;
  }

  /** Atomic claim, so two server instances never run the same user's daily job twice. */
  async claimDailyRun(id: string, day: string): Promise<boolean> {
    const res = await this.model.updateOne({ _id: id, lastDailyRun: { $ne: day } }, { $set: { lastDailyRun: day } }).exec();
    return res.modifiedCount > 0;
  }

  async delete(id: string): Promise<void> {
    await this.model.deleteOne({ _id: id }).exec();
  }
}

export default new UserRepository();
