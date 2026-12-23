import React, { useCallback, useEffect, useState } from 'react';
import { internshipsAPI } from '../api/services';
import Field from '../components/Field';
import Modal from '../components/Modal';
import { IconPlus, IconTrash } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { isPast, localDay, showDay } from '../utils/dates';
import { notifyError } from '../utils/notify';

const STATUSES = ['Applied', 'OA', 'Interview', 'Offer', 'Rejected'];
const SOURCES = ['Referral', 'LinkedIn', 'Company site', 'Job board', 'Campus', 'Cold email'];
const blank = {
  companyName: '', role: '', status: 'Applied', appliedDate: localDay(), source: '', location: '', salary: '',
  jobLink: '', notes: '', nextAction: '', nextActionAt: '',
};

function AppModal({ app, onClose, onSaved }: { app: any | null; onClose: () => void; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState<typeof blank>(() => app
    ? { ...blank, ...Object.fromEntries(Object.keys(blank).map((k) => [k, app[k] ?? ''])), appliedDate: app.appliedDate.slice(0, 10) }
    : blank);
  const [loading, setLoading] = useState(false);
  const bind = (key: keyof typeof blank) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { status, ...fields } = form;
      const data = { ...fields, nextActionAt: form.nextActionAt || null };
      if (app) {
        await internshipsAPI.update(app._id, data);
        if (status !== app.status) await internshipsAPI.updateStatus(app._id, status);
      } else {
        await internshipsAPI.create({ ...data, status });
      }
      await onSaved();
      onClose();
    } catch (err) {
      notifyError(err);
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete ${app.companyName}? This can't be undone.`)) return;
    try {
      await internshipsAPI.remove(app._id);
      await onSaved();
      onClose();
    } catch (err) { notifyError(err); }
  };

  return (
    <Modal title={app ? 'Edit application' : 'Add application'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex-col gap-16">
        <div className="grid-2">
          <Field label="Company"><input className="form-input" maxLength={120} required autoFocus={!app} {...bind('companyName')} /></Field>
          <Field label="Role"><input className="form-input" maxLength={120} required placeholder="SWE Intern" {...bind('role')} /></Field>
          <Field label="Status">
            <select className="form-select" {...bind('status')}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </Field>
          <Field label="Applied on"><input type="date" className="form-input" required {...bind('appliedDate')} /></Field>
          <Field label="Found through">
            <input className="form-input" list="sources" maxLength={60} placeholder="Referral" {...bind('source')} />
            <datalist id="sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Location"><input className="form-input" maxLength={120} {...bind('location')} /></Field>
        </div>
        <Field label="Job link"><input type="url" className="form-input" placeholder="https://" {...bind('jobLink')} /></Field>
        <div className="grid-2">
          <Field label="Next step"><input className="form-input" maxLength={200} placeholder="Email the recruiter" {...bind('nextAction')} /></Field>
          <Field label="Remind me on"><input type="date" className="form-input" {...bind('nextActionAt')} /></Field>
        </div>
        <Field label="Notes"><textarea className="form-textarea" maxLength={5000} {...bind('notes')} /></Field>
        <div className="flex gap-12">
          {app && <button type="button" className="btn btn-danger btn-icon" onClick={handleDelete} aria-label="Delete application"><IconTrash size={16} /></button>}
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary grow" disabled={loading}>{loading ? 'Saving...' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Insights() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const isPro = user?.plan === 'pro';

  useEffect(() => { if (isPro) internshipsAPI.getInsights().then((r) => setData(r.data.insights)).catch(notifyError); }, [isPro]);

  if (!isPro) return (
    <div className="card mt-24 flex-between wrap gap-16">
      <div>
        <div className="card-title">What's working</div>
        <p className="text-sm text-secondary">See your response rate, how long companies take to reply, and which sources get you interviews.</p>
      </div>
      <a className="btn btn-primary btn-sm" href="/settings">See Pro</a>
    </div>
  );
  if (!data) return null;
  return (
    <div className="card mt-24">
      <div className="card-title mb-16">What's working</div>
      <p className="text-sm mb-16">
        {data.responseRate}% of your applications got a reply
        {data.medianDaysToReply !== null && `, usually after ${data.medianDaysToReply} day${data.medianDaysToReply === 1 ? '' : 's'}`}.
      </p>
      <table className="data-table">
        <thead><tr><th>Source</th><th>Applications</th><th>Got a reply</th><th>Got an interview</th></tr></thead>
        <tbody>
          {data.bySource.map((s: any) => (
            <tr key={s.source}><td>{s.source}</td><td>{s.total}</td><td>{s.responseRate}%</td><td>{s.interviewRate}%</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// A cell that opens with one of these would run as a formula in a spreadsheet
const csvCell = (value: unknown) => {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

const downloadCsv = (apps: any[]) => {
  const columns = ['companyName', 'role', 'status', 'appliedDate', 'source', 'location', 'salary', 'jobLink', 'nextAction', 'nextActionAt', 'notes'];
  const rows = apps.map((a) => columns.map((c) => csvCell(c === 'appliedDate' ? a[c].slice(0, 10) : a[c])).join(','));
  const url = URL.createObjectURL(new Blob([[columns.join(','), ...rows].join('\r\n')], { type: 'text/csv' }));
  Object.assign(document.createElement('a'), { href: url, download: 'applications.csv' }).click();
  URL.revokeObjectURL(url);
};

export default function InternshipsPage() {
  const [apps, setApps] = useState<any[] | null>(null);
  const [stats, setStats] = useState<any>({});
  const [editing, setEditing] = useState<any | 'new' | null>(null);

  const load = useCallback(async () => {
    const [appsRes, statsRes] = await Promise.all([internshipsAPI.getAll(), internshipsAPI.getStats()]);
    setApps(appsRes.data.applications);
    setStats(statsRes.data.stats);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- set only once the requests return
  useEffect(() => { load().catch(notifyError); }, [load]);

  const move = async (id: string, status: string) => {
    try {
      await internshipsAPI.updateStatus(id, status);
      await load();
    } catch (err) { notifyError(err); }
  };

  if (!apps) return <div className="loading-screen"><div className="loader" /></div>;

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Applications</h1>
          <p className="page-subtitle">{stats.total} sent · {stats.interviewRate}% reached an interview · {stats.offerRate}% became offers</p>
        </div>
        <div className="flex gap-8">
          {apps.length > 0 && <button className="btn btn-ghost" onClick={() => downloadCsv(apps)}>Export CSV</button>}
          <button id="add-app-btn" className="btn btn-primary" onClick={() => setEditing('new')}><IconPlus size={16} /> Add application</button>
        </div>
      </div>

      <div className="funnel-stages">
        {STATUSES.map((status) => {
          const column = apps.filter((a) => a.status === status);
          return (
            <section key={status} className="funnel-stage" aria-label={status}>
              <div className={`badge badge-${status.toLowerCase()} mb-12`}>{status} · {column.length}</div>
              <div className="flex-col gap-8">
                {column.map((app) => (
                  <div key={app._id} className="app-card">
                    <button className="app-card-open" onClick={() => setEditing(app)}>
                      <strong>{app.companyName}</strong>
                      <span className="text-xs text-muted">{app.role}</span>
                      {app.nextActionAt && !['Offer', 'Rejected'].includes(status) && (
                        <span className={`text-xs ${isPast(app.nextActionAt) ? 'text-danger' : 'text-accent'}`}>
                          {app.nextAction || 'Follow up'} · {showDay(app.nextActionAt)}
                        </span>
                      )}
                    </button>
                    <select className="form-select move" value={status} aria-label={`Move ${app.companyName}`} onChange={(e) => move(app._id, e.target.value)}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {apps.length > 0 && <Insights key={apps.map((a) => a._id + a.status + a.source).join()} />}
      {editing && <AppModal app={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
