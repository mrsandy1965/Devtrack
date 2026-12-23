import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { call, signUp, start, stop } from './helpers';
import User from '../models/User';
import { decrypt, encrypt, hashToken } from '../utils/crypto';

before(start);
after(stop);

test('sign up, sign in and read the account', async () => {
  const { email, password, token, user } = await signUp({ timezone: 'Asia/Kolkata' });
  assert.equal(user.timezone, 'Asia/Kolkata');
  assert.ok(!('password' in user));

  const login = await call('POST', '/auth/login', { email: email.toUpperCase(), password });
  assert.equal(login.status, 200);
  const me = await call('GET', '/auth/me', undefined, token);
  assert.deepEqual(me.body.user, login.body.user, 'every endpoint returns the same user shape');
});

test('rejects bad credentials, duplicates and weak passwords', async () => {
  const { email } = await signUp();
  assert.equal((await call('POST', '/auth/login', { email, password: 'wrong' })).status, 401);
  assert.equal((await call('POST', '/auth/login', { email: 'nobody@example.com', password: 'wrong' })).status, 401);
  assert.equal((await call('POST', '/auth/register', { name: 'X', email, password: 'long enough' })).status, 409);
  assert.equal((await call('POST', '/auth/register', { name: 'X', email: 'n@example.com', password: 'short' })).status, 400);
  assert.equal((await call('GET', '/auth/me')).status, 401);
  assert.equal((await call('GET', '/auth/me', undefined, 'not.a.token')).status, 401);
});

test('query operators and arrays in place of text are refused', async () => {
  const { email, password } = await signUp();
  assert.equal((await call('POST', '/auth/login', { email: { $gt: '' }, password })).status, 400);
  assert.equal((await call('POST', '/auth/login', { email: [email], password })).status, 400);
});

test('sign-up cannot set fields it has no business setting', async () => {
  const { user } = await signUp({ careerScore: 100, emailVerified: true, billing: { proUntil: '2099-01-01' } });
  const saved = await User.findById(user._id);
  assert.equal(saved!.careerScore, 0);
  assert.equal(saved!.emailVerified, false);
  assert.equal(saved!.billing?.proUntil, undefined);
});

test('a password reset works once, and signs out other sessions', async () => {
  const { email, token, user } = await signUp();
  assert.equal((await call('POST', '/auth/forgot-password', { email })).status, 200);
  assert.equal((await call('POST', '/auth/forgot-password', { email: 'nobody@example.com' })).status, 200, 'does not reveal who has an account');

  await User.updateOne({ _id: user._id }, { resetTokenHash: hashToken('known'), resetTokenExpires: new Date(Date.now() + 60_000) });
  const reset = await call('POST', '/auth/reset-password', { token: 'known', password: 'a brand new one' });
  assert.equal(reset.status, 200);
  assert.equal((await call('GET', '/auth/me', undefined, token)).status, 401, 'old session is gone');
  assert.equal((await call('GET', '/auth/me', undefined, reset.body.token)).status, 200);
  assert.equal((await call('POST', '/auth/reset-password', { token: 'known', password: 'again and again' })).status, 400);
  assert.equal((await call('POST', '/auth/login', { email, password: 'a brand new one' })).status, 200);
});

test('an expired reset link is refused', async () => {
  const { user } = await signUp();
  await User.updateOne({ _id: user._id }, { resetTokenHash: hashToken('late'), resetTokenExpires: new Date(Date.now() - 1000) });
  assert.equal((await call('POST', '/auth/reset-password', { token: 'late', password: 'a brand new one' })).status, 400);
});

test('changing the password needs the current one', async () => {
  const { token, password } = await signUp();
  assert.equal((await call('POST', '/auth/change-password', { current: 'nope', password: 'another one' }, token)).status, 400);
  assert.equal((await call('POST', '/auth/change-password', { current: password, password: 'another one' }, token)).status, 200);
});

test('email verification', async () => {
  const { user, token } = await signUp();
  await User.updateOne({ _id: user._id }, { verifyTokenHash: hashToken('v') });
  assert.equal((await call('POST', '/auth/verify-email', { token: 'v' })).status, 200);
  assert.equal((await call('POST', '/auth/verify-email', { token: 'v' })).status, 400);
  assert.equal((await call('GET', '/auth/me', undefined, token)).body.user.emailVerified, true);
});

test('saved GitHub tokens are encrypted and tamper-proof', () => {
  const sealed = encrypt('ghp_example');
  assert.ok(!sealed.includes('ghp_example'));
  assert.equal(decrypt(sealed), 'ghp_example');
  assert.equal(decrypt(`A${sealed.slice(1)}B`), null);
});

test('errors do not leak internals', async () => {
  const bad = await call('POST', '/auth/login', '{"broken');
  assert.equal(bad.status, 400);
  assert.ok(!('stack' in bad.body));
  assert.equal((await call('GET', '/nope')).status, 404);
});
