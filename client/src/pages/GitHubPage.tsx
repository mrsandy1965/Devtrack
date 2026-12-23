import React, { useEffect, useState } from 'react';
import { githubAPI } from '../api/services';
import Field from '../components/Field';
import Heatmap from '../components/Heatmap';
import { IconGithub, IconLink, IconRefresh } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { notify, notifyError } from '../utils/notify';

export default function GitHubPage() {
  const { user, updateUser } = useAuth();
  const [username, setUsername] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [heatmap, setHeatmap] = useState<any[]>([]);

  const loadHeatmap = () => githubAPI.getHeatmap().then((r) => setHeatmap(r.data.heatmap));
  useEffect(() => { loadHeatmap().catch(notifyError); }, []);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try { await action(); } catch (err) { notifyError(err); } finally { setBusy(false); }
  };

  const sync = async () => {
    const { totalCommits, daysWithCommits } = (await githubAPI.sync()).data;
    await loadHeatmap();
    notify(`Found ${totalCommits} commits on ${daysWithCommits} days in the last 30`);
  };

  const connect = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      updateUser((await githubAPI.connect({ githubUsername: username.trim(), token: token || undefined })).data.user);
      setToken('');
      await sync();
    });
  };

  const disconnect = () => run(async () => updateUser((await githubAPI.disconnect()).data.user));

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">GitHub</h1>
          <p className="page-subtitle">Your commits, counted as habit days</p>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="stat-icon lg mb-16"><IconGithub size={26} color="var(--accent-light)" /></div>
          {user?.githubUsername ? (
            <>
              <h2 className="section-title">@{user.githubUsername} {user.githubVerified && <span className="badge badge-offer">Verified</span>}</h2>
              <p className="text-sm text-muted mb-16">
                {user.plan === 'pro' ? 'DevTrack syncs your commits every morning. You can also sync now.' : 'Sync whenever you want to bring in your latest commits. Pro does it every morning.'}
              </p>
              <div className="flex gap-12 wrap">
                <button id="sync-github-btn" className="btn btn-primary" onClick={() => run(sync)} disabled={busy}>
                  <IconRefresh size={16} /> {busy ? 'Syncing...' : 'Sync now'}
                </button>
                <button className="btn btn-ghost" onClick={disconnect} disabled={busy}>Disconnect</button>
              </div>
            </>
          ) : (
            <>
              <h2 className="section-title">Connect GitHub</h2>
              <p className="text-sm text-muted mb-16">DevTrack reads commits from your 10 most recently pushed repositories.</p>
              <form onSubmit={connect} className="flex-col gap-12">
                <Field label="Username">
                  <input id="gh-username" className="form-input" placeholder="octocat" maxLength={39} required value={username} onChange={(e) => setUsername(e.target.value)} />
                </Field>
                <Field label="Personal access token (optional)"
                  hint="Verifies the account is yours and includes private repositories. A fine-grained token with read-only Contents access is enough. It's stored encrypted.">
                  <input id="gh-token" type="password" autoComplete="off" className="form-input" value={token} onChange={(e) => setToken(e.target.value)} />
                </Field>
                <button id="connect-github-btn" type="submit" className="btn btn-primary" disabled={busy}>
                  <IconLink size={16} /> {busy ? 'Connecting...' : 'Connect'}
                </button>
              </form>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-title">Commits, last 13 weeks</div>
          <Heatmap days={heatmap} unit="commit" />
        </div>
      </div>
    </div>
  );
}
