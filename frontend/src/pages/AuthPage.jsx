import { useState } from 'react';
import { useAuth } from '../auth';
import { navigate } from '../router';

/** Shared login / register form. `mode` is "login" or "register". */
export default function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (isLogin) await login({ email: form.email, password: form.password }); else await register(form);
      navigate('/');
    } catch (err) {
      setError(err.message); setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 md:grid-cols-2 md:py-20">
      <div>
        <p className="mb-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Live events, zero queues</p>
        <h1 className="font-display text-4xl font-bold leading-tight text-nest-900 md:text-5xl">Find your next night out.</h1>
        <p className="mt-4 max-w-md text-slate-600">Browse concerts, conferences, matches and plays. Pick your tickets, and keep every booking in one place.</p>
      </div>
      <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8" aria-label={isLogin ? 'Log in' : 'Create account'}>
        <h2 className="font-display text-2xl font-bold text-nest-900">{isLogin ? 'Welcome back' : 'Create your account'}</h2>
        {!isLogin && (
          <div><label className="label" htmlFor="name">Full name</label>
            <input id="name" className="field" required autoComplete="name" value={form.name} onChange={set('name')} /></div>
        )}
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="field" required autoComplete="email" value={form.email} onChange={set('email')} /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="field" required minLength={isLogin ? undefined : 8} autoComplete={isLogin ? 'current-password' : 'new-password'}
            value={form.password} onChange={set('password')} />
          {!isLogin && <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>}</div>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}</button>
        <p className="text-center text-sm text-slate-500">
          {isLogin ? <>New here? <a className="font-semibold text-nest-700 hover:underline" href="#/register">Create an account</a></>
            : <>Already registered? <a className="font-semibold text-nest-700 hover:underline" href="#/login">Log in</a></>}
        </p>
      </form>
    </div>
  );
}
