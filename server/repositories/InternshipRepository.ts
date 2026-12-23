import BaseRepository from './BaseRepository';
import InternshipApplication, { IInternshipApplicationDocument } from '../models/InternshipApplication';
import { InternshipStatus } from '../../shared/types';

class InternshipRepository extends BaseRepository<IInternshipApplicationDocument> {
  constructor() {
    super(InternshipApplication);
  }

  /** Follow-ups due on or before the day, leaving out applications that are closed. */
  findDue(userId: string, day: string): Promise<IInternshipApplicationDocument[]> {
    return this.model
      .find({ userId, nextActionAt: { $ne: null, $lte: day }, status: { $nin: ['Rejected', 'Offer'] } })
      .sort({ nextActionAt: 1 })
      .limit(50)
      .exec();
  }

  setStatus(id: string, userId: string, status: InternshipStatus): Promise<IInternshipApplicationDocument | null> {
    // Matching on "not already this status" keeps repeat clicks out of the history.
    return this.model.findOneAndUpdate(
      { _id: id, userId, status: { $ne: status } },
      { $set: { status }, $push: { statusHistory: { status, changedAt: new Date() } } },
      { returnDocument: 'after', runValidators: true }
    ).exec();
  }
}

export default new InternshipRepository();
