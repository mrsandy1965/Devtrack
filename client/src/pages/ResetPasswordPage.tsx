import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authAPI } from '../api/services';
import AuthCard from '../components/AuthCard';
import Field from '../components/Field';
import { useAuth } from '../context/AuthContext';
import { errorMessage, notify } from '../utils/notify';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { startSession } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      startSession((await authAPI.resetPassword(params.get('token') || '', password)).data);
      notify('Your new password is set');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Choose a new password" subtitle="This signs you out everywhere else" error={error}>
      <form onSubmit={handleSubmit} className="flex-col gap-16">
        <Field label="New password" hint="At least 8 characters">
          <input type="password" autoComplete="new-password" className="form-input" minLength={8} required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={loading}>{loading ? 'Saving...' : 'Save password'}</button>
      </form>
      <p className="auth-links"><Link to="/forgot-password">Ask for a new link</Link></p>
    </AuthCard>
  );
}
