import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthCard from '../components/AuthCard';
import Field from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/notify';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password); // the route then moves them to the dashboard
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to your Career OS" error={error}>
      <form onSubmit={handleSubmit} className="flex-col gap-16">
        <Field label="Email">
          <input id="login-email" type="email" autoComplete="email" className="form-input" placeholder="you@example.com" required
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password">
          <input id="login-password" type="password" autoComplete="current-password" className="form-input" required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button id="login-btn" type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <p className="auth-links">
        <Link to="/forgot-password">Forgot your password?</Link>
        <span>No account? <Link to="/register">Create one</Link></span>
      </p>
    </AuthCard>
  );
}
