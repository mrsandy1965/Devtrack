import mongoose, { Schema, Document } from 'mongoose';
import { IInternshipApplication, INTERNSHIP_STATUSES } from '../../shared/types';

export interface IInternshipApplicationDocument extends Omit<IInternshipApplication, '_id'>, Document {}

const internshipSchema = new Schema<IInternshipApplicationDocument>(
  {
    userId:      { type: Schema.Types.ObjectId, ref: 'User', required: true },
    companyName: { type: String, required: [true, 'Company name is required'], trim: true, maxlength: 120 },
    role:        { type: String, required: [true, 'Role is required'], trim: true, maxlength: 120 },
    status:      { type: String, enum: INTERNSHIP_STATUSES, default: 'Applied' },
    appliedDate: { type: Date, default: Date.now },
    jobLink:     { type: String, default: '', trim: true, maxlength: 2000 },
    source:      { type: String, default: '', trim: true, maxlength: 60 },
    location:    { type: String, default: '', trim: true, maxlength: 120 },
    salary:      { type: String, default: '', trim: true, maxlength: 60 },
    notes:       { type: String, default: '', trim: true, maxlength: 5000 },
    nextAction:   { type: String, default: '', trim: true, maxlength: 200 },
    nextActionAt: { type: String, default: null }, // YYYY-MM-DD
    statusHistory: [{ _id: false, status: String, changedAt: { type: Date, default: Date.now } }],
  },
  { timestamps: true }
);

internshipSchema.index({ userId: 1, status: 1 });
internshipSchema.index({ userId: 1, nextActionAt: 1 });

export default mongoose.model<IInternshipApplicationDocument>('InternshipApplication', internshipSchema);
