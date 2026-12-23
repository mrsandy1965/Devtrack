import BaseRepository from './BaseRepository';
import Cycle, { ICycleDocument } from '../models/Cycle';

class CycleRepository extends BaseRepository<ICycleDocument> {
  constructor() {
    super(Cycle);
  }

  findByProject(projectId: string, userId: string): Promise<ICycleDocument[]> {
    return this.model.find({ projectId, userId }).sort({ startDate: 1 }).exec();
  }
}

export default new CycleRepository();
