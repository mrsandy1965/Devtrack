import { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** The centred card that every signed-out form sits in. */
export default function AuthCard({ title, subtitle, error, children }: { title: string; subtitle?: string; error?: string; children: ReactNode }) {
  return (
    <div className="auth-page">
      <div className="auth-card fade-in">
        <Link to="/" className="auth-logo">DevTrack</Link>
        <h1 className="auth-title">{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        {error && <div className="form-error" role="alert">{error}</div>}
        {children}
      </div>
    </div>
  );
}
