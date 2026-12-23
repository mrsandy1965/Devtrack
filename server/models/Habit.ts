import mongoose, { Schema, Document } from 'mongoose';
import { IHabit, HABIT_TYPES, HABIT_RECURRENCE } from '../../shared/types';

export interface IHabitDocument extends Omit<IHabit, '_id'>, Document {}

const habitSchema = new Schema<IHabitDocument>(
  {
    title:        { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    userId:       { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type:         { type: String, enum: HABIT_TYPES, default: 'other' },
    recurrence:   { type: String, enum: HABIT_RECURRENCE, default: 'daily' },
    githubLinked: { type: Boolean, default: false },
    isActive:     { type: Boolean, default: true },
    // Derived from the habit's logs by HabitService.refreshStats.
    currentStreak:    { type: Number, default: 0 },
    longestStreak:    { type: Number, default: 0 },
    totalCompletions: { type: Number, default: 0 },
  },
  { timestamps: true }
);

habitSchema.index({ userId: 1, isActive: 1 });

export default mongoose.model<IHabitDocument>('Habit', habitSchema);
