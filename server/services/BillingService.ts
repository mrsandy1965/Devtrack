import axios from 'axios';
import { createHmac, timingSafeEqual } from 'crypto';
import UserRepository from '../repositories/UserRepository';
import AppError from '../utils/AppError';
import { IUserDocument } from '../models/User';
import { billingEnabled, planOf } from '../config/plans';
import { clientUrl } from '../config/env';

const DAY = 86_400_000;
/** Renewal webhooks can arrive late, so access outlasts the billing date by a little. */
const GRACE_DAYS = 3;
const MAX_WEBHOOK_AGE_SECONDS = 5 * 60;

interface DodoSubscription {
  subscription_id: string;
  product_id?: string;
  status: string;
  next_billing_date?: string;
  cancel_at_next_billing_date?: boolean;
  customer?: { customer_id?: string };
  metadata?: Record<string, string>;
}

/**
 * Subscriptions through Dodo Payments, a merchant of record: it is the seller on
 * the invoice and handles sales tax, and it pays out to businesses in India.
 * Runs in test mode unless DODO_MODE=live.
 */
class BillingService {
  private async api<T>(path: string, body?: unknown, params?: Record<string, string>): Promise<T> {
    if (!billingEnabled()) throw new AppError('Billing is not set up on this server', 503);
    const host = process.env.DODO_MODE === 'live' ? 'live' : 'test';
    try {
      const res = await axios.post(`https://${host}.dodopayments.com${path}`, body, {
        params,
        headers: { Authorization: `Bearer ${process.env.DODO_API_KEY}` },
        timeout: 15_000,
      });
      return res.data;
    } catch (err: any) {
      console.error('[billing]', path, err.response?.status, err.response?.data?.message || err.message);
      throw new AppError('The payment provider could not be reached. Please try again.', 502);
    }
  }

  async checkout(user: IUserDocument): Promise<string> {
    if (billingEnabled() && planOf(user) === 'pro') throw new AppError('You already have Pro', 409);
    const { checkout_url } = await this.api<{ checkout_url: string }>('/checkouts', {
      product_cart: [{ product_id: process.env.DODO_PRODUCT_ID, quantity: 1 }],
      customer: { email: user.email, name: user.name },
      metadata: { userId: String(user._id) },
      return_url: `${clientUrl()}/settings?checkout=done`,
    });
    return checkout_url;
  }

  /** Dodo's own page for invoices, card changes and cancelling. */
  async portal(user: IUserDocument): Promise<string> {
    const id = user.billing?.customerId;
    if (!id) throw new AppError('There is no subscription to manage', 404);
    const { link } = await this.api<{ link: string }>(
      `/customers/${encodeURIComponent(id)}/customer-portal/session`, undefined, { return_url: `${clientUrl()}/settings` }
    );
    return link;
  }

  /** Standard Webhooks: base64 HMAC-SHA256 of "id.timestamp.body". */
  verify(headers: Record<string, unknown>, rawBody: Buffer): void {
    const id = String(headers['webhook-id'] || '');
    const timestamp = String(headers['webhook-timestamp'] || '');
    const age = Math.abs(Date.now() / 1000 - Number(timestamp));
    if (!id || !(age <= MAX_WEBHOOK_AGE_SECONDS)) throw new AppError('Invalid webhook', 400);

    const secret = Buffer.from((process.env.DODO_WEBHOOK_SECRET || '').replace(/^whsec_/, ''), 'base64');
    const expected = createHmac('sha256', secret).update(`${id}.${timestamp}.`).update(rawBody).digest();
    const valid = String(headers['webhook-signature'] || '').split(' ').some((entry) => {
      const [version, signature = ''] = entry.split(',');
      const given = Buffer.from(signature, 'base64');
      return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
    });
    if (!valid) throw new AppError('Invalid webhook', 400);
  }

  async handleWebhook(headers: Record<string, unknown>, rawBody: Buffer): Promise<void> {
    if (!billingEnabled()) throw new AppError('Billing is not set up on this server', 503);
    this.verify(headers, rawBody);

    let event: { type?: string; timestamp?: string; data?: DodoSubscription };
    try { event = JSON.parse(rawBody.toString('utf8')); } catch { throw new AppError('Invalid webhook', 400); }
    const sub = event.data;
    if (!event.type?.startsWith('subscription.') || !sub?.subscription_id) return;
    if (sub.product_id && sub.product_id !== process.env.DODO_PRODUCT_ID) return;

    const at = new Date(event.timestamp || Date.now());
    const paidUntil = sub.next_billing_date ? new Date(sub.next_billing_date) : at;
    const change: Record<string, unknown> = {
      status: sub.status,
      subscriptionId: sub.subscription_id,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_next_billing_date),
      ...(sub.customer?.customer_id && { customerId: sub.customer.customer_id }),
    };

    switch (sub.status) {
      case 'active': change.proUntil = new Date(paidUntil.getTime() + GRACE_DAYS * DAY); break;
      case 'cancelled': change.proUntil = paidUntil; break; // they keep what they paid for
      case 'on_hold': case 'paused': case 'failed': case 'expired': change.proUntil = at; break;
      default: break; // pending, past_due: leave access as it is
    }

    const userId = sub.metadata?.userId;
    const known = typeof userId === 'string' && /^[0-9a-f]{24}$/i.test(userId);
    const match: Record<string, unknown> = known ? { _id: userId } : { 'billing.subscriptionId': sub.subscription_id };
    // An old subscription ending must not switch off a newer one.
    if (known && sub.status !== 'active') match['billing.subscriptionId'] = { $in: [sub.subscription_id, null] };

    if (!(await UserRepository.applyBilling(match, at, change))) {
      console.warn(`[billing] ${event.type} for ${sub.subscription_id} changed nothing (older event or unknown user)`);
    }
  }
}

export default new BillingService();
