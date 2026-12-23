import mongoose from 'mongoose';

/** Mongoose keeps the single connection; this only opens it, and stops the server if it can't. */
class Database {
  async connect(uri: string = process.env.MONGO_URI as string): Promise<void> {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15_000 });
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
    } catch (error: any) {
      console.error(`MongoDB connection error: ${error.message}`);
      process.exit(1);
    }
  }
}

export default new Database();
