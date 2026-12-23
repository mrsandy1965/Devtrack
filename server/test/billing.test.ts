import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { call, signUp, start, stop } from './helpers';
import User from '../models/User';

const SECRET = Buffer.from('a webhook signing key').toString('base64');
const DAY = 86_400_000;

before(async () => {
  await start();
  process.env.DODO_API_KEY = 'test';
  process.env.DODO_PRODUCT_ID = 'pdt_pro';
  process.env.DODO_WEBHOOK_SECRET = `whsec_${SECRET}`;
});
after(stop);

const send = (event: unknown, { secret = SECRET, at = Date.now() } = {}) => {
  const body = JSON.stringify(event);
  const id = 'evt_1';
  const timestamp = String(Math.floor(at / 1000));
  const signature = createHmac('sha256', Buffer.from(secret, 'base64')).update(`${id}.${timestamp}.${body}`).digest('base64');
  return call('POST', '/billing/webhook', body, undefined, {
    'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${signature}`,
  });
};

const subscription = (userId: string, status: string, { sub = 'sub_1', at = Date.now(), next = Date.now() + 30 * DAY, ...rest } = {}) => ({
  type: `subscription.${status}`,
  timestamp: new Date(at).toISOString(),
  data: {
    subscription_id: sub, product_id: 'pdt_pro', status, next_billing_date: new Date(next).toISOString(),
    customer: { customer_id: 'cus_1' }, metadata: { userId }, ...rest,
  },
});

const planOf = async (token: string) => (await call('GET', '/auth/me', undefined, token)).body.user.plan;

test('the free plan has limits, and paying lifts them', async () => {
  const { token, user } = await signUp();
  for (const name of ['One', 'Two']) assert.equal((await call('POST', '/projects', { name }, token)).status, 201);
  const third = await call('POST', '/projects', { name: 'Three' }, token);
  assert.deepEqual([third.status, third.body.code], [402, 'UPGRADE_REQUIRED']);
  assert.equal((await call('GET', '/internships/insights', undefined, token)).status, 402);

  assert.equal((await send(subscription(user._id, 'active'))).status, 200);
  assert.equal(await planOf(token), 'pro');
  assert.equal((await call('POST', '/projects', { name: 'Three' }, token)).status, 201);
  assert.equal((await call('GET', '/internships/insights', undefined, token)).status, 200);
});

test('forged, altered and old webhooks are refused', async () => {
  const { token, user } = await signUp();
  const event = subscription(user._id, 'active');
  assert.equal((await send(event, { secret: Buffer.from('wrong').toString('base64') })).status, 400);
  assert.equal((await send(event, { at: Date.now() - 10 * 60_000 })).status, 400);
  assert.equal((await call('POST', '/billing/webhook', JSON.stringify(event))).status, 400);
  assert.equal(await planOf(token), 'free');
});

test('cancelling keeps the time already paid for, a failed payment ends it', async () => {
  const { token, user } = await signUp();
  const now = Date.now();
  await send(subscription(user._id, 'active', { at: now }));
  await send(subscription(user._id, 'cancelled', { at: now + 1000 }));
  assert.equal(await planOf(token), 'pro');
  await send(subscription(user._id, 'on_hold', { at: now + 2000 }));
  await new Promise((r) => setTimeout(r, Math.max(0, now + 2100 - Date.now())));
  assert.equal(await planOf(token), 'free');
});

test('late, stale and unrelated events change nothing', async () => {
  const { token, user } = await signUp();
  const now = Date.now();
  await send(subscription(user._id, 'active', { sub: 'sub_new', at: now }));
  await send(subscription(user._id, 'expired', { sub: 'sub_new', at: now - 60_000 }));
  assert.equal(await planOf(token), 'pro', 'an older event arriving late');
  await send(subscription(user._id, 'expired', { sub: 'sub_old', at: now + 1000 }));
  assert.equal(await planOf(token), 'pro', 'an old subscription ending');
  assert.equal((await send(subscription('0'.repeat(24), 'active'))).status, 200);
  assert.equal((await send({ type: 'payment.succeeded', data: {} })).status, 200);

  const second = await signUp();
  await send(subscription(second.user._id, 'active', { product_id: 'pdt_other' } as any));
  assert.equal(await planOf(second.token), 'free', 'another product');
});

test('an account with a running subscription must cancel before deleting', async () => {
  const { token, password, user } = await signUp();
  const now = Date.now();
  await send(subscription(user._id, 'active', { at: now }));
  assert.equal((await call('POST', '/account/delete', { password }, token)).status, 409);
  await send(subscription(user._id, 'active', { at: now + 1000, cancel_at_next_billing_date: true } as any));
  assert.equal((await call('POST', '/account/delete', { password }, token)).status, 200);
  assert.equal(await User.countDocuments({ _id: user._id }), 0);
});
