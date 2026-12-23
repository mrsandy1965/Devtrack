import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { accountAPI, authAPI, billingAPI } from '../api/services';
import Field from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { notify, notifyError } from '../utils/notify';

const zones = (): string[] => Intl.supportedValuesOf?.('timeZone') ?? [];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card settings-section"><h2 className="section-title">{title}</h2>{children}</section>;
}

function Plan() {
  const { user, refresh } = useAuth();
  const [params, setParams] = useSearchParams();
  const [price, setPrice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const paid = user!.plan === 'pro';
  const returning = params.get('checkout') === 'done';

  useEffect(() => { billingAPI.plans().then((r) => setPrice(r.data.proPrice)).catch(() => {}); }, []);

  // The payment is confirmed by a webhook, which can land a few seconds after they do
  useEffect(() => {
    if (!returning || paid) return;
    const timer = setInterval(refresh, 3000);
    const stop = setTimeout(() => clearInterval(timer), 60_000);
    return () => { clearInterval(timer); clearTimeout(stop); };
  }, [returning, paid, refresh]);

  const open = async (action: 'checkout' | 'portal') => {
    setBusy(true);
    try {
      window.location.assign((await billingAPI[action]()).data.url);
    } catch (err) {
      notifyError(err);
      setBusy(false);
    }
  };

  const { status, proUntil, cancelAtPeriodEnd, canManage } = user!.billing;
  const until = proUntil && new Date(proUntil).toLocaleDateString();
  return (
    <Section title="Plan">
      {paid ? (
        <p className="text-sm text-secondary mb-16">
          You're on <strong>Pro</strong>.{(cancelAtPeriodEnd || status === 'cancelled') && ` It ends on ${until} and won't renew.`}
          {status === 'past_due' && ' Your last payment failed. Update your card to keep Pro.'}
        </p>
      ) : (
        <>
          <p className="text-sm text-secondary mb-16">
            {returning ? 'Waiting for your payment to be confirmed. This usually takes a few seconds.' : (
              <>You're on the free plan: {user!.limits!.projects} projects, {user!.limits!.habits} habits and {user!.limits!.applications} applications.
                Pro makes them unlimited, emails you when a follow-up is due, syncs GitHub every morning and shows which sources get you interviews.</>
            )}
          </p>
          {!returning && status === 'on_hold' && <p className="text-sm text-danger mb-16">Your last payment failed, so Pro is paused.</p>}
        </>
      )}
      <div className="flex gap-12 wrap">
        {!paid && !returning && <button className="btn btn-primary" disabled={busy} onClick={() => open('checkout')}>Upgrade to Pro{price && ` · ${price}`}</button>}
        {returning && <button className="btn btn-ghost" onClick={() => setParams({}, { replace: true })}>{paid ? 'Done' : 'Dismiss'}</button>}
        {canManage && <button className="btn btn-ghost" disabled={busy} onClick={() => open('portal')}>Billing and invoices</button>}
      </div>
    </Section>
  );
}

function Password() {
  const { startSession } = useAuth();
  const [form, setForm] = useState({ current: '', password: '' });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      startSession((await authAPI.changePassword(form.current, form.password)).data);
      setForm({ current: '', password: '' });
      notify('Password changed. Other devices are signed out.');
    } catch (err) { notifyError(err); }
  };

  return (
    <Section title="Password">
      <form onSubmit={save} className="flex-col gap-16">
        <div className="grid-2">
          <Field label="Current password">
            <input type="password" autoComplete="current-password" className="form-input" required value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
          </Field>
          <Field label="New password">
            <input type="password" autoComplete="new-password" className="form-input" minLength={8} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </Field>
        </div>
        <div><button className="btn btn-ghost">Change password</button></div>
      </form>
    </Section>
  );
}

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const [name, setName] = useState(user!.name);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const profileUrl = `${window.location.origin}/u/${user!.publicSlug}`;

  const save = async (data: Record<string, unknown>, message = 'Saved') => {
    try {
      updateUser((await accountAPI.update(data)).data.user);
      notify(message);
    } catch (err) { notifyError(err); }
  };

  const resend = () => authAPI.resendVerification().then(() => notify(`Sent to ${user!.email}`)).catch(notifyError);

  const download = async () => {
    try {
      const url = URL.createObjectURL((await accountAPI.export()).data);
      Object.assign(document.createElement('a'), { href: url, download: 'devtrack-export.json' }).click();
      URL.revokeObjectURL(url);
    } catch (err) { notifyError(err); }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await accountAPI.delete(password);
      logout();
    } catch (err) { notifyError(err); }
  };

  return (
    <div className="fade-in settings">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">{user!.email}{!user!.emailVerified && ' · not confirmed yet'}</p>
        </div>
      </div>

      {user!.billing.enabled && <Plan />}

      <Section title="Profile">
        <div className="grid-2">
          <Field label="Name">
            <input className="form-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim() && name !== user!.name && save({ name })} />
          </Field>
          <Field label="Time zone" hint="Decides when your habit day starts and ends">
            <select className="form-select" value={user!.timezone} onChange={(e) => save({ timezone: e.target.value })}>
              {[...new Set([user!.timezone, 'UTC', ...zones()])].map((z) => <option key={z}>{z}</option>)}
            </select>
          </Field>
        </div>
      </Section>

      <Section title="Reminders">
        <label className="check-row">
          <input type="checkbox" checked={user!.emailReminders} onChange={(e) => save({ emailReminders: e.target.checked })} />
          Email me each morning when a follow-up is due{user!.plan !== 'pro' && ' (Pro)'}
        </label>
        {!user!.emailVerified && (
          <p className="text-sm text-muted mt-8">
            Reminders need a confirmed address. <button className="link" onClick={resend}>Send the confirmation again</button>
          </p>
        )}
      </Section>

      <Section title="Public profile">
        <p className="text-sm text-secondary mb-12">
          A page to link from your resume, with your name, streaks, activity and career score. Your applications, projects and email never appear on it.
        </p>
        <label className="check-row">
          <input type="checkbox" checked={user!.publicProfile} onChange={(e) => save({ publicProfile: e.target.checked }, e.target.checked ? 'Your profile is live' : 'Your profile is hidden')} />
          Anyone with the link can see my profile
        </label>
        {user!.publicProfile && <p className="text-sm mt-8"><a className="link" href={profileUrl} target="_blank" rel="noreferrer">{profileUrl}</a></p>}
      </Section>

      <Password />

      <Section title="Your data">
        <div className="flex gap-12 wrap">
          <button className="btn btn-ghost" onClick={download}>Download everything</button>
          {!deleting && <button className="btn btn-danger" onClick={() => setDeleting(true)}>Delete account</button>}
        </div>
        {deleting && (
          <form onSubmit={remove} className="flex-col gap-12 mt-16">
            <Field label="Enter your password to delete your account and everything in it. This can't be undone.">
              <input type="password" autoComplete="current-password" className="form-input" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <div className="flex gap-12">
              <button type="button" className="btn btn-ghost" onClick={() => { setDeleting(false); setPassword(''); }}>Keep my account</button>
              <button className="btn btn-danger">Delete it all</button>
            </div>
          </form>
        )}
      </Section>
    </div>
  );
}
