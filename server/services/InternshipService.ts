import InternshipRepository from '../repositories/InternshipRepository';
import CareerScoreEngine from '../utils/CareerScoreEngine';
import AppError from '../utils/AppError';
import { IInternshipApplicationDocument } from '../models/InternshipApplication';
import { IUserDocument } from '../models/User';
import { requirePro, requireRoom } from '../config/plans';
import { dayIn } from '../utils/days';
import { INTERNSHIP_STATUSES, InternshipStatus } from '../../shared/types';

type Row = Pick<IInternshipApplicationDocument, 'status' | 'statusHistory' | 'source' | 'appliedDate'>;

const RESPONSES = ['OA', 'Interview', 'Offer', 'Rejected'];
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

/** A rejection after an interview still means they got the interview. */
const reached = (a: Row, ...statuses: string[]) =>
  statuses.includes(a.status) || a.statusHistory.some((h) => statuses.includes(h.status));

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
};

export const pipelineStats = (apps: Row[]) => {
  const counts = Object.fromEntries(
    INTERNSHIP_STATUSES.map((s) => [s, apps.filter((a) => a.status === s).length])
  ) as Record<InternshipStatus, number>;
  return {
    ...counts,
    total: apps.length,
    offerRate: percent(apps.filter((a) => reached(a, 'Offer')).length, apps.length),
    interviewRate: percent(apps.filter((a) => reached(a, 'Interview', 'Offer')).length, apps.length),
  };
};

export const pipelineInsights = (apps: Row[]) => {
  const daysToReply = apps.flatMap((a) => {
    const reply = a.statusHistory.find((h) => RESPONSES.includes(h.status));
    const days = reply ? (new Date(reply.changedAt).getTime() - new Date(a.appliedDate).getTime()) / 86_400_000 : -1;
    return days >= 0 ? [Math.round(days)] : [];
  });
  const sources = new Map<string, Row[]>();
  for (const a of apps) {
    const key = a.source || 'Not set';
    sources.set(key, [...(sources.get(key) || []), a]);
  }
  return {
    responseRate: percent(apps.filter((a) => reached(a, ...RESPONSES)).length, apps.length),
    medianDaysToReply: median(daysToReply),
    bySource: [...sources].map(([source, list]) => ({
      source,
      total: list.length,
      responseRate: percent(list.filter((a) => reached(a, ...RESPONSES)).length, list.length),
      interviewRate: percent(list.filter((a) => reached(a, 'Interview', 'Offer')).length, list.length),
    })).sort((x, y) => y.total - x.total),
  };
};

class InternshipService {
  async addApplication(user: IUserDocument, data: Record<string, any>): Promise<IInternshipApplicationDocument> {
    const userId = String(user._id);
    requireRoom(user, 'applications', await InternshipRepository.count({ userId }));
    const status = data.status || 'Applied';
    const appliedDate = data.appliedDate || new Date();
    const statusHistory = [{ status: 'Applied', changedAt: appliedDate }];
    if (status !== 'Applied') statusHistory.push({ status, changedAt: new Date() });

    const app = await InternshipRepository.create({ ...data, status, appliedDate, statusHistory, userId });
    await CareerScoreEngine.refresh(user);
    return app;
  }

  getApplications(userId: string) {
    return InternshipRepository.findByUser(userId);
  }

  async updateApplication(id: string, userId: string, data: Record<string, any>) {
    const app = await InternshipRepository.updateOwned(id, userId, { $set: data });
    if (!app) throw new AppError('Application not found', 404);
    return app;
  }

  async updateStatus(id: string, user: IUserDocument, status: InternshipStatus) {
    const userId = String(user._id);
    const app = (await InternshipRepository.setStatus(id, userId, status)) || (await InternshipRepository.findOwned(id, userId));
    if (!app) throw new AppError('Application not found', 404);
    await CareerScoreEngine.refresh(user);
    return app;
  }

  async deleteApplication(id: string, user: IUserDocument): Promise<void> {
    if (!(await InternshipRepository.deleteOwned(id, String(user._id)))) throw new AppError('Application not found', 404);
    await CareerScoreEngine.refresh(user);
  }

  async getStats(userId: string) {
    return pipelineStats(await InternshipRepository.findByUser(userId));
  }

  async getInsights(user: IUserDocument) {
    requirePro(user, 'Application insights');
    return pipelineInsights(await InternshipRepository.findByUser(String(user._id)));
  }

  getDue(user: IUserDocument) {
    return InternshipRepository.findDue(String(user._id), dayIn(user.timezone));
  }
}

export default new InternshipService();
