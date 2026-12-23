import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import app from './app';
import db from './config/db';
import validateEnv from './config/env';
import { startDailyJob } from './jobs/daily';
import { upgradeOldData } from './utils/upgradeOldData';

const start = async () => {
  validateEnv();
  await db.connect();
  await upgradeOldData();

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, () => console.log(`DevTrack API on port ${port} (${process.env.NODE_ENV || 'development'})`));
  const daily = startDailyJob();

  // Hosts send SIGTERM on every deploy: finish open requests before leaving.
  const stop = () => {
    clearInterval(daily);
    server.close(() => { mongoose.disconnect().finally(() => process.exit(0)); });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
};

start().catch((err) => {
  console.error('Could not start:', err.message);
  process.exit(1);
});
