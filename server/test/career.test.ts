import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, signUp, start, stop } from './helpers';
import HabitLog from '../models/HabitLog';
import FocusSession from '../models/FocusSession';
import { addDays, dayIn } from '../utils/days';
import { pipelineInsights, pipelineStats } from '../services/InternshipService';

before(start);
after(stop);

test('logging a habit twice in a day counts once', async () => {
  const { token, user } = await signUp({ timezone: 'Asia/Kolkata' });
  const habit = (await call('POST', '/habits', { title: 'DSA' }, token)).body.habit;
  const yesterday = addDays(dayIn('Asia/Kolkata'), -1);
  await HabitLog.create({ habitId: habit._id, userId: user._id, day: yesterday });

  const first = await call('POST', `/habits/${habit._id}/log`, {}, token);
  assert.deepEqual([first.status, first.body.streak, first.body.created], [201, 2, true]);
  const second = await call('POST', `/habits/${habit._id}/log`, {}, token);
  assert.deepEqual([second.status, second.body.streak, second.body.created], [200, 2, false]);

  const [listed] = (await call('GET', '/habits', undefined, token)).body.habits;
  assert.deepEqual([listed.currentStreak, listed.loggedToday], [2, true]);
  const dash = (await call('GET', '/dashboard', undefined, token)).body.data;
  assert.equal(dash.habits.topStreak, 2);
  assert.equal(dash.heatmap.length, 2);
  assert.ok(dash.careerScore > 0);
});

test('focus stats use the time really spent', async () => {
  const { token } = await signUp();
  const quick = (await call('POST', '/focus/start', { duration: 60 }, token)).body.session;
  await call('PATCH', `/focus/${quick._id}/end`, {}, token);
  assert.equal((await call('GET', '/focus/stats', undefined, token)).body.stats.weekly.totalMinutes, 0);

  const long = (await call('POST', '/focus/start', { duration: 25 }, token)).body.session;
  await FocusSession.updateOne({ _id: long._id }, { startTime: new Date(Date.now() - 3 * 3_600_000) });
  await call('PATCH', `/focus/${long._id}/end`, {}, token);
  assert.equal((await call('GET', '/focus/stats', undefined, token)).body.stats.weekly.totalMinutes, 25, 'capped at the plan');
});

test('applications: edit, move, follow-ups', async () => {
  const { token } = await signUp();
  const today = dayIn('UTC');
  const app = (await call('POST', '/internships', {
    companyName: 'Acme', role: 'Intern', source: 'Referral', nextAction: 'Email Priya', nextActionAt: today,
  }, token)).body.application;
  assert.equal((await call('GET', '/dashboard', undefined, token)).body.data.followUps.length, 1);

  const edited = await call('PUT', `/internships/${app._id}`, { role: 'SWE Intern', status: 'Offer', nextActionAt: null }, token);
  assert.equal(edited.body.application.role, 'SWE Intern');
  assert.equal(edited.body.application.status, 'Applied', 'status only changes through its own endpoint');
  assert.equal((await call('GET', '/dashboard', undefined, token)).body.data.followUps.length, 0);

  await call('PATCH', `/internships/${app._id}/status`, { status: 'Interview' }, token);
  const again = await call('PATCH', `/internships/${app._id}/status`, { status: 'Interview' }, token);
  assert.deepEqual(again.body.application.statusHistory.map((h: any) => h.status), ['Applied', 'Interview']);

  assert.equal((await call('POST', '/internships', { companyName: 'X', role: 'Y', jobLink: 'javascript:alert(1)' }, token)).status, 400);
  assert.equal((await call('PUT', `/internships/${app._id}`, { nextActionAt: '2027-02-30' }, token)).status, 400);
});

test('a rejection after an interview still counts as an interview', () => {
  const day = (n: number) => new Date(Date.UTC(2027, 0, n));
  const app = (source: string, ...history: [string, number][]) => ({
    source, appliedDate: day(1), status: history[history.length - 1][0],
    statusHistory: history.map(([status, n]) => ({ status, changedAt: day(n) })),
  }) as any;
  const apps = [
    app('Referral', ['Applied', 1], ['Interview', 5], ['Rejected', 9]),
    app('LinkedIn', ['Applied', 1], ['Rejected', 11]),
    app('LinkedIn', ['Applied', 1]),
    app('LinkedIn', ['Applied', 1]),
  ];
  assert.equal(pipelineStats(apps).interviewRate, 25);
  const insights = pipelineInsights(apps);
  assert.equal(insights.responseRate, 50);
  assert.equal(insights.medianDaysToReply, 7);
  assert.deepEqual(insights.bySource[1], { source: 'Referral', total: 1, responseRate: 100, interviewRate: 100 });
});
