import UserRepository from '../repositories/UserRepository';
import InternshipRepository from '../repositories/InternshipRepository';
import GitHubService from '../services/GitHubService';
import { IUserDocument } from '../models/User';
import { billingEnabled } from '../config/plans';
import { clientUrl } from '../config/env';
import { dayIn, hourIn } from '../utils/days';
import { sendMail } from '../utils/mailer';

const SEND_FROM_HOUR = 8;
const EVERY_MS = 30 * 60_000;

const runFor = async (user: IUserDocument, today: string): Promise<void> => {
  if (user.githubUsername) {
    await GitHubService.sync(user).catch((err) => console.error(`[daily] GitHub sync failed for ${user._id}:`, err.message));
  }
  if (!user.emailReminders || !user.emailVerified) return;

  const due = await InternshipRepository.findDue(String(user._id), today);
  if (due.length === 0) return;
  await sendMail({
    to: user.email,
    subject: due.length === 1 ? `Follow up with ${due[0].companyName} today` : `${due.length} applications to follow up today`,
    lines: [
      `Hi ${user.name},`,
      ...due.map((a) => `${a.companyName}, ${a.role}: ${a.nextAction || 'follow up'}${a.nextActionAt! < today ? ` (was due ${a.nextActionAt})` : ''}`),
      'You can turn these emails off in Settings.',
    ],
    action: { label: 'Open your pipeline', url: `${clientUrl()}/internships` },
  });
};

/** Once a day for each Pro user, from 8 AM their time: import commits, then email what's due. */
export const runDailyJob = async (now = new Date()): Promise<number> => {
  const users = await UserRepository.find(billingEnabled() ? { 'billing.proUntil': { $gt: now } } : {});
  let ran = 0;
  for (const user of users) {
    const today = dayIn(user.timezone, now);
    if (hourIn(user.timezone, now) < SEND_FROM_HOUR || user.lastDailyRun === today) continue;
    if (!(await UserRepository.claimDailyRun(String(user._id), today))) continue;
    try {
      await runFor(user, today);
      ran++;
    } catch (err: any) {
      console.error(`[daily] failed for ${user._id}:`, err.message);
    }
  }
  return ran;
};

/** Runs once right away too, because a free host sleeps and only wakes for a visit. */
export const startDailyJob = (): NodeJS.Timeout => {
  const run = () => { runDailyJob().catch((err) => console.error('[daily]', err.message)); };
  run();
  return setInterval(run, EVERY_MS);
};
