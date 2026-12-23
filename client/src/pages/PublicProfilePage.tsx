import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { accountAPI } from '../api/services';
import Heatmap from '../components/Heatmap';
import { errorMessage } from '../utils/notify';

export default function PublicProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const [profile, setProfile] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    accountAPI.publicProfile(slug!).then((r) => setProfile(r.data.profile)).catch((err) => setError(errorMessage(err)));
  }, [slug]);
  useEffect(() => { if (profile) document.title = `${profile.name} on DevTrack`; }, [profile]);

  if (error) return <div className="loading-screen"><div className="empty-state"><div className="empty-state-text">{error}</div><Link className="link" to="/">Go to DevTrack</Link></div></div>;
  if (!profile) return <div className="loading-screen"><div className="loader" /></div>;

  const stats = [
    ['Career score', profile.careerScore],
    ['Current streak', profile.topStreak],
    ['Longest streak', profile.longestStreak],
    ['Active days', profile.activeDays],
    ...(profile.githubUsername ? [['Commits', profile.commits]] : []),
  ];

  return (
    <div className="public-page fade-in">
      <header className="flex gap-16 mb-24" style={{ alignItems: 'center' }}>
        {profile.avatarUrl && profile.githubUsername && <img src={profile.avatarUrl} alt="" width={64} height={64} style={{ borderRadius: '50%' }} />}
        <div>
          <h1 className="page-title">{profile.name}</h1>
          <p className="page-subtitle">
            Tracking since {new Date(profile.memberSince).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            {profile.githubUsername && <> · <a className="link" href={`https://github.com/${profile.githubUsername}`} rel="noreferrer">@{profile.githubUsername}</a></>}
          </p>
        </div>
      </header>
      <div className="public-stats">
        {stats.map(([label, value]) => (
          <div className="card" key={label}><div className="card-title">{label}</div><div className="card-value">{value}</div></div>
        ))}
      </div>
      <div className="card mt-16">
        <div className="card-title">Activity, last 13 weeks</div>
        <Heatmap days={profile.heatmap} unit="log" />
      </div>
      <p className="text-sm text-muted text-center mt-24">Made with <Link className="link" to="/">DevTrack</Link>, a career tracker for developers</p>
    </div>
  );
}
