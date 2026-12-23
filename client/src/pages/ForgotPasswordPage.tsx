import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authAPI } from '../api/services';
import AuthCard from '../components/AuthCard';
import Field from '../components/Field';
import { errorMessage } from '../utils/notify';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authAPI.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthCard title="Reset your password" error={error}
      subtitle={sent ? `If ${email} has an account, a link is on its way. It works for an hour.` : 'We’ll email you a link to choose a new one.'}>
      {!sent && (
        <form onSubmit={handleSubmit} className="flex-col gap-16">
          <Field label="Email">
            <input type="email" autoComplete="email" className="form-input" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-primary w-full" disabled={loading}>{loading ? 'Sending...' : 'Email me a link'}</button>
        </form>
      )}
      <p className="auth-links"><Link to="/login">Back to sign in</Link></p>
    </AuthCard>
  );
}
