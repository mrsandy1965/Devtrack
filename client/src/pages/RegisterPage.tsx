import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthCard from '../components/AuthCard';
import Field from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/notify';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Start your career journey" subtitle="Create your Career OS account" error={error}>
      <form onSubmit={handleSubmit} className="flex-col gap-16">
        <Field label="Full name">
          <input id="reg-name" className="form-input" autoComplete="name" placeholder="Asha Rao" maxLength={80} required
            value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input id="reg-email" type="email" autoComplete="email" className="form-input" placeholder="you@example.com" required
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Password" hint="At least 8 characters">
          <input id="reg-password" type="password" autoComplete="new-password" className="form-input" minLength={8} required
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <button id="reg-btn" type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="auth-links">
        <span>By creating an account you agree to the <Link to="/terms">terms</Link> and <Link to="/privacy">privacy policy</Link>.</span>
        <span>Already have an account? <Link to="/login">Sign in</Link></span>
      </p>
    </AuthCard>
  );
}
