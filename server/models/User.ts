import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { IUser } from '../../shared/types';

export interface IUserDocument extends Omit<IUser, '_id'>, Document {
  password?: string;
  githubToken?: string;
  tokenVersion: number;
  resetTokenHash?: string;
  resetTokenExpires?: Date;
  verifyTokenHash?: string;
  lastDailyRun?: string;
  matchPassword: (enteredPassword: string) => Promise<boolean>;
}

const userSchema = new Schema<IUserDocument>(
  {
    name:     { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email:    { type: String, required: [true, 'Email is required'], unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: [true, 'Password is required'], select: false },
    emailVerified: { type: Boolean, default: false },
    timezone: { type: String, default: 'UTC' },
    careerScore: { type: Number, default: 0, min: 0, max: 100 },
    avatarUrl:   { type: String, default: null },

    githubUsername: { type: String, default: null, trim: true },
    githubVerified: { type: Boolean, default: false },
    githubToken:    { type: String, default: null, select: false }, // encrypted, see utils/crypto

    emailReminders: { type: Boolean, default: true },
    publicProfile:  { type: Boolean, default: false },
    publicSlug:     { type: String },

    billing: {
      customerId: String,
      subscriptionId: String,
      status: String,
      proUntil: Date,
      cancelAtPeriodEnd: Boolean,
      lastEventAt: Date,
    },

    // Bumped on password change so tokens issued earlier stop working.
    tokenVersion:      { type: Number, default: 0 },
    resetTokenHash:    { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    verifyTokenHash:   { type: String, select: false },
    lastDailyRun:      { type: String },
  },
  { timestamps: true }
);

userSchema.index({ publicSlug: 1 }, { unique: true, partialFilterExpression: { publicSlug: { $type: 'string' } } });
userSchema.index({ 'billing.subscriptionId': 1 });
userSchema.index({ 'billing.proUntil': 1 });

userSchema.pre('save', async function () {
  if (this.isModified('password') && this.password) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (enteredPassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.model<IUserDocument>('User', userSchema);
