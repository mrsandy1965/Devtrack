import { Model, Document, QueryFilter, UpdateQuery } from 'mongoose';

/**
 * BaseRepository – Abstract base class for all repositories.
 * The *Owned methods are the only ones services should use for ids that come from
 * a request: they match on userId too, so another user's record reads as missing.
 */
export default abstract class BaseRepository<T extends Document> {
  protected model: Model<T>;

  constructor(model: Model<T>) {
    this.model = model;
  }

  async findById(id: string): Promise<T | null> {
    return this.model.findById(id).exec();
  }

  async findOwned(id: string, userId: string): Promise<T | null> {
    return this.model.findOne({ _id: id, userId } as QueryFilter<T>).exec();
  }

  async findByUser(userId: string, filter: QueryFilter<T> = {}): Promise<T[]> {
    return this.model.find({ userId, ...filter }).sort({ createdAt: -1 }).exec();
  }

  async create(data: Record<string, any>): Promise<T> {
    return this.model.create(data as any) as unknown as Promise<T>;
  }

  async update(id: string, data: UpdateQuery<T>): Promise<T | null> {
    return this.model.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }).exec();
  }

  async updateOwned(id: string, userId: string, data: UpdateQuery<T>): Promise<T | null> {
    return this.model
      .findOneAndUpdate({ _id: id, userId } as QueryFilter<T>, data, { returnDocument: 'after', runValidators: true })
      .exec();
  }

  async deleteOwned(id: string, userId: string): Promise<T | null> {
    return this.model.findOneAndDelete({ _id: id, userId } as QueryFilter<T>).exec();
  }

  async deleteMany(filter: QueryFilter<T>): Promise<void> {
    await this.model.deleteMany(filter).exec();
  }

  async count(filter: QueryFilter<T> = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }
}
