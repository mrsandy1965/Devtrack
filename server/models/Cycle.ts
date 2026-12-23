import mongoose, { Schema, Document } from 'mongoose';
import { ICycle } from '../../shared/types';

export interface ICycleDocument extends Omit<ICycle, '_id' | 'status'>, Document {}

const CycleSchema = new Schema<ICycleDocument>(
  {
    userId:     { type: Schema.Types.ObjectId, ref: 'User', required: true },
    projectId:  { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    name:       { type: String, required: true, maxlength: 100 },
    startDate:  { type: Date, required: true },
    endDate:    { type: Date, required: true },
    description: { type: String, default: '', maxlength: 500 },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

CycleSchema.index({ userId: 1, projectId: 1, startDate: 1 });

// Computed on read: a stored status goes stale as the dates pass. The end day is included.
CycleSchema.virtual('status').get(function () {
  const now = Date.now();
  if (now < new Date(this.startDate).getTime()) return 'upcoming';
  return now < new Date(this.endDate).getTime() + 86_400_000 ? 'active' : 'completed';
});

export default mongoose.model<ICycleDocument>('Cycle', CycleSchema);
