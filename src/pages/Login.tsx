import { useState, type FormEvent } from 'react';
import * as api from '@/lib/api';

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'in') await api.signIn(email, password);
      else {
        const { needsConfirmation } = await api.signUp(email, password);
        if (needsConfirmation) setMsg('Check your email to confirm the account, then sign in.');
      }
    } catch (err) {
      setMsg((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="view login" aria-label="Sign in">
      <form className="login-card" onSubmit={submit}>
        <h1>Notebooks</h1>
        <label>
          <span>Email</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          <span>Password</span>
          <input type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {msg && <p className="login-msg">{msg}</p>}
        <button className="pill primary" type="submit" disabled={busy}>
          {busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}
        </button>
        <button className="pill ghost" type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'Create an account instead' : 'I already have an account'}
        </button>
      </form>
    </section>
  );
}
