import AppError from '../utils/AppError';
import { IBilling, Plan } from '../../shared/types';

/** What the free plan allows. Pro is unlimited. */
export const FREE_LIMITS = { projects: 2, habits: 3, applications: 25 } as const;

export const billingEnabled = (): boolean =>
  Boolean(process.env.DODO_API_KEY && process.env.DODO_PRODUCT_ID && process.env.DODO_WEBHOOK_SECRET);

/** With no billing set up (a self-hosted copy, say) nobody could upgrade, so everything is unlocked. */
export const planOf = (user: { billing?: IBilling | null }): Plan => {
  if (!billingEnabled()) return 'pro';
  const until = user.billing?.proUntil;
  return until && new Date(until).getTime() > Date.now() ? 'pro' : 'free';
};

export const requirePro = (user: { billing?: IBilling | null }, feature: string): void => {
  if (planOf(user) !== 'pro') throw new AppError(`${feature} is a Pro feature`, 402, 'UPGRADE_REQUIRED');
};

export const requireRoom = (user: { billing?: IBilling | null }, kind: keyof typeof FREE_LIMITS, used: number): void => {
  const limit = FREE_LIMITS[kind];
  if (planOf(user) !== 'pro' && used >= limit) {
    throw new AppError(`The free plan includes ${limit} ${kind}. Upgrade to Pro for unlimited.`, 402, 'UPGRADE_REQUIRED');
  }
};
