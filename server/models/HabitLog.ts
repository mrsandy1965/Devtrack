import mongoose, { Schema, Document } from 'mongoose';
import { IHabitLog } from '../../shared/types';

export interface IHabitLogDocument extends Omit<IHabitLog, '_id'>, Document {}

const habitLogSchema = new Schema<IHabitLogDocument>(
  {
    habitId:     { type: Schema.Types.ObjectId, ref: 'Habit', required: true },
    userId:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
    day:         { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    source:      { type: String, enum: ['manual', 'github'], default: 'manual' },
    commitCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// One log per habit per day: logging twice can't inflate streaks or the career score.
habitLogSchema.index({ habitId: 1, day: 1 }, { unique: true, partialFilterExpression: { day: { $type: 'string' } } });
habitLogSchema.index({ userId: 1, day: 1 });

export default mongoose.model<IHabitLogDocument>('HabitLog', habitLogSchema);
