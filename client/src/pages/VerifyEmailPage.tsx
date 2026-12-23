import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authAPI } from '../api/services';
import AuthCard from '../components/AuthCard';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/notify';

/** Confirms on a click, because mail scanners open links and would use the token up. */
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [state, setState] = useState<'ready' | 'busy' | 'done'>('ready');
  const [error, setError] = useState('');
  const { updateUser } = useAuth();

  const confirm = async () => {
    setState('busy');
    setError('');
    try {
      await authAPI.verifyEmail(params.get('token') || '');
      updateUser({ emailVerified: true });
      setState('done');
    } catch (err) {
      setError(errorMessage(err));
      setState('ready');
    }
  };

  return (
    <AuthCard title={state === 'done' ? 'Email confirmed' : 'Confirm your email'} error={error}
      subtitle={state === 'done' ? 'Follow-up reminders can reach you now.' : 'One click and you’re set.'}>
      {state === 'done'
        ? <Link to="/dashboard" className="btn btn-primary w-full">Go to DevTrack</Link>
        : <button className="btn btn-primary w-full" onClick={confirm} disabled={state === 'busy'}>Confirm email</button>}
    </AuthCard>
  );
}
