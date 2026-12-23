/** Fills one demo account, for screenshots and for showing the product. Refuses to run in production. */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import User from '../models/User';
import Project from '../models/Project';
import Task from '../models/Task';
import Cycle from '../models/Cycle';
import Habit from '../models/Habit';
import HabitLog from '../models/HabitLog';
import FocusSession from '../models/FocusSession';
import Internship from '../models/InternshipApplication';
import HabitService from '../services/HabitService';
import CareerScoreEngine from '../utils/CareerScoreEngine';
import { addDays, dayIn } from '../utils/days';

const EMAIL = 'demo@devtrack.example';
const PASSWORD = 'demo-password';
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

const run = async () => {
  if (process.env.NODE_ENV === 'production') throw new Error('The demo account has a public password, so this will not run in production.');
  await mongoose.connect(process.env.MONGO_URI as string);

  const old = await User.findOne({ email: EMAIL });
  if (old) {
    for (const model of [Project, Task, Cycle, Habit, HabitLog, FocusSession, Internship]) {
      await (model as typeof Project).deleteMany({ userId: old._id });
    }
    await old.deleteOne();
  }
  const user = await User.create({ name: 'Demo User', email: EMAIL, password: PASSWORD, emailVerified: true, timezone: 'Asia/Kolkata' });
  const userId = user._id;
  const today = dayIn(user.timezone);

  const [site, api] = await Project.create([
    { userId, name: 'Portfolio site', description: 'Case studies and a blog', color: '#6c63ff', icon: 'code' },
    { userId, name: 'Rate limiter in Go', description: 'Token bucket, Redis backed', color: '#10b981', icon: 'bolt' },
  ]);
  const cycle = await Cycle.create({ userId, projectId: site._id, name: 'Launch sprint', startDate: ago(5), endDate: ago(-9) });
  const task = (title: string, status: string, priority: string, extra = {}) => ({ userId, projectId: site._id, title, status, priority, ...extra });
  await Task.create([
    task('Write the case study for the bundler', 'in_progress', 'high', { cycleId: cycle._id, estimate: 5 }),
    task('Add an RSS feed', 'todo', 'medium', { cycleId: cycle._id, estimate: 2 }),
    task('Compress hero images', 'done', 'low', { cycleId: cycle._id, estimate: 1 }),
    task('Fix the mobile menu', 'in_review', 'urgent', { cycleId: cycle._id, estimate: 3, dueDate: ago(-1) }),
    task('Try view transitions', 'backlog', 'no_priority'),
    { userId, projectId: api._id, title: 'Benchmark against a fixed window', status: 'todo', priority: 'medium' },
  ].map((t, orderIndex) => ({ ...t, orderIndex })) as any[]);

  const [dsa, reading] = await Habit.create([
    { userId, title: 'Solve 2 DSA problems', type: 'dsa', recurrence: 'daily' },
    { userId, title: 'Read a system design chapter', type: 'learning', recurrence: 'weekly' },
  ]);
  const logs = Array.from({ length: 85 }, (_, i) => i).filter((i) => i > 0 && (i < 12 || i % 7 < 4));
  await HabitLog.create(logs.map((i) => ({ userId, habitId: dsa._id, day: addDays(today, -i) })));
  await HabitLog.create([3, 10, 17].map((i) => ({ userId, habitId: reading._id, day: addDays(today, -i) })));
  for (const h of [dsa, reading]) await HabitService.refreshStats(h, user.timezone);

  await FocusSession.create([1, 2, 4, 5].map((i) => ({
    userId, habitId: dsa._id, duration: 45, actualMinutes: 45, completed: true, startTime: ago(i), endTime: ago(i), sessionDate: ago(i),
  })));

  const app = (companyName: string, role: string, source: string, applied: number, history: [string, number][], extra = {}) => ({
    userId, companyName, role, source, appliedDate: ago(applied), status: history.at(-1)?.[0] ?? 'Applied',
    statusHistory: [{ status: 'Applied', changedAt: ago(applied) }, ...history.map(([status, d]) => ({ status, changedAt: ago(d) }))], ...extra,
  });
  await Internship.create([
    app('Northwind Labs', 'Backend Intern', 'Referral', 30, [['OA', 24], ['Interview', 12]], { nextAction: 'Send a thank-you note', nextActionAt: today }),
    app('Lumen Pay', 'SDE Intern', 'LinkedIn', 26, [['Rejected', 15]]),
    app('Orbit Maps', 'Frontend Intern', 'LinkedIn', 20, [['OA', 9]], { nextAction: 'Finish the take-home', nextActionAt: addDays(today, 2) }),
    app('Harbor AI', 'ML Intern', 'Company site', 14, []),
    app('Fernway', 'Full-stack Intern', 'Referral', 40, [['Interview', 30], ['Offer', 6]]),
    app('Quill Docs', 'Platform Intern', 'LinkedIn', 9, [], { nextAction: 'Ask the recruiter for an update', nextActionAt: addDays(today, -1) }),
  ] as any[]);
  await CareerScoreEngine.refresh(user);
  console.log(`Demo account ready: ${EMAIL} / ${PASSWORD}`);
};

run().then(() => mongoose.disconnect()).catch((err) => { console.error(err.message); process.exit(1); });
