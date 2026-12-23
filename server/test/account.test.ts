import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { call, signUp, start, stop } from './helpers';
import User from '../models/User';
import HabitLog from '../models/HabitLog';
import Internship from '../models/InternshipApplication';
import { runDailyJob } from '../jobs/daily';
import { dayIn } from '../utils/days';

before(start);
after(stop);

test('a public profile is opt-in and shows nothing private', async () => {
  const { token, email } = await signUp({ name: 'Asha Rao' });
  await call('POST', '/internships', { companyName: 'Hidden Corp', role: 'Intern' }, token);
  const on = (await call('PATCH', '/account', { publicProfile: true }, token)).body.user;
  assert.match(on.publicSlug, /^asha-rao-[0-9a-f]{6}$/);

  const page = await call('GET', `/public/${on.publicSlug}`);
  assert.equal(page.body.profile.name, 'Asha Rao');
  const text = JSON.stringify(page.body);
  for (const secret of [email, 'Hidden Corp']) assert.ok(!text.includes(secret), secret);

  await call('PATCH', '/account', { publicProfile: false }, token);
  assert.equal((await call('GET', `/public/${on.publicSlug}`)).status, 404);
});

test('settings accept only their own fields', async () => {
  const { token } = await signUp();
  const res = await call('PATCH', '/account', { timezone: 'Asia/Tokyo', careerScore: 100, email: 'x@example.com' }, token);
  assert.equal(res.body.user.timezone, 'Asia/Tokyo');
  assert.equal(res.body.user.careerScore, 0);
  assert.notEqual(res.body.user.email, 'x@example.com');
  assert.equal((await call('PATCH', '/account', { timezone: 'Mars/Base' }, token)).status, 400);
});

test('export holds the data, delete removes it', async () => {
  const { token, password, user } = await signUp();
  const habit = (await call('POST', '/habits', { title: 'H' }, token)).body.habit;
  await call('POST', `/habits/${habit._id}/log`, {}, token);
  const dump = (await call('GET', '/account/export', undefined, token)).body;
  assert.equal(dump.habits.length, 1);
  assert.equal(dump.habitLogs.length, 1);
  assert.ok(!JSON.stringify(dump).includes('$2'), 'no password hash');

  assert.equal((await call('POST', '/account/delete', { password: 'wrong' }, token)).status, 400);
  assert.equal((await call('POST', '/account/delete', { password }, token)).status, 200);
  assert.equal(await HabitLog.countDocuments({ userId: user._id }), 0);
  assert.equal((await call('GET', '/auth/me', undefined, token)).status, 401);
});

test('GitHub: sync lands on its own habit, and only a token proves ownership', async (t) => {
  const { token } = await signUp();
  await call('POST', '/habits', { title: 'Read papers' }, token);
  let owner = 'octocat';
  const date = new Date().toISOString();
  t.mock.method(axios, 'get', async (url: string) => {
    const path = new URL(url).pathname;
    if (path === '/users/octocat') return { data: { login: 'octocat', avatar_url: 'https://a.test/x.png' } };
    if (path === '/user') return { data: { login: owner } };
    if (path.endsWith('/repos')) return { data: [{ name: 'hello' }] };
    return { data: [{ commit: { author: { date } } }, { commit: { author: { date } } }] };
  });

  assert.equal((await call('POST', '/github/connect', { githubUsername: '../admin' }, token)).status, 400);
  const plain = await call('POST', '/github/connect', { githubUsername: 'octocat' }, token);
  assert.equal(plain.body.user.githubVerified, false);
  assert.equal((await call('POST', '/github/connect', { githubUsername: 'octocat', token: 'ghp_x' }, token)).body.user.githubVerified, true);
  owner = 'someone-else';
  assert.equal((await call('POST', '/github/connect', { githubUsername: 'octocat', token: 'ghp_x' }, token)).status, 400);

  for (const saved of [1, 0]) {
    const sync = await call('POST', '/github/sync', {}, token);
    assert.deepEqual([sync.body.totalCommits, sync.body.saved], [2, saved]);
  }
  const { habits } = (await call('GET', '/habits', undefined, token)).body;
  assert.equal(habits.find((h: any) => h.githubLinked).currentStreak, 1);
  assert.equal(habits.find((h: any) => h.title === 'Read papers').currentStreak, 0);
});

test('the daily job emails due follow-ups once, in the morning, to confirmed addresses', async () => {
  await User.deleteMany({});
  const due = async (fields: Record<string, unknown>) => {
    const { user } = await signUp({ timezone: 'Asia/Kolkata' });
    await User.updateOne({ _id: user._id }, fields);
    await Internship.create({ userId: user._id, companyName: 'Acme <b>', role: 'Intern', nextActionAt: dayIn('Asia/Kolkata', new Date('2027-01-05T06:00:00Z')) });
  };
  await due({ emailVerified: true });
  await due({ emailVerified: false });
  await due({ emailVerified: true, emailReminders: false });

  process.env.RESEND_API_KEY = 'test';
  const post = mock.method(axios, 'post', async () => ({ data: {} }));
  try {
    assert.equal(await runDailyJob(new Date('2027-01-05T01:00:00Z')), 0, '6:30 AM is too early');
    await runDailyJob(new Date('2027-01-05T06:00:00Z'));
    await runDailyJob(new Date('2027-01-05T07:00:00Z'));
    assert.equal(post.mock.callCount(), 1);
    const mail = (post.mock.calls[0].arguments as any[])[1];
    assert.match(mail.subject, /Acme/);
    assert.ok(mail.html.includes('Acme &lt;b&gt;'), 'user text is escaped');
  } finally {
    post.mock.restore();
    delete process.env.RESEND_API_KEY;
  }
});
