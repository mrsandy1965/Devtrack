import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { billingAPI } from '../api/services';

const FEATURES = [
  ['Every application in one place', 'Move each one from Applied to Offer, keep notes and links with it, and see which ones have gone quiet.'],
  ['Follow-ups you won’t forget', 'Set a next step and a date. It shows on your dashboard that morning, and Pro emails you too.'],
  ['Practice that adds up', 'Log DSA, projects and reading. Streaks run on your own time zone, and GitHub commits count by themselves.'],
  ['See what gets interviews', 'Compare referrals, LinkedIn and company sites by how often each one gets a reply and an interview.'],
  ['Projects with a real board', 'Drag tasks across a board, plan them in cycles and time the work, next to the job hunt they support.'],
  ['A page to put on your resume', 'Share your streaks and activity on a public link. You choose whether it exists.'],
];

const DEFAULTS = { billingEnabled: false, proPrice: null as string | null, supportEmail: null as string | null, freeLimits: { projects: 2, habits: 3, applications: 25 } };

export default function LandingPage() {
  const [plans, setPlans] = useState(DEFAULTS);
  useEffect(() => { billingAPI.plans().then((r) => setPlans(r.data)).catch(() => {}); }, []);
  const { freeLimits, proPrice, billingEnabled, supportEmail } = plans;

  return (
    <div className="landing">
      <nav className="landing-nav">
        <span className="auth-logo">DevTrack</span>
        <div className="flex gap-12">
          <Link to="/login" className="btn btn-ghost btn-sm">Sign in</Link>
          <Link to="/register" className="btn btn-primary btn-sm">Start free</Link>
        </div>
      </nav>

      <header className="landing-hero">
        <h1>The job hunt and the practice behind it, in one tracker.</h1>
        <p>For developers looking for an internship or a first job. Track every application, keep your coding streak, and know what to do next each morning.</p>
        <Link to="/register" className="btn btn-primary">Create your account</Link>
        <img src="/dashboard.webp" width={1280} height={800} alt="The DevTrack dashboard, with a career score, today's follow-ups and an activity map" />
      </header>

      <section className="landing-features">
        {FEATURES.map(([title, text]) => (
          <div key={title}><h2>{title}</h2><p>{text}</p></div>
        ))}
      </section>

      {billingEnabled && (
        <section className="landing-pricing" id="pricing">
          <h2>Pricing</h2>
          <div className="grid-2">
            <div className="card">
              <div className="card-title">Free</div>
              <div className="card-value">$0</div>
              <ul>
                <li>{freeLimits.applications} applications</li>
                <li>{freeLimits.habits} habits and {freeLimits.projects} projects</li>
                <li>GitHub sync when you press it</li>
                <li>Focus timer and public profile</li>
              </ul>
              <Link to="/register" className="btn btn-ghost w-full">Start free</Link>
            </div>
            <div className="card featured">
              <div className="card-title">Pro</div>
              <div className="card-value">{proPrice || 'Price at checkout'}</div>
              <ul>
                <li>Unlimited applications, habits and projects</li>
                <li>A morning email when follow-ups are due</li>
                <li>GitHub sync every morning</li>
                <li>Reply and interview rates for each source</li>
              </ul>
              <Link to="/register" className="btn btn-primary w-full">Start free, upgrade later</Link>
            </div>
          </div>
        </section>
      )}

      <footer className="landing-footer">
        <Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link>{billingEnabled && <Link to="/refunds">Refunds</Link>}
        {supportEmail && <a href={`mailto:${supportEmail}`}>Contact</a>}
      </footer>
    </div>
  );
}
