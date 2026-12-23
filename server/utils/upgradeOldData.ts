import HabitLog from '../models/HabitLog';
import FocusSession from '../models/FocusSession';
import User from '../models/User';
import Project from '../models/Project';
import Task from '../models/Task';
import Cycle from '../models/Cycle';
import Comment from '../models/Comment';
import { encrypt } from './crypto';
import { dayIn } from './days';

const PLAIN_TOKEN = /_|^[0-9a-f]{40}$/; // sealed tokens are base64, which has no underscore

/**
 * Brings records from before the 2026 rewrite up to the current shape. Safe to run
 * on every start: it only touches old records and deletes nothing.
 */
export const upgradeOldData = async (): Promise<void> => {
  // Owners used to have three different names, and cycles had none.
  const noOwner = { userId: { $exists: false } };
  await Project.collection.updateMany({ ...noOwner, ownerId: { $exists: true } }, { $rename: { ownerId: 'userId' } });
  await Task.collection.updateMany({ ...noOwner, creatorId: { $exists: true } }, { $rename: { creatorId: 'userId' } });
  await Comment.collection.updateMany({ ...noOwner, authorId: { $exists: true } }, { $rename: { authorId: 'userId' } });
  await Project.collection.updateMany({ status: { $exists: false } }, { $set: { status: 'active' } });
  for (const cycle of await Cycle.collection.find(noOwner).toArray()) {
    const project = await Project.collection.findOne({ _id: cycle.projectId });
    if (project) await Cycle.collection.updateOne({ _id: cycle._id }, { $set: { userId: project.userId } });
  }

  await HabitLog.init(); // the unique index has to exist first, so repeat logs are refused below

  // Raw collections, because the old fields are no longer in the schemas.
  const oldLogs = await HabitLog.collection.find({ day: { $exists: false }, duplicate: { $ne: true } }).toArray();
  if (oldLogs.length > 0) {
    const users = await User.find({ _id: { $in: oldLogs.map((l) => l.userId) } });
    const zones = new Map(users.map((u) => [String(u._id), u.timezone]));
    for (const log of oldLogs) {
      const day = dayIn(zones.get(String(log.userId)) || 'UTC', log.logDate || log.createdAt);
      try {
        await HabitLog.collection.updateOne({ _id: log._id }, { $set: { day, source: 'manual' } });
      } catch (err: any) {
        if (err.code !== 11000) throw err;
        await HabitLog.collection.updateOne({ _id: log._id }, { $set: { duplicate: true } });
      }
    }
    console.log(`Upgraded ${oldLogs.length} habit logs`);
  }

  const oldSessions = await FocusSession.collection.find({ actualMinutes: { $exists: false }, endTime: { $ne: null } }).toArray();
  for (const s of oldSessions) {
    const spent = Math.max(0, Math.round((s.endTime - s.startTime) / 60_000));
    await FocusSession.collection.updateOne({ _id: s._id }, { $set: { actualMinutes: Math.min(spent, s.duration) } });
  }

  const plain = await User.collection.find({ githubToken: { $regex: PLAIN_TOKEN } }).toArray();
  for (const u of plain) {
    await User.collection.updateOne({ _id: u._id }, { $set: { githubToken: encrypt(u.githubToken) } });
  }
};
