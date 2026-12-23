import { existsSync } from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';

import errorHandler from './middleware/errorHandler';
import { clientUrl } from './config/env';
import AccountController from './controllers/AccountController';
import BillingController from './controllers/BillingController';
import accountRoutes from './routes/accountRoutes';
import authRoutes from './routes/authRoutes';
import billingRoutes from './routes/billingRoutes';
import cycleRoutes from './routes/cycleRoutes';
import dashboardRoutes from './routes/dashboardRoutes';
import focusRoutes from './routes/focusRoutes';
import githubRoutes from './routes/githubRoutes';
import habitRoutes from './routes/habitRoutes';
import internshipRoutes from './routes/internshipRoutes';
import projectRoutes from './routes/projectRoutes';
import taskRoutes from './routes/taskRoutes';

const app = express();

// Behind a host's proxy, this is how many hops to trust when reading the visitor's IP for rate limits.
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 1));
// Plain strings only: ?status[$ne]=done must not turn into an object.
app.set('query parser', 'simple');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      imgSrc: ["'self'", 'data:', 'https://avatars.githubusercontent.com'],
      // Would break a copy served over plain http
      upgradeInsecureRequests: clientUrl().startsWith('https:') ? [] : null,
    },
  },
}));
if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

app.get('/api/health', (_req, res) => {
  const up = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
  res.status(up ? 200 : 503).json({ success: up, database: up ? 'connected' : 'unavailable' });
});

app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? clientUrl() : [clientUrl(), 'http://localhost:5173', 'http://127.0.0.1:5173'],
}));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
}));

app.post('/api/billing/webhook', express.raw({ type: '*/*', limit: '1mb' }), BillingController.webhook);
app.use(express.json({ limit: '200kb' }));

app.get('/api/public/:slug', AccountController.publicProfile);
app.use('/api/auth', authRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/habits', habitRoutes);
app.use('/api/internships', internshipRoutes);
app.use('/api/focus', focusRoutes);
app.use('/api/github', githubRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/projects/:projectId/cycles', cycleRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);

app.use('/api', (_req, res) => { res.status(404).json({ success: false, message: 'Not found' }); });

// One service can host both halves: point CLIENT_DIST at the built client.
const clientDist = process.env.CLIENT_DIST && path.resolve(process.env.CLIENT_DIST);
if (clientDist && existsSync(clientDist)) {
  app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (_req, res) => { res.set('Cache-Control', 'no-cache').sendFile(path.join(clientDist, 'index.html')); });
}

app.use(errorHandler);

export default app;
