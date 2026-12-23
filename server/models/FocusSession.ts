import mongoose, { Schema, Document } from 'mongoose';
import { IFocusSession } from '../../shared/types';

export interface IFocusSessionDocument extends Omit<IFocusSession, '_id'>, Document {}

const focusSessionSchema = new Schema<IFocusSessionDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    habitId: {
      type: Schema.Types.ObjectId,
      ref: 'Habit',
      default: null,
    },
    duration: {
      type: Number, // in minutes
      required: [true, 'Duration is required'],
      default: 25,
    },
    // What counts towards stats: time really spent, capped at the plan.
    actualMinutes: {
      type: Number,
      default: 0,
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    endTime: {
      type: Date,
      default: null,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },
    sessionDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

focusSessionSchema.index({ userId: 1, sessionDate: -1 });

export default mongoose.model<IFocusSessionDocument>('FocusSession', focusSessionSchema);
