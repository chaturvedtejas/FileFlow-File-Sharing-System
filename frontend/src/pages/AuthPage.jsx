import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, LockKeyhole, Zap } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getErrorMessage } from '../services/api';

export default function AuthPage({ mode }) {
  const { user, loading: authLoading, error: apiError, login, register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isRegister = mode === 'register';
  const redirectTo = location.state?.from?.pathname || '/';

  if (authLoading) {
    return <div className="min-h-screen grid place-items-center bg-[#090A0F] text-zinc-400">Checking session…</div>;
  }
  if (user) return <Navigate to={redirectTo} replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await (isRegister ? register(email, password) : login(email, password));
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#090A0F] text-zinc-100 flex items-center justify-center px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#11131A] p-7 sm:p-9 shadow-2xl">
        <Link to="/" className="mb-8 inline-flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600">
            <Zap className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-bold">FileFlow</span>
        </Link>
        <div className="mb-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/25 bg-indigo-500/10 text-indigo-300">
            <LockKeyhole className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-semibold">{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {isRegister ? 'Create a private vault for your files.' : 'Sign in to manage your FileFlow vault.'}
          </p>
        </div>

        {(error || apiError) && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error || apiError}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="block space-y-1.5 text-sm text-zinc-300">
            Email address
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#0B0C11] px-3.5 py-3 text-sm text-zinc-100 outline-none focus:border-indigo-500/60"
              placeholder="you@example.com"
            />
          </label>
          <label className="block space-y-1.5 text-sm text-zinc-300">
            Password
            <input
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
              minLength={isRegister ? 12 : undefined}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-white/[0.09] bg-[#0B0C11] px-3.5 py-3 text-sm text-zinc-100 outline-none focus:border-indigo-500/60"
              placeholder={isRegister ? 'At least 12 characters' : 'Your password'}
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-400">
          {isRegister ? 'Already have an account?' : 'New to FileFlow?'}{' '}
          <Link className="font-medium text-indigo-300 hover:text-indigo-200" to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
        <p className="mt-5 text-center text-xs text-zinc-600">Passwords are stored as bcrypt hashes. Sessions use secure, HTTP-only cookies.</p>
      </section>
    </main>
  );
}
