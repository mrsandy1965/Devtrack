import InternshipService from '../services/InternshipService';
import asyncHandler from '../utils/asyncHandler';
import Validator, { Schema } from '../utils/Validator';
import { INTERNSHIP_STATUSES } from '../../shared/types';

const fields: Schema = {
  companyName:  { type: 'string', max: 120 },
  role:         { type: 'string', max: 120 },
  appliedDate:  { type: 'date' },
  jobLink:      { type: 'url', max: 2000 },
  source:       { type: 'string', max: 60 },
  location:     { type: 'string', max: 120 },
  salary:       { type: 'string', max: 60 },
  notes:        { type: 'string', max: 5000 },
  nextAction:   { type: 'string', max: 200 },
  nextActionAt: { type: 'day', nullable: true },
};
const status: Schema[string] = { type: 'string', enum: INTERNSHIP_STATUSES };

class InternshipController {
  getApplications = asyncHandler(async (req, res) => {
    const applications = await InternshipService.getApplications(req.userId);
    res.json({ success: true, count: applications.length, applications });
  });

  addApplication = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, {
      ...fields,
      companyName: { ...fields.companyName, required: true },
      role: { ...fields.role, required: true },
      status,
    });
    res.status(201).json({ success: true, application: await InternshipService.addApplication(req.user, data) });
  });

  /** Status has its own endpoint, because it also writes the history that the stats are built on. */
  updateApplication = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, fields);
    res.json({ success: true, application: await InternshipService.updateApplication(req.params.id, req.userId, data) });
  });

  updateStatus = asyncHandler(async (req, res) => {
    const data = Validator.pick(req.body, { status: { ...status, required: true } });
    res.json({ success: true, application: await InternshipService.updateStatus(req.params.id, req.user, data.status) });
  });

  deleteApplication = asyncHandler(async (req, res) => {
    await InternshipService.deleteApplication(req.params.id, req.user);
    res.json({ success: true, message: 'Application deleted' });
  });

  getStats = asyncHandler(async (req, res) => {
    res.json({ success: true, stats: await InternshipService.getStats(req.userId) });
  });

  getInsights = asyncHandler(async (req, res) => {
    res.json({ success: true, insights: await InternshipService.getInsights(req.user) });
  });
}

export default new InternshipController();
