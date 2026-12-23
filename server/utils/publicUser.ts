import { IUserDocument } from '../models/User';
import { FREE_LIMITS, billingEnabled, planOf } from '../config/plans';

/** The one shape the client sees for the signed-in user, whichever endpoint sent it. */
export const publicUser = (u: IUserDocument) => ({
  _id: String(u._id),
  name: u.name,
  email: u.email,
  emailVerified: u.emailVerified,
  timezone: u.timezone,
  githubUsername: u.githubUsername,
  githubVerified: u.githubVerified,
  avatarUrl: u.avatarUrl,
  careerScore: u.careerScore,
  emailReminders: u.emailReminders,
  publicProfile: u.publicProfile,
  publicSlug: u.publicSlug,
  plan: planOf(u),
  limits: planOf(u) === 'pro' ? null : FREE_LIMITS,
  billing: {
    enabled: billingEnabled(),
    status: u.billing?.status,
    proUntil: u.billing?.proUntil,
    cancelAtPeriodEnd: Boolean(u.billing?.cancelAtPeriodEnd),
    canManage: Boolean(u.billing?.customerId),
  },
});
