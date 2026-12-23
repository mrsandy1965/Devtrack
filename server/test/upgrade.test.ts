import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { call, signUp, start, stop } from './helpers';
import HabitLog from '../models/HabitLog';
import FocusSession from '../models/FocusSession';
import User from '../models/User';
import Project from '../models/Project';
import Task from '../models/Task';
import Cycle from '../models/Cycle';
import { decrypt } from '../utils/crypto';
import { upgradeOldData } from '../utils/upgradeOldData';

before(start);
after(stop);

test('records from the old version keep working', async () => {
  const { token, user } = await signUp();
  const habit = (await call('POST', '/habits', { title: 'DSA' }, token)).body.habit;
  const userId = new mongoose.Types.ObjectId(String(user._id));
  const habitId = new mongoose.Types.ObjectId(String(habit._id));
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000);

  // The old version stored a timestamp and let the same day be logged twice.
  await HabitLog.collection.insertMany([ago(0), ago(0), ago(1), ago(2)].map((logDate) => ({ habitId, userId, logDate, commitCount: 0 })));
  await FocusSession.collection.insertOne({ userId, duration: 25, startTime: ago(1), endTime: new Date(ago(1).getTime() + 20 * 60_000), sessionDate: ago(1), completed: true });
  await User.collection.updateOne({ _id: userId }, { $set: { githubToken: 'ghp_example' } });

  const projectId = (await Project.collection.insertOne({ name: 'Old', ownerId: userId, createdAt: ago(9) })).insertedId;
  await Task.collection.insertOne({ title: 'Old task', projectId, creatorId: userId, status: 'todo', orderIndex: 0 });
  await Cycle.collection.insertOne({ name: 'Old cycle', projectId, startDate: ago(3), endDate: ago(-3) });

  await upgradeOldData();
  await upgradeOldData();

  assert.equal(await HabitLog.collection.countDocuments({ habitId }), 4, 'nothing is deleted');
  const [listed] = (await call('GET', '/habits', undefined, token)).body.habits;
  assert.deepEqual([listed.currentStreak, listed.loggedToday], [3, true]);
  assert.equal((await call('GET', '/focus/stats', undefined, token)).body.stats.weekly.totalMinutes, 20);
  assert.deepEqual((await call('GET', '/projects', undefined, token)).body.projects.map((p: any) => p.name), ['Old']);
  assert.equal((await call('GET', `/projects/${projectId}/tasks`, undefined, token)).body.tasks.length, 1);
  assert.equal((await call('GET', `/projects/${projectId}/cycles`, undefined, token)).body.cycles.length, 1);
  const sealed = (await User.collection.findOne({ _id: userId }))!.githubToken;
  assert.equal(decrypt(sealed), 'ghp_example');
});
