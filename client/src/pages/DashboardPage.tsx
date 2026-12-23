import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../api/services';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer,
} from 'recharts';
import Heatmap from '../components/Heatmap';
import { IconFlame, IconBriefcase, IconTimer, IconStar, IconCheck, IconCode } from '../components/Icons';
import { isPast, showDay } from '../utils/dates';
import { notifyError } from '../utils/notify';

const FUNNEL = ['Applied', 'OA', 'Interview', 'Offer'];

function ScoreRing({ score }: { score: number }) {
  const r = 70;
  const circ = 2 * Math.PI * r;

  return (
    <div className="score-ring-container">
      <div className="score-ring">
        <svg width="160" height="160" viewBox="0 0 160 160">
          <circle cx="80" cy="80" r={r} stroke="var(--bg-card)" strokeWidth="12" fill="none" />
          <circle cx="80" cy="80" r={r} stroke="url(#scoreGrad)" strokeWidth="12" fill="none" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ - (score / 100) * circ} style={{ transition: 'stroke-dashoffset 1s ease' }} />
          <defs>
            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#6c63ff" />
              <stop offset="100%" stopColor="#8b85ff" />
            </linearGradient>
          </defs>
        </svg>
        <div className="score-ring-text">
          <span className="score-number">{score}</span>
          <span className="score-label">Career Score</span>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps { Icon: React.ElementType; label: string; value: string | number; sub: string; color?: string }

function StatCard({ Icon, label, value, sub, color = 'var(--accent-light)' }: StatCardProps) {
  return (
    <div className="card flex-col gap-8">
      <div className="stat-icon"><Icon size={18} color={color} /></div>
      <div className="card-title">{label}</div>
      <div className="card-value" style={{ color }}>{value}</div>
      <div className="text-xs text-muted">{sub}</div>
    </div>
  );
}

function FollowUps({ apps }: { apps: any[] }) {
  return (
    <div className="card mt-16">
      <div className="card-title mb-16">Follow up today ({apps.length})</div>
      {apps.map((a) => (
        <Link key={a._id} to="/internships" className="list-row">
          <span><strong>{a.companyName}</strong> · {a.nextAction || 'Follow up'}</span>
          <span className={isPast(a.nextActionAt) ? 'text-danger' : 'text-muted'}>
            {isPast(a.nextActionAt) ? `Was due ${showDay(a.nextActionAt)}` : 'Today'}
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    dashboardAPI.get().then((res) => setData(res.data.data)).catch(notifyError);
  }, []);

  if (!data) return <div className="loading-screen"><div className="loader" /></div>;
  const { habits, internships, focus, followUps, heatmap, recentActivity } = data;
  const isNew = habits.total === 0 && internships.total === 0;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Your career execution at a glance</p>
        </div>
      </div>

      {isNew && (
        <div className="card mb-24">
          <div className="card-title">Start here</div>
          <p className="text-sm text-secondary mb-16">Add one habit you want to keep and one application you're waiting on. Everything on this page grows from those two.</p>
          <div className="flex gap-12 wrap">
            <Link to="/habits" className="btn btn-primary btn-sm">Add a habit</Link>
            <Link to="/internships" className="btn btn-ghost btn-sm">Add an application</Link>
            <Link to="/github" className="btn btn-ghost btn-sm">Connect GitHub</Link>
          </div>
        </div>
      )}

      <div className="dashboard-top">
        <ScoreRing score={data.careerScore} />
        <div className="grid-3">
          <StatCard Icon={IconFlame} label="Top streak" value={habits.topStreak} sub="In a row, right now" color="var(--warning)" />
          <StatCard Icon={IconCode} label="Habits" value={habits.total} sub="Active" />
          <StatCard Icon={IconBriefcase} label="Applications" value={internships.total} sub={`Offer rate ${internships.offerRate}%`} color="var(--success)" />
          <StatCard Icon={IconTimer} label="Focus" value={`${focus.totalMinutes}m`} sub={`${focus.sessionCount} sessions in 7 days`} color="var(--info)" />
          <StatCard Icon={IconStar} label="Interviewing" value={internships.Interview} sub={`Interview rate ${internships.interviewRate}%`} />
          <StatCard Icon={IconCheck} label="Offers" value={internships.Offer} sub="Received" color="var(--success)" />
        </div>
      </div>

      {followUps.length > 0 && <FollowUps apps={followUps} />}

      <div className="card mt-16">
        <div className="card-title">Activity, last 13 weeks</div>
        <Heatmap days={heatmap} unit="log" />
      </div>

      {internships.total > 0 && (
        <div className="card mt-16">
          <div className="card-title mb-16">Where your applications are</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={FUNNEL.map((name) => ({ name, value: internships[name] }))} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} />
              <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }} />
              <Bar dataKey="value" name="Applications" radius={[6, 6, 0, 0]} fill="var(--accent)" maxBarSize={80} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {recentActivity.length > 0 && (
        <div className="card mt-16">
          <div className="card-title mb-16">Recent activity</div>
          {recentActivity.map((log: any) => (
            <div key={log._id} className="list-row">
              <span>{log.habitId?.title || 'Habit'}{log.commitCount > 0 && ` · ${log.commitCount} commits`}</span>
              <span className="text-muted">{showDay(log.day)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
