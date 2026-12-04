import React, { useState } from 'react';
import { AlertCircle, Zap } from 'lucide-react';
import { supabase, supabaseConfigured } from '../services/supabase';

const center: React.CSSProperties = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 24,
  background: 'var(--bg-canvas)'
};

export const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!supabaseConfigured) {
    return (
      <div style={center}>
        <div className="surface-card" style={{ maxWidth: 440, padding: 28 }}>
          <h1 style={{ fontSize: '1.05rem', marginBottom: 8 }}>Sign-in isn't configured</h1>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
            <code>frontend/.env</code>, then restart the dev server.
          </p>
        </div>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data, error: err } =
      mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (err) setError(err.message);
    else if (mode === 'signup' && !data.session) setNotice('Check your inbox to confirm your email, then sign in.');
  };

  return (
    <div style={center}>
      <form
        onSubmit={submit}
        className="surface-card animate-fade-in"
        style={{ maxWidth: 400, width: '100%', padding: '32px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <Zap size={20} color="#60a5fa" />
          <h1 style={{ fontSize: '1.1rem', fontWeight: 600 }}>
            {mode === 'signin' ? 'Sign in to ReelFlow' : 'Create your ReelFlow account'}
          </h1>
        </div>

        {error && (
          <div role="alert" style={{ display: 'flex', gap: 8, fontSize: '0.8rem', color: 'var(--status-danger-text)' }}>
            <AlertCircle size={15} /> <span>{error}</span>
          </div>
        )}
        {notice && <div style={{ fontSize: '0.8rem', color: 'var(--status-success-text)' }}>{notice}</div>}

        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          Email
          <input className="input-text" type="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} style={{ marginTop: 6 }} />
        </label>
        <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
          Password
          <input className="input-text" type="password" required minLength={8} value={password}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            onChange={(e) => setPassword(e.target.value)} style={{ marginTop: 6 }} />
        </label>

        <button type="submit" className="btn-primary" disabled={busy} style={{ justifyContent: 'center' }}>
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>

        <button type="button" className="btn-outline" style={{ justifyContent: 'center' }}
          onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(null); setNotice(null); }}>
          {mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
        </button>
      </form>
    </div>
  );
};
